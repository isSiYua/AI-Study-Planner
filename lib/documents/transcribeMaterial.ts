import { exec } from "child_process";
import fs from "fs/promises";
import path from "path";
import { promisify } from "util";
import { extractPdf } from "./extractPdf";

const execAsync = promisify(exec);

export type TranscriptionResult = {
  markdownPath?: string;
  latexPath?: string;
  summary: string;
  status: "parsed" | "failed";
};

function shellQuote(value: string) {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

async function findFirstFile(root: string, extensions: string[]): Promise<string | undefined> {
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const nested = await findFirstFile(fullPath, extensions);
      if (nested) return nested;
    } else if (extensions.includes(path.extname(entry.name).toLowerCase())) {
      return fullPath;
    }
  }
  return undefined;
}

async function writeFallbackMarkdown(input: {
  sourcePath: string;
  fileName: string;
  fileType: string;
  outputDir: string;
}) {
  const markdownPath = path.join(input.outputDir, `${path.parse(input.fileName).name}.md`);
  let body = "";

  if (input.fileType === "pdf") {
    const extracted = await extractPdf(input.sourcePath);
    body = extracted.text || extracted.summary;
  } else if (input.fileType === "txt" || input.fileType === "md") {
    body = await fs.readFile(input.sourcePath, "utf8");
  } else {
    body = `# ${input.fileName}

This file was uploaded and saved, but no local transcription engine is configured for ${input.fileType}.

To enable high-quality Markdown/LaTeX transcription for PDF/PPTX/DOCX with formulas and tables, install MinerU and set MINERU_COMMAND in .env.local.
`;
  }

  const markdown = input.fileType === "md" ? body : `# ${input.fileName}\n\n${body.trim()}\n`;
  await fs.writeFile(markdownPath, markdown, "utf8");
  return markdownPath;
}

async function runMinerU(inputPath: string, outputDir: string) {
  const commandTemplate = process.env.MINERU_COMMAND?.trim();
  if (!commandTemplate) return undefined;

  const command = commandTemplate
    .replaceAll("{input}", shellQuote(inputPath))
    .replaceAll("{outputDir}", shellQuote(outputDir));

  await execAsync(command, {
    cwd: process.cwd(),
    timeout: Number(process.env.MINERU_TIMEOUT_MS || 10 * 60 * 1000),
    maxBuffer: 32 * 1024 * 1024
  });

  return {
    markdownPath: await findFirstFile(outputDir, [".md"]),
    latexPath: await findFirstFile(outputDir, [".tex", ".latex"])
  };
}

export async function transcribeMaterial(input: {
  sourcePath: string;
  fileName: string;
  fileType: string;
  projectId: string;
}) {
  const outputDir = path.join(process.cwd(), "uploads", input.projectId, "transcripts", path.parse(input.sourcePath).name);
  await fs.mkdir(outputDir, { recursive: true });

  try {
    const mineru = await runMinerU(input.sourcePath, outputDir);
    const markdownPath = mineru?.markdownPath || await writeFallbackMarkdown({ ...input, outputDir });
    const latexPath = mineru?.latexPath;
    const markdown = await fs.readFile(markdownPath, "utf8").catch(() => "");

    return {
      markdownPath,
      latexPath,
      status: "parsed",
      summary: markdown.trim().slice(0, 3000) || "Material uploaded and transcribed, but no readable text was produced."
    } satisfies TranscriptionResult;
  } catch (error) {
    const fallbackMarkdownPath = await writeFallbackMarkdown({ ...input, outputDir }).catch(() => undefined);
    const fallbackText = fallbackMarkdownPath ? await fs.readFile(fallbackMarkdownPath, "utf8").catch(() => "") : "";

    return {
      markdownPath: fallbackMarkdownPath,
      status: fallbackMarkdownPath ? "parsed" : "failed",
      summary: fallbackMarkdownPath
        ? `${fallbackText.slice(0, 2500)}\n\nMinerU transcription failed or is not configured: ${error instanceof Error ? error.message : "unknown error"}`
        : error instanceof Error ? error.message : "Material transcription failed."
    } satisfies TranscriptionResult;
  }
}

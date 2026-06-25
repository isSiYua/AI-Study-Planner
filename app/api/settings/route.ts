import { NextResponse } from "next/server";
import { getRuntimeAISettings, saveAISettings } from "@/lib/ai/settings";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";

export const runtime = "nodejs";
const execAsync = promisify(exec);

function shellQuote(value: string) {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export async function GET() {
  const settings = getRuntimeAISettings();
  return NextResponse.json({
    baseUrlConfigured: Boolean(settings.baseUrl),
    apiKeyConfigured: settings.apiKeyConfigured,
    baseUrl: settings.baseUrl,
    modelName: settings.modelName,
    mineruCommand: settings.mineruCommand,
    mineruConfigured: settings.mineruConfigured,
    mineruTimeoutMs: settings.mineruTimeoutMs,
    provider: settings.provider
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  if (body.action === "testMinerU") {
    const command = String(body.mineruCommand || process.env.MINERU_COMMAND || "").trim();
    if (!command) {
      return NextResponse.json({ ok: false, error: "MINERU_COMMAND is empty" }, { status: 400 });
    }

    const executable = command.split(/\s+/)[0];
    try {
      if (executable.includes("/") && fs.existsSync(executable)) {
        return NextResponse.json({
          ok: true,
          executable,
          path: executable
        });
      }
      const result = await execAsync(`command -v ${shellQuote(executable)}`, { timeout: 5000 });
      return NextResponse.json({
        ok: true,
        executable,
        path: result.stdout.trim()
      });
    } catch {
      return NextResponse.json({
        ok: false,
        executable,
        error: `${executable}: command not found. Use the full path to mineru, or start this dev server from the shell/conda env where mineru is available.`
      }, { status: 400 });
    }
  }

  const settings = await saveAISettings({
    baseUrl: body.baseUrl,
    apiKey: body.apiKey,
    modelName: body.modelName,
    mineruCommand: body.mineruCommand,
    mineruTimeoutMs: body.mineruTimeoutMs
  });

  return NextResponse.json({
    ok: true,
    baseUrlConfigured: Boolean(settings.baseUrl),
    apiKeyConfigured: settings.apiKeyConfigured,
    baseUrl: settings.baseUrl,
    modelName: settings.modelName,
    mineruCommand: settings.mineruCommand,
    mineruConfigured: settings.mineruConfigured,
    mineruTimeoutMs: settings.mineruTimeoutMs,
    provider: settings.provider
  });
}

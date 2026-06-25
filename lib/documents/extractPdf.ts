import fs from "fs/promises";
import pdf from "pdf-parse";
import type { ExtractedDocument } from "./types";

export async function extractPdf(filePath: string): Promise<ExtractedDocument> {
  const buffer = await fs.readFile(filePath);
  const data = await pdf(buffer);
  const text = data.text.trim();
  return {
    text,
    summary: text.slice(0, 1800) || "PDF uploaded, but no extractable text was found.",
    pageCount: data.numpages
  };
}

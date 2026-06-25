import type { ExtractedDocument } from "./types";

export async function extractPptx(): Promise<ExtractedDocument> {
  return {
    text: "",
    summary: "PPTX parsing is reserved for a later version. The file metadata is still saved.",
    pageCount: undefined
  };
}

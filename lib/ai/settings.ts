import fs from "fs/promises";
import path from "path";

const envPath = path.join(process.cwd(), ".env.local");
const managedKeys = ["AI_API_BASE_URL", "AI_API_KEY", "AI_MODEL_NAME", "MINERU_COMMAND", "MINERU_TIMEOUT_MS"] as const;

export type AISettingsInput = {
  baseUrl?: string;
  apiKey?: string;
  modelName?: string;
  mineruCommand?: string;
  mineruTimeoutMs?: string;
};

function parseEnv(content: string) {
  const entries = new Map<string, string>();

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    entries.set(key.trim(), rest.join("=").trim());
  }

  return entries;
}

function serializeEnv(entries: Map<string, string>) {
  const lines: string[] = [];
  for (const [key, value] of entries.entries()) {
    lines.push(`${key}=${value}`);
  }
  return `${lines.join("\n")}\n`;
}

export function getRuntimeAISettings() {
  return {
    baseUrl: process.env.AI_API_BASE_URL || "",
    apiKeyConfigured: Boolean(process.env.AI_API_KEY),
    modelName: process.env.AI_MODEL_NAME || "",
    mineruCommand: process.env.MINERU_COMMAND || "",
    mineruConfigured: Boolean(process.env.MINERU_COMMAND),
    mineruTimeoutMs: process.env.MINERU_TIMEOUT_MS || "600000",
    provider: "OpenAI-compatible"
  };
}

export async function saveAISettings(input: AISettingsInput) {
  let current = "";
  try {
    current = await fs.readFile(envPath, "utf8");
  } catch {
    current = "";
  }

  const entries = parseEnv(current);
  const nextValues = {
    AI_API_BASE_URL: input.baseUrl?.trim() || "",
    AI_API_KEY: input.apiKey?.trim() || process.env.AI_API_KEY || entries.get("AI_API_KEY") || "",
    AI_MODEL_NAME: input.modelName?.trim() || "",
    MINERU_COMMAND: input.mineruCommand === undefined
      ? process.env.MINERU_COMMAND ?? entries.get("MINERU_COMMAND") ?? ""
      : input.mineruCommand.trim(),
    MINERU_TIMEOUT_MS: input.mineruTimeoutMs?.trim() || process.env.MINERU_TIMEOUT_MS || entries.get("MINERU_TIMEOUT_MS") || "600000"
  };

  for (const key of managedKeys) {
    if (nextValues[key]) {
      entries.set(key, nextValues[key]);
      process.env[key] = nextValues[key];
    } else {
      entries.delete(key);
      delete process.env[key];
    }
  }

  await fs.writeFile(envPath, serializeEnv(entries), { mode: 0o600 });
  return getRuntimeAISettings();
}

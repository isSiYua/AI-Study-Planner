"use client";

import { CheckCircle2, Save, XCircle } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

type SettingsState = {
  baseUrl: string;
  modelName: string;
  apiKeyConfigured: boolean;
};

function StatusIcon({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <CheckCircle2 className="h-5 w-5 text-pine" aria-label="Configured" />
  ) : (
    <XCircle className="h-5 w-5 text-coral" aria-label="Missing" />
  );
}

export function AISettingsForm({
  locale,
  initialSettings
}: {
  locale: Locale;
  initialSettings: SettingsState;
}) {
  const zh = locale === "zh";
  const [baseUrl, setBaseUrl] = useState(initialSettings.baseUrl || "https://api.deepseek.com");
  const [modelName, setModelName] = useState(initialSettings.modelName || "deepseek-v4-pro");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(initialSettings.apiKeyConfigured);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseUrl, modelName, apiKey })
    });
    const data = await response.json();
    setSaving(false);

    if (!response.ok) {
      setMessage(data.error || (zh ? "保存失败" : "Save failed"));
      return;
    }

    setApiKey("");
    setApiKeyConfigured(Boolean(data.apiKeyConfigured));
    setMessage(zh ? "已保存。当前运行中的 server 已立即更新配置。" : "Saved. The running server has been updated immediately.");
  }

  return (
    <form onSubmit={saveSettings} className="rounded-lg border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <h2 className="font-semibold">{zh ? "OpenAI-compatible 配置" : "OpenAI-compatible settings"}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {zh ? "配置会保存到本地 .env.local。API key 不会在页面回显。" : "Settings are saved to local .env.local. The API key is never displayed back."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <StatusIcon enabled={Boolean(baseUrl && modelName && apiKeyConfigured)} />
          {baseUrl && modelName && apiKeyConfigured ? (zh ? "可用" : "Ready") : (zh ? "未完整配置" : "Incomplete")}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block space-y-2">
          <span className="text-sm font-medium">AI_API_BASE_URL</span>
          <input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.deepseek.com"
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">AI_MODEL_NAME</span>
          <input
            value={modelName}
            onChange={(event) => setModelName(event.target.value)}
            placeholder="deepseek-v4-pro"
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">AI_API_KEY</span>
          <input
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            type="password"
            placeholder={apiKeyConfigured ? (zh ? "已配置；留空表示保留原 key" : "Configured; leave blank to keep current key") : "sk-..."}
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
          <p className="text-xs text-slate-500">
            {apiKeyConfigured
              ? (zh ? "当前已有 key。只有输入新 key 时才会覆盖。" : "A key is already configured. Enter a new one only if you want to replace it.")
              : (zh ? "请输入 provider 的 API key，例如 DeepSeek key。" : "Enter your provider API key, such as a DeepSeek key.")}
          </p>
        </label>
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="text-sm text-slate-600">{message}</div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-pine px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? (zh ? "保存中..." : "Saving...") : (zh ? "保存 AI 配置" : "Save AI settings")}
        </button>
      </div>
    </form>
  );
}

"use client";

import { CheckCircle2, Save, XCircle } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

type MinerUSettings = {
  mineruCommand: string;
  mineruConfigured: boolean;
  mineruTimeoutMs: string;
};

function StatusIcon({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <CheckCircle2 className="h-5 w-5 text-pine" aria-label="Configured" />
  ) : (
    <XCircle className="h-5 w-5 text-coral" aria-label="Missing" />
  );
}

export function MinerUSettingsForm({
  locale,
  initialSettings
}: {
  locale: Locale;
  initialSettings: MinerUSettings;
}) {
  const zh = locale === "zh";
  const [mineruCommand, setMineruCommand] = useState(initialSettings.mineruCommand || "");
  const [mineruTimeoutMs, setMineruTimeoutMs] = useState(initialSettings.mineruTimeoutMs || "600000");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mineruCommand, mineruTimeoutMs })
    });
    const data = await response.json();
    setSaving(false);

    if (!response.ok) {
      setMessage(data.error || (zh ? "保存失败" : "Save failed"));
      return;
    }

    setMessage(zh ? "已保存。上传新资料时会使用当前 MinerU 配置。" : "Saved. New uploads will use the current MinerU configuration.");
  }

  async function testCommand() {
    setTesting(true);
    setMessage("");
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "testMinerU", mineruCommand })
    });
    const data = await response.json();
    setTesting(false);

    if (response.ok) {
      setMessage(zh ? `测试通过：${data.path}` : `Test passed: ${data.path}`);
    } else {
      setMessage(data.error || (zh ? "测试失败" : "Test failed"));
    }
  }

  return (
    <form onSubmit={saveSettings} className="rounded-lg border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <h2 className="font-semibold">{zh ? "MinerU 文档转录" : "MinerU transcription"}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {zh
              ? "可选配置。配置后，上传 PDF/PPTX/DOCX 时会调用本地 MinerU，把资料转成 Markdown/LaTeX，供 AI 规划使用。"
              : "Optional. When configured, uploads call local MinerU to convert PDF/PPTX/DOCX into Markdown/LaTeX for AI planning."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <StatusIcon enabled={Boolean(mineruCommand.trim())} />
          {mineruCommand.trim() ? (zh ? "已配置" : "Configured") : (zh ? "未配置" : "Not configured")}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block space-y-2">
          <span className="text-sm font-medium">MINERU_COMMAND</span>
          <input
            value={mineruCommand}
            onChange={(event) => setMineruCommand(event.target.value)}
            placeholder="mineru -p {input} -o {outputDir}"
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
          <p className="text-xs text-slate-500">
            {zh
              ? "{input} 会替换为上传文件路径，{outputDir} 会替换为转录输出目录。留空则使用内置 fallback。"
              : "{input} is replaced with the uploaded file path; {outputDir} is the transcript output folder. Leave empty to use fallback extraction."}
          </p>
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">MINERU_TIMEOUT_MS</span>
          <input
            value={mineruTimeoutMs}
            onChange={(event) => setMineruTimeoutMs(event.target.value)}
            placeholder="600000"
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="text-sm text-slate-600">{message}</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testing}
            onClick={testCommand}
            className="inline-flex items-center justify-center rounded-md border border-line px-4 py-2 text-sm text-slate-700 hover:bg-mist disabled:opacity-60"
          >
            {testing ? (zh ? "测试中..." : "Testing...") : (zh ? "测试命令" : "Test command")}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-pine px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? (zh ? "保存中..." : "Saving...") : (zh ? "保存 MinerU 配置" : "Save MinerU settings")}
          </button>
        </div>
      </div>
    </form>
  );
}

import { getLocale } from "@/lib/i18n";
import { getRuntimeAISettings } from "@/lib/ai/settings";
import { AISettingsForm } from "@/components/AISettingsForm";
import { MinerUSettingsForm } from "@/components/MinerUSettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const locale = await getLocale();
  const zh = locale === "zh";
  const settings = getRuntimeAISettings();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-pine">{zh ? "设置" : "Settings"}</p>
        <h1 className="mt-2 text-3xl font-semibold">{zh ? "AI provider" : "AI provider"}</h1>
        <p className="mt-3 text-slate-600">
          {zh
            ? "MVP 使用 server-side 的 OpenAI-compatible provider。你可以在这里配置，API key 会保存到本地 .env.local，不会在浏览器里回显。"
            : "The MVP uses an OpenAI-compatible server-side provider. You can configure it here; the API key is saved to local .env.local and is never displayed back in the browser."}
        </p>
      </div>

      <AISettingsForm
        locale={locale}
        initialSettings={{
          baseUrl: settings.baseUrl,
          modelName: settings.modelName,
          apiKeyConfigured: settings.apiKeyConfigured
        }}
      />

      <MinerUSettingsForm
        locale={locale}
        initialSettings={{
          mineruCommand: settings.mineruCommand,
          mineruConfigured: settings.mineruConfigured,
          mineruTimeoutMs: settings.mineruTimeoutMs
        }}
      />

      <section className="rounded-lg border border-line bg-white p-5">
        <h2 className="font-semibold">{zh ? "示例 .env.local" : "Example .env.local"}</h2>
        <pre className="mt-3 overflow-auto rounded-md bg-ink p-4 text-sm text-white">{`AI_API_BASE_URL=https://api.deepseek.com
AI_API_KEY=your-server-side-key
AI_MODEL_NAME=deepseek-v4-pro
MINERU_COMMAND=mineru -p {input} -o {outputDir}
MINERU_TIMEOUT_MS=600000`}</pre>
      </section>
    </div>
  );
}

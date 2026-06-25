import { ExternalLink } from "lucide-react";
import type { Resource } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import { RichText } from "./RichText";

function fallbackSearchUrl(resource: Resource) {
  const query = `${resource.title || ""} ${resource.instruction || ""}`.trim() || "learning resource";
  return `https://www.google.com/search?q=${encodeURIComponent(query.slice(0, 180))}`;
}

function extractUrls(text: string) {
  return Array.from(new Set(text.match(/https?:\/\/[^\s)）\]}]+/g) || []));
}

export function ResourceList({ resources, locale }: { resources: Resource[]; locale: Locale }) {
  if (!resources.length) {
    return <p className="text-sm text-slate-500">{locale === "zh" ? "还没有资源。可以先使用上传资料，后续版本会支持添加链接。" : "No resources attached yet. Use your uploaded material or add links in a later version."}</p>;
  }

  return (
    <div className="space-y-3">
      {resources.map((resource, index) => {
        const title = resource.title?.trim() || (locale === "zh" ? "学习资源搜索" : "Learning resource search");
        const type = resource.type || "webpage";
        const estimatedMinutes = resource.estimatedMinutes && resource.estimatedMinutes > 0 ? resource.estimatedMinutes : 20;
        const textUrls = extractUrls(`${resource.url || ""} ${resource.title || ""} ${resource.instruction || ""}`);
        const links = textUrls.length ? textUrls : [resource.url?.trim() || fallbackSearchUrl(resource)];
        const instruction = resource.instruction?.trim() || (locale === "zh" ? "打开链接，按今天任务要求阅读或观看。" : "Open the link and follow today's task instructions.");
        const cleanInstruction = instruction.replace(/https?:\/\/[^\s)）\]}]+/g, "").replace(/\s{2,}/g, " ").trim() || instruction;

        return (
          <div key={resource.id || `${title}-${index}`} className="rounded-md border border-line bg-white p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{title.replace(/https?:\/\/[^\s)）\]}]+/g, "").trim() || title}</p>
                <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{type} · {estimatedMinutes} min</p>
              </div>
            </div>
            <p className="mt-2 break-words text-sm text-slate-600"><RichText value={cleanInstruction} /></p>
            <div className="mt-3 flex flex-wrap gap-2">
              {links.map((link, linkIndex) => (
                <a
                  key={`${resource.id || title}-${linkIndex}-${link}`}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-pine hover:bg-mist"
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${title} link ${linkIndex + 1}`}
                  title={link}
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[220px] truncate">{links.length > 1 ? `${locale === "zh" ? "链接" : "Link"} ${linkIndex + 1}` : locale === "zh" ? "打开资源" : "Open resource"}</span>
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

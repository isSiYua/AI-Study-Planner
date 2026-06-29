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

function isUsefulLink(value: string) {
  try {
    const url = new URL(value);
    const raw = decodeURIComponent(value);
    if (/[\u4e00-\u9fff]/.test(raw)) return false;
    if (/(your-username|example\.com|localhost|127\.0\.0\.1)/i.test(raw)) return false;
    if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url.pathname)) return false;
    if (/\.git(\?.*)?$/i.test(url.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

function isGenericInstruction(value: string) {
  return /按今日教案中对应说明|不需要把整站全部看完|follow today's task|according to today's lesson plan/i.test(value);
}

function instructionForResource(resource: Resource, locale: Locale) {
  const zh = locale === "zh";
  const url = resource.url || "";
  const title = resource.title || "";
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();

  if (url.includes("github.com/join")) {
    return zh
      ? "用途：创建 GitHub 账号。怎么用：打开后注册或登录；注册完成后确认你能进入 GitHub 首页。产出：在笔记里写下你的 GitHub 用户名，并记录之后项目代码会放在哪个仓库。"
      : "Purpose: create a GitHub account. Use it by signing up or signing in, then confirm you can reach the GitHub home page. Output: write your username and where future project repos will live.";
  }

  if (url.includes("python.org/downloads")) {
    return zh
      ? "用途：安装 macOS 版 Python。怎么用：打开后下载最新稳定版 macOS installer；安装后在 Terminal 运行 python3 --version 验证。产出：截图或记录版本号。"
      : "Purpose: install Python for macOS. Download the latest stable macOS installer, then verify in Terminal with python3 --version. Output: record the version.";
  }

  if (url.includes("code.visualstudio.com")) {
    return zh
      ? "用途：安装 VS Code。怎么用：下载 macOS 版本，拖入 Applications；打开后安装 Python 扩展。产出：能打开学习文件夹并新建 .py 文件。"
      : "Purpose: install VS Code. Download the macOS build, move it to Applications, then install the Python extension. Output: open the study folder and create a .py file.";
  }

  if (url.includes("git-scm.com") || title.toLowerCase().includes("git")) {
    return zh
      ? "用途：安装或查 Git 命令。怎么用：macOS 推荐先在 Terminal 运行 git --version；如果提示安装 Command Line Tools，按提示安装。产出：记录 git --version 的输出。"
      : "Purpose: install or check Git commands. On macOS, run git --version first; if Command Line Tools are requested, install them. Output: record the version.";
  }

  if (resource.type === "video" || host.includes("youtube") || host.includes("bilibili")) {
    return zh
      ? "用途：看一个具体演示，不是刷视频。怎么用：先看目录或前 3 分钟，确认主题匹配；观看时每 5 分钟暂停一次，把讲到的命令、函数或概念写进笔记。产出：3 条要点和 1 个你亲手复现的动作。"
      : "Purpose: watch a concrete demo, not browse videos. Check the intro/chapters first, pause every 5 minutes, and write commands, APIs, or concepts. Output: 3 notes and 1 reproduced action.";
  }

  if (resource.type === "github" || host.includes("github.com")) {
    return zh
      ? "用途：看真实项目或示例代码。怎么用：先读 README，再看 examples、src 或 docs；不要一上来 clone 大项目。产出：记录项目入口文件、安装命令、你能借鉴的 2 个写法。"
      : "Purpose: inspect a real project or example. Read README first, then examples/src/docs. Do not clone a large project immediately. Output: entry file, install command, and 2 useful patterns.";
  }

  return zh
    ? `用途：补充今天主题的权威解释。怎么用：打开 ${host || "该页面"} 后只读和“${title}”相关的介绍、安装、Quickstart 或示例部分；跳过广告、评论和过深章节。产出：写 5 个关键词、3 个步骤、1 个仍然不懂的问题。`
    : `Purpose: support today's topic with a reliable explanation. Open ${host || "the page"} and read only the intro, install, quickstart, or example sections related to "${title}". Skip ads/comments/deep sections. Output: 5 keywords, 3 steps, and 1 open question.`;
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
        const textUrls = extractUrls(`${resource.url || ""} ${resource.title || ""} ${resource.instruction || ""}`).filter(isUsefulLink);
        const primaryUrl = resource.url?.trim();
        const links = textUrls.length
          ? textUrls
          : primaryUrl && isUsefulLink(primaryUrl)
            ? [primaryUrl]
            : [fallbackSearchUrl(resource)];
        const instruction = resource.instruction?.trim() || (locale === "zh" ? "打开链接，按今天任务要求阅读或观看。" : "Open the link and follow today's task instructions.");
        const cleanInstruction = isGenericInstruction(instruction)
          ? instructionForResource(resource, locale)
          : instruction.replace(/https?:\/\/[^\s)）\]}]+/g, "").replace(/\s{2,}/g, " ").trim() || instruction;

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

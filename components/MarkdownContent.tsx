"use client";

import type { ReactNode } from "react";
import { RichText } from "./RichText";

type MarkdownContentProps = {
  value: string;
};

function isBlockStart(line: string) {
  return Boolean(
    line.match(/^#{1,6}\s+/) ||
    line.match(/^```/) ||
    line.match(/^---+$/) ||
    line.match(/^>\s?/) ||
    line.match(/^\s*[-*+]\s+/) ||
    line.match(/^\s*\d+\.\s+/) ||
    isTableStart(line)
  );
}

function isTableStart(line: string) {
  return line.includes("|");
}

function splitTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string) {
  const cells = splitTableRow(line);
  return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function cleanUrl(url: string) {
  return url.replace(/[.,;:!?，。；：！？]+$/, "");
}

function renderInlinePlain(value: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*|_[^_\n]+?_)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) {
      nodes.push(<RichText key={`${keyPrefix}-text-${cursor}`} value={value.slice(cursor, match.index)} />);
    }

    const raw = match[0];
    const strong = raw.startsWith("**") || raw.startsWith("__");
    const content = strong ? raw.slice(2, -2) : raw.slice(1, -1);
    nodes.push(
      strong ? (
        <strong key={`${keyPrefix}-strong-${match.index}`} className="font-semibold text-ink">
          <RichText value={content} />
        </strong>
      ) : (
        <em key={`${keyPrefix}-em-${match.index}`} className="italic">
          <RichText value={content} />
        </em>
      )
    );
    cursor = match.index + raw.length;
  }

  if (cursor < value.length) {
    nodes.push(<RichText key={`${keyPrefix}-text-${cursor}`} value={value.slice(cursor)} />);
  }

  return nodes;
}

function InlineMarkdown({ value }: { value: string }) {
  const nodes: ReactNode[] = [];
  const pattern = /(`[^`]+`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) {
      nodes.push(...renderInlinePlain(value.slice(cursor, match.index), `plain-${cursor}`));
    }

    const raw = match[0];
    if (raw.startsWith("`")) {
      nodes.push(
        <code key={`code-${match.index}`} className="rounded bg-mist px-1 py-0.5 font-mono text-[0.92em] text-ink">
          {raw.slice(1, -1)}
        </code>
      );
    } else {
      const label = match[2] || match[3];
      const url = cleanUrl(match[3]);
      nodes.push(
        <a
          key={`link-${match.index}`}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="break-words font-medium text-pine underline decoration-pine/30 underline-offset-2 hover:decoration-pine"
        >
          {label}
        </a>
      );
    }
    cursor = match.index + raw.length;
  }

  if (cursor < value.length) {
    nodes.push(...renderInlinePlain(value.slice(cursor), `plain-${cursor}`));
  }

  return <>{nodes}</>;
}

export function MarkdownContent({ value }: MarkdownContentProps) {
  const lines = value.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const fence = trimmed.match(/^```(\w+)?/);
    if (fence) {
      const language = fence[1] || "";
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <div key={`code-${index}`} className="overflow-hidden rounded-md border border-slate-200 bg-slate-950">
          {language ? <div className="border-b border-white/10 px-3 py-1 text-xs uppercase text-slate-400">{language}</div> : null}
          <pre className="overflow-x-auto p-4 text-sm leading-6 text-slate-100">
            <code>{code.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const content = heading[2].replace(/^#+\s*/, "");
      const className = level === 1
        ? "mt-1 text-2xl font-semibold tracking-normal text-ink"
        : level === 2
          ? "mt-6 border-t border-line pt-4 text-xl font-semibold tracking-normal text-ink"
          : "mt-5 text-base font-semibold tracking-normal text-ink";
      const headingContent = <InlineMarkdown value={content} />;
      blocks.push(
        level === 1
          ? <h2 key={`heading-${index}`} className={className}>{headingContent}</h2>
          : level === 2
            ? <h3 key={`heading-${index}`} className={className}>{headingContent}</h3>
            : <h4 key={`heading-${index}`} className={className}>{headingContent}</h4>
      );
      index += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${index}`} className="border-line" />);
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quote.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote key={`quote-${index}`} className="rounded-md border-l-4 border-pine/40 bg-mist px-4 py-3 text-slate-700">
          <InlineMarkdown value={quote.join("\n")} />
        </blockquote>
      );
      continue;
    }

    const listKind = trimmed.match(/^\s*(?:[-*+]\s+|\d+\.\s+)/);
    if (listKind) {
      const ordered = /^\s*\d+\.\s+/.test(trimmed);
      const items: string[] = [];
      while (index < lines.length) {
        const current = lines[index];
        if (ordered && !/^\s*\d+\.\s+/.test(current)) break;
        if (!ordered && !/^\s*[-*+]\s+/.test(current)) break;
        items.push(current.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").trim());
        index += 1;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag key={`list-${index}`} className={`space-y-2 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>
          {items.map((item, itemIndex) => (
            <li key={`${itemIndex}-${item.slice(0, 24)}`} className="leading-7">
              <InlineMarkdown value={item} />
            </li>
          ))}
        </ListTag>
      );
      continue;
    }

    if (isTableStart(line) && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const header = splitTableRow(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={`table-${index}`} className="overflow-x-auto rounded-md border border-line">
          <table className="min-w-full border-collapse text-sm">
            <thead className="bg-mist text-ink">
              <tr>
                {header.map((cell, cellIndex) => (
                  <th key={`${cellIndex}-${cell}`} className="border-b border-line px-3 py-2 text-left font-semibold">
                    <InlineMarkdown value={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`row-${rowIndex}`} className="odd:bg-white even:bg-slate-50">
                  {row.map((cell, cellIndex) => (
                    <td key={`${rowIndex}-${cellIndex}`} className="border-b border-line px-3 py-2 align-top">
                      <InlineMarkdown value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`} className="leading-7 text-slate-700">
        <InlineMarkdown value={paragraph.join(" ")} />
      </p>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-line bg-white p-5 text-sm text-slate-700 shadow-sm">
      {blocks}
    </div>
  );
}

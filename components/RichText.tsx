"use client";

import katex from "katex";

type Segment = {
  text: string;
  math?: boolean;
  display?: boolean;
};

function parseMathSegments(value: string): Segment[] {
  const segments: Segment[] = [];
  const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([^)]+?\\\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) {
      segments.push({ text: value.slice(cursor, match.index) });
    }

    const raw = match[0];
    const display = raw.startsWith("$$") || raw.startsWith("\\[");
    const text = raw.startsWith("$$")
      ? raw.slice(2, -2)
      : raw.startsWith("\\[")
        ? raw.slice(2, -2)
        : raw.startsWith("\\(")
          ? raw.slice(2, -2)
          : raw.slice(1, -1);
    segments.push({ text, math: true, display });
    cursor = match.index + raw.length;
  }

  if (cursor < value.length) {
    segments.push({ text: value.slice(cursor) });
  }

  return segments;
}

function renderLatex(value: string, displayMode: boolean) {
  try {
    return katex.renderToString(value, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false
    });
  } catch {
    return value;
  }
}

export function RichText({ value }: { value: string }) {
  const segments = parseMathSegments(value);

  return (
    <>
      {segments.map((segment, index) => {
        if (!segment.math) {
          return <span key={index}>{segment.text}</span>;
        }

        const html = renderLatex(segment.text, Boolean(segment.display));
        return (
          <span
            key={index}
            className={segment.display ? "my-2 block overflow-x-auto" : "inline-block max-w-full align-baseline"}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </>
  );
}

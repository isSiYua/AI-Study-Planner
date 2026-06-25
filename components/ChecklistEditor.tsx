"use client";

import type { ChecklistItem } from "@/lib/types";

export function ChecklistEditor({
  items,
  onChange
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <label key={item.id} className="flex min-h-10 items-start gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={item.completed}
            onChange={(event) =>
              onChange(items.map((candidate) => (candidate.id === item.id ? { ...candidate, completed: event.target.checked } : candidate)))
            }
            className="mt-1 h-4 w-4 accent-pine"
          />
          <span className={item.completed ? "text-slate-400 line-through" : "text-slate-700"}>{item.text}</span>
        </label>
      ))}
    </div>
  );
}

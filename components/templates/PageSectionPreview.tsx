"use client";

import { Button, Text } from "@heroui/react";
import { useMemo, useState } from "react";
import { PAGE_SECTIONS } from "@/lib/pageSections";

type Props = {
  templateSections: string[];
  effectiveSections: string[];
  onChange: (next: string[]) => void;
  title?: string;
};

export function PageSectionPreview({
  templateSections,
  effectiveSections,
  onChange,
  title = "Page Sections Preview",
}: Props) {
  const [addKey, setAddKey] = useState("");
  const availableToAdd = useMemo(
    () => Object.keys(PAGE_SECTIONS).filter((k) => !effectiveSections.includes(k)),
    [effectiveSections],
  );

  function move(index: number, dir: -1 | 1) {
    const nextIndex = index + dir;
    if (nextIndex < 0 || nextIndex >= effectiveSections.length) return;
    const next = [...effectiveSections];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  }

  function remove(index: number) {
    onChange(effectiveSections.filter((_, i) => i !== index));
  }

  function add() {
    if (!addKey || effectiveSections.includes(addKey)) return;
    onChange([...effectiveSections, addKey]);
    setAddKey("");
  }

  function reset() {
    onChange([...templateSections]);
  }

  return (
    <div className="mt-4 rounded-xl border border-[var(--seo-border)] bg-slate-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Text className="font-medium text-[var(--seo-ink)]">{title}</Text>
        <Button size="sm" variant="secondary" onPress={reset}>
          Reset to template default
        </Button>
      </div>

      <div className="space-y-2">
        {effectiveSections.map((key, index) => {
          const meta = PAGE_SECTIONS[key];
          return (
            <div
              key={`${key}-${index}`}
              className="rounded-lg border border-[var(--seo-border)] border-l-4 border-l-sky-400 bg-white px-3 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--seo-ink)]">
                    {index + 1}. <span className="font-mono text-xs">{key}</span>
                  </p>
                  <p className="text-xs text-[var(--seo-mute)]">{meta?.description ?? key}</p>
                  {meta?.bestFor ? (
                    <span className="mt-1 inline-block rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700">
                      Best for: {meta.bestFor}
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="secondary" onPress={() => move(index, -1)}>
                    ↑
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => move(index, 1)}>
                    ↓
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => remove(index)}>
                    ✕
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          className="min-w-[16rem] rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
          value={addKey}
          onChange={(e) => setAddKey(e.target.value)}
        >
          <option value="">Add section...</option>
          {availableToAdd.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
        <Button size="sm" variant="secondary" onPress={add} isDisabled={!addKey}>
          Add Section
        </Button>
      </div>
    </div>
  );
}

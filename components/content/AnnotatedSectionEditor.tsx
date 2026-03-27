"use client";

import { Button, Input, Text, TextArea } from "@heroui/react";
import { useMemo, useState } from "react";
import { PAGE_SECTIONS } from "@/lib/pageSections";
import type { AnnotatedSection } from "@/types";

type Props = {
  value: AnnotatedSection[];
  onChange: (next: AnnotatedSection[]) => void;
  title?: string;
};

function normalizeSections(keys: string[]): AnnotatedSection[] {
  return keys.map((key) => ({
    key,
    description: PAGE_SECTIONS[key]?.description ?? key,
    note: null,
  }));
}

export function AnnotatedSectionEditor({ value, onChange, title = "Page Sections" }: Props) {
  const [addKey, setAddKey] = useState("");
  const [openNotes, setOpenNotes] = useState<Set<number>>(() => new Set());

  const availableToAdd = useMemo(() => {
    const used = new Set(value.map((v) => v.key));
    return Object.keys(PAGE_SECTIONS).filter((k) => !used.has(k));
  }, [value]);

  const move = (index: number, dir: -1 | 1) => {
    const nextIndex = index + dir;
    if (nextIndex < 0 || nextIndex >= value.length) return;
    const next = [...value];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  };

  const remove = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    setOpenNotes((prev) => {
      const out = new Set<number>();
      for (const i of Array.from(prev)) {
        if (i === index) continue;
        out.add(i > index ? i - 1 : i);
      }
      return out;
    });
  };

  const setNote = (index: number, note: string) => {
    const next = [...value];
    next[index] = { ...next[index], note: note.trim() ? note : null };
    onChange(next);
  };

  const toggleNote = (index: number) => {
    setOpenNotes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const add = () => {
    if (!addKey) return;
    const next = [...value, ...normalizeSections([addKey])];
    onChange(next);
    setAddKey("");
  };

  const resetTo = (keys: string[]) => {
    onChange(normalizeSections(keys));
    setOpenNotes(new Set());
  };

  return (
    <div className="mt-4 rounded-xl border border-[var(--seo-border)] bg-slate-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Text className="font-medium text-[var(--seo-ink)]">{title}</Text>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => resetTo(value.map((v) => v.key))}
          isDisabled={value.length === 0}
        >
          Keep order (clear notes)
        </Button>
      </div>

      <div className="space-y-2">
        {value.map((row, index) => {
          const meta = PAGE_SECTIONS[row.key];
          const showNote = openNotes.has(index);
          return (
            <div
              key={`${row.key}-${index}`}
              className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--seo-ink)]">
                    {index + 1}. <span className="font-mono text-xs">{row.key}</span>
                  </p>
                  <p className="text-xs text-[var(--seo-mute)]">{meta?.description ?? row.description}</p>
                  {row.note ? (
                    <p className="mt-2 text-xs text-[var(--seo-ink)]">
                      <span className="font-medium">Note:</span> {row.note}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="secondary" onPress={() => move(index, -1)}>
                    ↑
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => move(index, 1)}>
                    ↓
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => toggleNote(index)}>
                    ✏️
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => remove(index)}>
                    ✕
                  </Button>
                </div>
              </div>

              {showNote ? (
                <div className="mt-3">
                  <TextArea
                    value={row.note ?? ""}
                    onChange={(e) => setNote(index, e.target.value)}
                    placeholder="Add instructions for this section (e.g., 'Use real testimonials from business context', 'Include 5 items not 3')"
                    className="min-h-[72px]"
                  />
                </div>
              ) : null}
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
          <option value="">Add section…</option>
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

      <div className="mt-3 rounded-lg border border-[var(--seo-border)] bg-white/70 px-3 py-2 text-xs text-[var(--seo-mute)]">
        Tip: Notes are only instructions — they don’t affect ordering unless you reorder sections above.
      </div>
    </div>
  );
}


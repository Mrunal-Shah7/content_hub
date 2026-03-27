"use client";

import { Button, Input, Text, TextArea } from "@heroui/react";
import { useMemo, useState } from "react";
import type { AnnotatedHeading } from "@/types";

type Props = {
  value: AnnotatedHeading[];
  onChange: (next: AnnotatedHeading[]) => void;
  title?: string;
};

function clampTag(tag: string): AnnotatedHeading["tag"] {
  const t = tag.toUpperCase();
  if (t === "H1" || t === "H2" || t === "H3" || t === "H4" || t === "H5" || t === "H6") return t;
  return "H2";
}

export function AnnotatedHTagEditor({ value, onChange, title = "Structure (H-tags)" }: Props) {
  const [openNotes, setOpenNotes] = useState<Set<number>>(() => new Set());
  const [newTag, setNewTag] = useState<AnnotatedHeading["tag"]>("H2");
  const [newText, setNewText] = useState("");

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

  const toggleNote = (index: number) => {
    setOpenNotes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const updateRow = (index: number, patch: Partial<AnnotatedHeading>) => {
    const next = [...value];
    next[index] = {
      ...next[index],
      ...patch,
      tag: patch.tag ? clampTag(patch.tag) : next[index].tag,
      note: patch.note !== undefined ? (patch.note?.trim() ? patch.note : null) : next[index].note,
      text: patch.text !== undefined ? patch.text : next[index].text,
    };
    onChange(next);
  };

  const addHeading = () => {
    const text = newText.trim();
    if (!text) return;
    onChange([...value, { tag: newTag, text, note: null }]);
    setNewText("");
  };

  const addH3Under = (index: number) => {
    const next = [...value];
    next.splice(index + 1, 0, { tag: "H3", text: "New subheading", note: null });
    onChange(next);
    setOpenNotes((prev) => new Set(prev).add(index + 1));
  };

  const indent = (index: number) => {
    const cur = value[index];
    if (!cur) return;
    if (cur.tag === "H1") return;
    const nextTag = cur.tag === "H2" ? "H3" : cur.tag === "H3" ? "H4" : cur.tag === "H4" ? "H5" : "H6";
    updateRow(index, { tag: nextTag });
  };

  const outdent = (index: number) => {
    const cur = value[index];
    if (!cur) return;
    const nextTag = cur.tag === "H6" ? "H5" : cur.tag === "H5" ? "H4" : cur.tag === "H4" ? "H3" : cur.tag === "H3" ? "H2" : "H1";
    updateRow(index, { tag: nextTag });
  };

  const hasAny = value.length > 0;
  const hasH1 = useMemo(() => value.some((h) => h.tag === "H1"), [value]);

  return (
    <div className="mt-4 rounded-xl border border-[var(--seo-border)] bg-slate-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Text className="font-medium text-[var(--seo-ink)]">{title}</Text>
          {!hasH1 ? (
            <Text className="mt-1 text-xs text-amber-800">
              Tip: Add an H1 at the top for blogs. If you leave it out, the system will infer one.
            </Text>
          ) : null}
        </div>
        {hasAny ? (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setOpenNotes(new Set());
              onChange(value.map((h) => ({ ...h, note: null })));
            }}
          >
            Clear notes
          </Button>
        ) : null}
      </div>

      <div className="space-y-2">
        {value.map((row, index) => {
          const showNote = openNotes.has(index);
          const pad =
            row.tag === "H1"
              ? "pl-0"
              : row.tag === "H2"
                ? "pl-2"
                : row.tag === "H3"
                  ? "pl-5"
                  : row.tag === "H4"
                    ? "pl-8"
                    : row.tag === "H5"
                      ? "pl-11"
                      : "pl-14";
          return (
            <div key={`${row.tag}-${index}`} className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2">
              <div className={`flex items-start justify-between gap-2 ${pad}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {row.tag}
                    </span>
                    <Input
                      value={row.text}
                      onChange={(e) => updateRow(index, { text: e.target.value })}
                      className="min-w-0 flex-1"
                      size="sm"
                      aria-label={`${row.tag} text`}
                    />
                  </div>
                  {row.note ? (
                    <p className="mt-2 text-xs text-[var(--seo-ink)]">
                      <span className="font-medium">Note:</span> {row.note}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Button size="sm" variant="secondary" onPress={() => move(index, -1)}>
                    ↑
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => move(index, 1)}>
                    ↓
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => outdent(index)} isDisabled={row.tag === "H1"}>
                    ←
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => indent(index)} isDisabled={row.tag === "H6"}>
                    →
                  </Button>
                  {row.tag === "H2" ? (
                    <Button size="sm" variant="secondary" onPress={() => addH3Under(index)}>
                      +H3
                    </Button>
                  ) : null}
                  <Button size="sm" variant="secondary" onPress={() => toggleNote(index)}>
                    ✏️
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => remove(index)}>
                    ✕
                  </Button>
                </div>
              </div>

              {showNote ? (
                <div className={`mt-3 ${pad}`}>
                  <TextArea
                    value={row.note ?? ""}
                    onChange={(e) => updateRow(index, { note: e.target.value })}
                    placeholder="Add a note for Claude about this section (e.g., 'Include a comparison table', 'Keep this under 200 words')"
                    className="min-h-[72px]"
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Text className="text-xs font-medium text-[var(--seo-mute)]">Tag</Text>
          <select
            className="w-28 rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
            value={newTag}
            onChange={(e) => setNewTag(clampTag(e.target.value))}
          >
            {(["H1", "H2", "H3", "H4"] as const).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-[12rem] flex-1 flex-col gap-1">
          <Text className="text-xs font-medium text-[var(--seo-mute)]">Heading text</Text>
          <Input value={newText} onChange={(e) => setNewText(e.target.value)} placeholder="New heading…" />
        </div>
        <Button size="sm" variant="secondary" onPress={addHeading} isDisabled={!newText.trim()}>
          Add Heading
        </Button>
      </div>

      {!hasH1 ? (
        <div className="mt-3 rounded-lg border border-[var(--seo-border)] bg-white/70 px-3 py-2 text-xs text-[var(--seo-mute)]">
          Your first heading can be H1. If you start with H2, the system will still generate an H1 automatically.
        </div>
      ) : null}
    </div>
  );
}


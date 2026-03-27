"use client";

import { Accordion, Button, Text } from "@heroui/react";
import { PAGE_SECTION_CATEGORIES, PAGE_SECTIONS } from "@/lib/pageSections";

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
};

export function PageSectionsEditor({ value, onChange }: Props) {
  const selected = value ?? [];

  function addSection(key: string) {
    if (selected.includes(key)) return;
    onChange([...selected, key]);
  }

  function removeSection(index: number) {
    onChange(selected.filter((_, i) => i !== index));
  }

  function moveSection(index: number, dir: -1 | 1) {
    const nextIndex = index + dir;
    if (nextIndex < 0 || nextIndex >= selected.length) return;
    const next = [...selected];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-[var(--seo-border)] bg-slate-50/30 p-3">
        <Text className="mb-2 text-sm font-semibold text-[var(--seo-ink)]">Available sections</Text>
        <Accordion.Root>
          {PAGE_SECTION_CATEGORIES.map((cat) => (
            <Accordion.Item key={cat.id} id={cat.id} className="border-b border-[var(--seo-border)]">
              <Accordion.Heading>
                <Accordion.Trigger className="flex w-full items-center justify-between py-2 text-left text-sm font-medium text-[var(--seo-ink)]">
                  <span>{cat.title}</span>
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body className="space-y-2 pb-3">
                  {cat.keys.map((key) => {
                    const meta = PAGE_SECTIONS[key];
                    if (!meta) return null;
                    return (
                      <div key={key} className="rounded-lg border border-[var(--seo-border)] bg-white p-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-semibold text-[var(--seo-ink)]">{key}</p>
                            <p className="text-xs text-[var(--seo-mute)]">{meta.description}</p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            isDisabled={selected.includes(key)}
                            onPress={() => addSection(key)}
                          >
                            Add
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>

      <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-3">
        <Text className="mb-2 text-sm font-semibold text-[var(--seo-ink)]">Selected sections</Text>
        <div className="space-y-2">
          {selected.length === 0 ? (
            <Text className="text-xs text-[var(--seo-mute)]">No sections selected yet.</Text>
          ) : (
            selected.map((key, i) => {
              const meta = PAGE_SECTIONS[key];
              return (
                <div key={`${key}-${i}`} className="rounded-lg border border-[var(--seo-border)] bg-white p-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[var(--seo-ink)]">
                        {i + 1}. {key}
                      </p>
                      <p className="text-xs text-[var(--seo-mute)]">{meta?.description ?? key}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="secondary" onPress={() => moveSection(i, -1)}>
                        ↑
                      </Button>
                      <Button size="sm" variant="secondary" onPress={() => moveSection(i, 1)}>
                        ↓
                      </Button>
                      <Button size="sm" variant="secondary" onPress={() => removeSection(i)}>
                        ✕
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

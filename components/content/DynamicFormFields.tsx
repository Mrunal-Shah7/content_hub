"use client";

import React from "react";
import { Button, Input, Label, Text, TextArea, TextField } from "@heroui/react";
import { EmailSectionsInput } from "@/components/content/email/EmailSectionsInput";
import { ProductFeaturesInput } from "@/components/content/product/ProductFeaturesInput";
import type { FormFieldDefinition } from "@/types";

type Props = {
  fields: FormFieldDefinition[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
};

function TagsInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = React.useState("");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          className="flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const t = draft.trim();
              if (t) {
                onChange([...value, t]);
                setDraft("");
              }
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onPress={() => {
            const t = draft.trim();
            if (t) {
              onChange([...value, t]);
              setDraft("");
            }
          }}
        >
          Add
        </Button>
      </div>
      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag, i) => (
            <button
              key={`${tag}-${i}`}
              type="button"
              className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-[var(--seo-ink)]"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            >
              {tag}
              <span className="text-[var(--seo-mute)]">×</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DynamicFormFields({ fields, values, onChange }: Props) {
  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => {
        const v = values[f.key];
        const required = f.required;

        switch (f.type) {
          case "tags": {
            if (f.key === "sections") {
              const arr = Array.isArray(v) ? v.map(String) : [];
              return (
                <div key={f.key} className="flex flex-col gap-1.5">
                  <EmailSectionsInput value={arr} onChange={(nv) => onChange(f.key, nv)} />
                </div>
              );
            }
            if (f.key === "features") {
              const rows = Array.isArray(v)
                ? v.map((item) => {
                    if (item && typeof item === "object") {
                      const o = item as { feature?: unknown; benefit?: unknown };
                      return {
                        feature: typeof o.feature === "string" ? o.feature : "",
                        benefit: typeof o.benefit === "string" ? o.benefit : "",
                      };
                    }
                    return { feature: String(item ?? ""), benefit: "" };
                  })
                : [];
              return (
                <div key={f.key} className="flex flex-col gap-1.5">
                  <ProductFeaturesInput value={rows} onChange={(nv) => onChange(f.key, nv)} />
                </div>
              );
            }
            const arr = Array.isArray(v) ? v.map(String) : [];
            return (
              <div key={f.key} className="flex flex-col gap-1.5">
                <Label>
                  {f.label}
                  {required ? " *" : ""}
                </Label>
                <TagsInput value={arr} onChange={(nv) => onChange(f.key, nv)} placeholder={f.placeholder} />
              </div>
            );
          }
          case "textarea":
            return (
              <div key={f.key} className="flex flex-col gap-1.5">
                <Label>
                  {f.label}
                  {required ? " *" : ""}
                </Label>
                <TextArea
                  value={typeof v === "string" ? v : v == null ? "" : String(v)}
                  onChange={(e) => onChange(f.key, e.target.value)}
                  placeholder={f.placeholder}
                  className="min-h-[100px]"
                />
              </div>
            );
          case "number":
            return (
              <TextField.Root key={f.key} isRequired={required} className="flex flex-col gap-1.5">
                <Label>{f.label}</Label>
                <Input
                  type="number"
                  value={v === undefined || v === null ? "" : String(v)}
                  onChange={(e) => onChange(f.key, e.target.value === "" ? null : Number(e.target.value))}
                  placeholder={f.placeholder}
                />
              </TextField.Root>
            );
          case "select":
            return (
              <div key={f.key} className="flex flex-col gap-1.5">
                <Label>
                  {f.label}
                  {required ? " *" : ""}
                </Label>
                <select
                  className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                  value={typeof v === "string" ? v : f.defaultValue != null ? String(f.defaultValue) : ""}
                  onChange={(e) => onChange(f.key, e.target.value)}
                >
                  <option value="">—</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            );
          case "multiselect": {
            const arr = Array.isArray(v) ? v.map(String) : [];
            return (
              <div key={f.key} className="flex flex-col gap-1.5">
                <Label>
                  {f.label}
                  {required ? " *" : ""}
                </Label>
                <Text className="text-xs text-[var(--seo-mute)]">Select any that apply.</Text>
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-[var(--seo-border)] bg-slate-50/50 p-3">
                  {(f.options ?? []).map((o) => (
                    <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={arr.includes(o)}
                        onChange={(e) => {
                          if (e.target.checked) onChange(f.key, [...arr, o]);
                          else onChange(
                            f.key,
                            arr.filter((x) => x !== o),
                          );
                        }}
                      />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          }
          default:
            return (
              <TextField.Root key={f.key} isRequired={required} className="flex flex-col gap-1.5">
                <Label>{f.label}</Label>
                <Input
                  value={typeof v === "string" ? v : v == null ? "" : String(v)}
                  onChange={(e) => onChange(f.key, e.target.value)}
                  placeholder={f.placeholder}
                />
              </TextField.Root>
            );
        }
      })}
    </div>
  );
}

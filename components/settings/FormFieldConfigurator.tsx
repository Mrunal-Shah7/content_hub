"use client";

import type { BlogSubtype, ContentType, PageType } from "@prisma/client";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import type { FormFieldDefinition } from "@/types";
import { useClientContext } from "@/components/providers/ClientProvider";

const CONTENT_TYPES: ContentType[] = [
  "BLOG",
  "WEBPAGE",
  "LINKEDIN",
  "INSTAGRAM",
  "FACEBOOK",
  "TWITTER",
  "REDDIT",
  "META",
  "EMAIL",
  "PRODUCT",
];

const BLOG_SUBS: (BlogSubtype | "")[] = [
  "",
  "COMPARISON",
  "HOWTO",
  "LISTICLE",
  "CASESTUDY",
  "ULTIMATE_GUIDE",
  "FAQ_POST",
  "ROUNDUP",
  "THOUGHT_LEADERSHIP",
];

const PAGE_TYPES: (PageType | "")[] = ["", "HOMEPAGE", "SERVICE", "LANDING", "ABOUT", "CONTACT", "PRICING"];

const FIELD_TYPES: FormFieldDefinition["type"][] = [
  "text",
  "textarea",
  "number",
  "select",
  "multiselect",
  "tags",
];

export function FormFieldConfigurator() {
  const { activeClientId } = useClientContext();
  const [contentType, setContentType] = useState<ContentType>("BLOG");
  const [blogSubtype, setBlogSubtype] = useState<BlogSubtype | "">("");
  const [pageType, setPageType] = useState<PageType | "">("");
  const [fields, setFields] = useState<FormFieldDefinition[]>([]);
  const [loading, setLoading] = useState(false);

  const querySuffix = () => {
    const q = new URLSearchParams();
    if (contentType === "BLOG" && blogSubtype) q.set("blogSubtype", blogSubtype);
    if (contentType === "WEBPAGE" && pageType) q.set("pageType", pageType);
    const s = q.toString();
    return s ? `?${s}` : "";
  };

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/clients/${activeClientId}/form-fields/${contentType}${querySuffix()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Load failed");
      const data = (await res.json()) as { fields: FormFieldDefinition[] };
      setFields(data.fields);
    } catch {
      toast.danger("Could not load form fields.");
    } finally {
      setLoading(false);
    }
  }, [activeClientId, contentType, blogSubtype, pageType]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!activeClientId) return;
    const res = await fetch(`/api/clients/${activeClientId}/form-fields/${contentType}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields,
        blogSubtype: contentType === "BLOG" && blogSubtype ? blogSubtype : null,
        pageType: contentType === "WEBPAGE" && pageType ? pageType : null,
      }),
    });
    if (!res.ok) {
      toast.danger("Save failed.");
      return;
    }
    toast.success("Saved form fields.");
    void load();
  };

  const reset = async () => {
    if (!activeClientId) return;
    const res = await fetch(
      `/api/clients/${activeClientId}/form-fields/${contentType}${querySuffix()}`,
      { method: "DELETE", credentials: "include" },
    );
    if (!res.ok) {
      toast.danger("Reset failed.");
      return;
    }
    toast.success("Reset to defaults.");
    void load();
  };

  const updateField = (i: number, patch: Partial<FormFieldDefinition>) => {
    setFields((prev) => prev.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  };

  const removeField = (i: number) => {
    setFields((prev) => prev.filter((_, j) => j !== i));
  };

  const addField = () => {
    setFields((prev) => [
      ...prev,
      {
        key: `custom_${Date.now()}`,
        label: "New field",
        type: "text",
        required: false,
      },
    ]);
  };

  if (!activeClientId) {
    return (
      <Text className="text-sm text-[var(--seo-mute)]">Select a client to edit form fields.</Text>
    );
  }

  return (
    <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
      <Card.Header>
        <Card.Title>Form fields by content type</Card.Title>
        <Card.Description>
          Customize generation form fields for this workspace. Reset removes overrides and restores system defaults.
        </Card.Description>
      </Card.Header>
      <Card.Content className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-[var(--seo-mute)]">Content type</label>
            <select
              className="rounded-lg border border-[var(--seo-border)] bg-white px-2 py-2 text-sm"
              value={contentType}
              onChange={(e) => {
                setContentType(e.target.value as ContentType);
                setBlogSubtype("");
                setPageType("");
              }}
            >
              {CONTENT_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          {contentType === "BLOG" ? (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--seo-mute)]">Blog subtype</label>
              <select
                className="rounded-lg border border-[var(--seo-border)] bg-white px-2 py-2 text-sm"
                value={blogSubtype}
                onChange={(e) => setBlogSubtype(e.target.value as BlogSubtype | "")}
              >
                <option value="">Base (all subtypes)</option>
                {BLOG_SUBS.filter(Boolean).map((b) => (
                  <option key={b} value={b}>
                    {String(b).replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {contentType === "WEBPAGE" ? (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--seo-mute)]">Page type</label>
              <select
                className="rounded-lg border border-[var(--seo-border)] bg-white px-2 py-2 text-sm"
                value={pageType}
                onChange={(e) => setPageType(e.target.value as PageType | "")}
              >
                <option value="">Any / default</option>
                {PAGE_TYPES.filter(Boolean).map((p) => (
                  <option key={p} value={p}>
                    {String(p).replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {loading ? (
          <Text className="text-sm text-[var(--seo-mute)]">Loading…</Text>
        ) : (
          <div className="flex flex-col gap-3">
            {fields.map((f, i) => (
              <div
                key={`${f.key}-${i}`}
                className="grid gap-2 rounded-lg border border-[var(--seo-border)] bg-white/80 p-3 sm:grid-cols-2 lg:grid-cols-6"
              >
                <input
                  className="rounded border px-2 py-1 text-xs font-mono"
                  value={f.key}
                  onChange={(e) => updateField(i, { key: e.target.value })}
                  title="Key"
                />
                <input
                  className="rounded border px-2 py-1 text-sm"
                  value={f.label}
                  onChange={(e) => updateField(i, { label: e.target.value })}
                  title="Label"
                />
                <select
                  className="rounded border px-2 py-1 text-sm"
                  value={f.type}
                  onChange={(e) => updateField(i, { type: e.target.value as FormFieldDefinition["type"] })}
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={f.required}
                    onChange={(e) => updateField(i, { required: e.target.checked })}
                  />
                  Required
                </label>
                <input
                  className="rounded border px-2 py-1 text-sm sm:col-span-2"
                  value={f.placeholder ?? ""}
                  placeholder="Placeholder"
                  onChange={(e) => updateField(i, { placeholder: e.target.value || undefined })}
                />
                <input
                  className="rounded border px-2 py-1 text-xs sm:col-span-2"
                  value={f.options?.join(", ") ?? ""}
                  placeholder="Options (comma-separated, for select/multiselect)"
                  onChange={(e) =>
                    updateField(i, {
                      options: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
                <Button type="button" size="sm" variant="secondary" onPress={() => removeField(i)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onPress={addField}>
            Add field
          </Button>
          <Button type="button" variant="secondary" onPress={() => void reset()}>
            Reset to defaults
          </Button>
          <Button
            type="button"
            className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
            onPress={() => void save()}
          >
            Save
          </Button>
        </div>
      </Card.Content>
    </Card>
  );
}

"use client";

import { BlogSubtype, ContentType, type Template, PageType, type Role } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Input,
  Label,
  Text,
  TextArea,
  TextField,
} from "@heroui/react";
import { PageSectionsEditor } from "@/components/templates/PageSectionsEditor";
import { VariableReference } from "@/components/templates/VariableReference";
import { DEFAULT_PAGE_SECTIONS } from "@/lib/pageSections";

export type TemplateEditorMode =
  | { kind: "createGlobal" }
  | { kind: "editGlobal"; templateId: string }
  | { kind: "createClientVariant"; parentTemplateId: string; clientId: string; suggestedName: string }
  | { kind: "editClientVariant"; clientId: string; clientTemplateId: string };

type ClientTemplateApiRow = {
  id: string;
  templateId: string;
  name: string;
  systemPrompt: string;
  userPrompt: string;
  hTagStructure: unknown;
  pageSections: unknown;
  promptInstructions: string | null;
};

const CONTENT_ORDER: ContentType[] = [
  ContentType.BLOG,
  ContentType.WEBPAGE,
  ContentType.LINKEDIN,
  ContentType.INSTAGRAM,
  ContentType.FACEBOOK,
  ContentType.TWITTER,
  ContentType.REDDIT,
  ContentType.META,
  ContentType.EMAIL,
  ContentType.PRODUCT,
];

const BLOG_SUBTYPES: BlogSubtype[] = [
  BlogSubtype.COMPARISON,
  BlogSubtype.HOWTO,
  BlogSubtype.LISTICLE,
  BlogSubtype.CASESTUDY,
  BlogSubtype.ULTIMATE_GUIDE,
  BlogSubtype.FAQ_POST,
  BlogSubtype.ROUNDUP,
  BlogSubtype.THOUGHT_LEADERSHIP,
];

const PAGE_TYPES: PageType[] = [
  PageType.HOMEPAGE,
  PageType.SERVICE,
  PageType.LANDING,
  PageType.ABOUT,
  PageType.CONTACT,
  PageType.PRICING,
];

function parseHeadings(raw: unknown): string[] {
  if (!raw) return [""];
  if (Array.isArray(raw) && raw.every((x) => typeof x === "string")) {
    return raw.length ? [...raw] : [""];
  }
  return [""];
}

function parsePageSections(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw) && raw.every((x) => typeof x === "string")) return [...raw];
  return [];
}

export function TemplateEditor({ mode, onCancel }: { mode: TemplateEditorMode; onCancel: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<Role | null>(null);
  const isAdmin = userRole === "ADMIN";

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contentType, setContentType] = useState<ContentType>(ContentType.BLOG);
  const [blogSubtype, setBlogSubtype] = useState<BlogSubtype | "">("");
  const [pageType, setPageType] = useState<PageType | "">("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [headings, setHeadings] = useState<string[]>([""]);
  const [pageSections, setPageSections] = useState<string[]>([]);
  const [promptInstructions, setPromptInstructions] = useState("");

  const typeLocked =
    mode.kind === "editGlobal" ||
    mode.kind === "createClientVariant" ||
    mode.kind === "editClientVariant";

  const showDescription = mode.kind === "createGlobal" || mode.kind === "editGlobal";
  const showBlogSubtype = contentType === ContentType.BLOG;
  const showPageType = contentType === ContentType.WEBPAGE;
  const showHTagEditor = contentType === ContentType.BLOG;
  const showPageSectionsEditor = contentType === ContentType.WEBPAGE;

  const applyTemplate = useCallback((t: Template, nameOverride?: string) => {
    setName(nameOverride ?? t.name);
    setDescription(t.description ?? "");
    setContentType(t.contentType);
    setBlogSubtype(t.blogSubtype ?? "");
    setPageType(t.pageType ?? "");
    setSystemPrompt(t.systemPrompt);
    setUserPrompt(t.userPrompt);
    setHeadings(parseHeadings(t.hTagStructure));
    setPageSections(parsePageSections((t as Template & { pageSections?: unknown }).pageSections));
    setPromptInstructions(t.promptInstructions ?? "");
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (!res.ok) return;
        const j = (await res.json()) as { role?: Role };
        if (!cancelled && j.role) setUserRole(j.role);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        if (mode.kind === "createGlobal") {
          setName("");
          setDescription("");
          setContentType(ContentType.BLOG);
          setBlogSubtype("");
          setPageType("");
          setSystemPrompt("");
          setUserPrompt("");
          setHeadings([""]);
          setPageSections([]);
          setPromptInstructions("");
          return;
        }
        if (mode.kind === "editGlobal") {
          const res = await fetch(`/api/templates/${mode.templateId}`, { credentials: "include" });
          if (!res.ok) throw new Error("Could not load template");
          const t = (await res.json()) as Template;
          if (!cancelled) applyTemplate(t);
          return;
        }
        if (mode.kind === "createClientVariant") {
          const res = await fetch(`/api/templates/${mode.parentTemplateId}`, { credentials: "include" });
          if (!res.ok) throw new Error("Could not load parent template");
          const t = (await res.json()) as Template;
          if (!cancelled) applyTemplate(t, mode.suggestedName);
          return;
        }
        const res = await fetch(`/api/clients/${mode.clientId}/templates`, { credentials: "include" });
        if (!res.ok) throw new Error("Could not load client templates");
        const list = (await res.json()) as ClientTemplateApiRow[];
        const v = list.find((x) => x.id === mode.clientTemplateId);
        if (!v) throw new Error("Variant not found");
        const parentRes = await fetch(`/api/templates/${v.templateId}`, { credentials: "include" });
        const parent = parentRes.ok ? ((await parentRes.json()) as Template) : null;
        if (!cancelled) {
          setName(v.name);
          setDescription("");
          if (parent) {
            setContentType(parent.contentType);
            setBlogSubtype(parent.blogSubtype ?? "");
            setPageType(parent.pageType ?? "");
          }
          setSystemPrompt(v.systemPrompt);
          setUserPrompt(v.userPrompt);
          setHeadings(parseHeadings(v.hTagStructure));
          setPageSections(parsePageSections(v.pageSections));
          setPromptInstructions(v.promptInstructions ?? "");
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Load failed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [mode, applyTemplate]);

  function setHeading(i: number, v: string) {
    setHeadings((prev) => {
      const next = [...prev];
      next[i] = v;
      return next;
    });
  }

  function addHeading() {
    setHeadings((prev) => [...prev, ""]);
  }

  function removeHeading(i: number) {
    setHeadings((prev) => (prev.length <= 1 ? [""] : prev.filter((_, j) => j !== i)));
  }

  function moveHeading(i: number, dir: -1 | 1) {
    setHeadings((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  const hTagPayload = headings.map((h) => h.trim()).filter(Boolean);
  const hTagJson = hTagPayload.length ? hTagPayload : null;
  const pageSectionsPayload = pageSections.map((s) => s.trim()).filter(Boolean);
  const pageSectionsJson = pageSectionsPayload.length ? pageSectionsPayload : null;

  useEffect(() => {
    if (!showPageSectionsEditor) return;
    if (pageSectionsPayload.length > 0) return;
    if (!pageType) return;
    const defaults = DEFAULT_PAGE_SECTIONS[pageType];
    if (defaults?.length) setPageSections(defaults);
  }, [showPageSectionsEditor, pageType, pageSectionsPayload.length]);

  async function handleSave() {
    setError(null);
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (isAdmin && (!systemPrompt.trim() || !userPrompt.trim())) {
      setError("System and user prompts are required.");
      return;
    }
    setSaving(true);
    try {
      if (mode.kind === "createGlobal") {
        const res = await fetch("/api/templates", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            contentType,
            blogSubtype: showBlogSubtype ? (blogSubtype === "" ? null : blogSubtype) : null,
            pageType: showPageType ? (pageType === "" ? null : pageType) : null,
            ...(isAdmin
              ? { systemPrompt: systemPrompt.trim(), userPrompt: userPrompt.trim() }
              : {}),
            hTagStructure: showHTagEditor ? hTagJson : null,
            pageSections: showPageSectionsEditor ? pageSectionsJson : null,
            promptInstructions: promptInstructions.trim() || null,
          }),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? "Save failed");
        }
      } else if (mode.kind === "editGlobal") {
        const res = await fetch(`/api/templates/${mode.templateId}`, {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            ...(isAdmin
              ? { systemPrompt: systemPrompt.trim(), userPrompt: userPrompt.trim() }
              : {}),
            hTagStructure: showHTagEditor ? hTagJson : null,
            pageSections: showPageSectionsEditor ? pageSectionsJson : null,
            promptInstructions: promptInstructions.trim() || null,
          }),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? "Save failed");
        }
      } else if (mode.kind === "createClientVariant") {
        const res = await fetch(`/api/clients/${mode.clientId}/templates`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            templateId: mode.parentTemplateId,
            name: name.trim(),
            ...(isAdmin
              ? { systemPrompt: systemPrompt.trim(), userPrompt: userPrompt.trim() }
              : {}),
            hTagStructure: showHTagEditor ? hTagJson : null,
            pageSections: showPageSectionsEditor ? pageSectionsJson : null,
            promptInstructions: promptInstructions.trim() || null,
          }),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? "Save failed");
        }
      } else {
        const res = await fetch(`/api/clients/${mode.clientId}/templates/${mode.clientTemplateId}`, {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            ...(isAdmin
              ? { systemPrompt: systemPrompt.trim(), userPrompt: userPrompt.trim() }
              : {}),
            hTagStructure: showHTagEditor ? hTagJson : null,
            pageSections: showPageSectionsEditor ? pageSectionsJson : null,
            promptInstructions: promptInstructions.trim() || null,
          }),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? "Save failed");
        }
      }
      const afterSave =
        mode.kind === "createClientVariant" || mode.kind === "editClientVariant"
          ? "/templates?tab=client"
          : "/templates";
      router.push(afterSave);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] p-8 shadow-sm">
        <Text className="text-[var(--seo-mute)]">Loading editor…</Text>
      </Card>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          {mode.kind === "createGlobal" && "New global template"}
          {mode.kind === "editGlobal" && "Edit global template"}
          {mode.kind === "createClientVariant" && "New client template variant"}
          {mode.kind === "editClientVariant" && "Edit client template variant"}
        </h1>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onPress={onCancel}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
            onPress={() => void handleSave()}
            isPending={saving}
          >
            Save
          </Button>
        </div>
      </div>

      {error ? (
        <Text className="text-sm text-red-600" role="alert">
          {error}
        </Text>
      ) : null}

      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <Card.Content className="flex flex-col gap-5 pt-6">
          <TextField.Root isRequired className="flex flex-col gap-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name" />
          </TextField.Root>

          {showDescription ? (
            <div className="flex flex-col gap-1.5">
              <Label>Description</Label>
              <TextArea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional summary for the template list"
                className="min-h-[72px]"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label>Content type</Label>
            <select
              disabled={typeLocked}
              className="rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-3 py-2 text-sm text-[var(--seo-ink)] outline-none disabled:opacity-60"
              value={contentType}
              onChange={(e) => setContentType(e.target.value as ContentType)}
            >
              {CONTENT_ORDER.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          {showBlogSubtype ? (
            <div className="flex flex-col gap-1.5">
              <Label>Blog subtype</Label>
              <select
                disabled={typeLocked}
                className="rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-3 py-2 text-sm text-[var(--seo-ink)] outline-none disabled:opacity-60"
                value={blogSubtype}
                onChange={(e) => setBlogSubtype((e.target.value || "") as BlogSubtype | "")}
              >
                <option value="">Generic (all subtypes)</option>
                {BLOG_SUBTYPES.map((b) => (
                  <option key={b} value={b}>
                    {b.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {showPageType ? (
            <div className="flex flex-col gap-1.5">
              <Label>Page type</Label>
              <select
                disabled={typeLocked}
                className="rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-3 py-2 text-sm text-[var(--seo-ink)] outline-none disabled:opacity-60"
                value={pageType}
                onChange={(e) => setPageType((e.target.value || "") as PageType | "")}
              >
                <option value="">All / not specified</option>
                {PAGE_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {p.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {showHTagEditor ? (
            <div className="flex flex-col gap-2">
              <Label>H-tag structure (optional)</Label>
              <Text className="text-xs text-[var(--seo-mute)]">One heading string per row. Reorder with arrows.</Text>
              <div className="flex flex-col gap-2">
                {headings.map((h, i) => (
                  <div key={i} className="flex min-w-0 gap-2">
                    <Input
                      value={h}
                      onChange={(e) => setHeading(i, e.target.value)}
                      placeholder={`H2: ...`}
                      className="min-w-0 flex-1 font-mono text-sm"
                    />
                    <div className="flex shrink-0 gap-1">
                      <Button type="button" size="sm" variant="secondary" onPress={() => moveHeading(i, -1)}>
                        ↑
                      </Button>
                      <Button type="button" size="sm" variant="secondary" onPress={() => moveHeading(i, 1)}>
                        ↓
                      </Button>
                      <Button type="button" size="sm" variant="secondary" onPress={() => removeHeading(i)}>
                        ✕
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <Button type="button" variant="secondary" size="sm" className="w-fit" onPress={addHeading}>
                Add heading
              </Button>
            </div>
          ) : null}

          {showPageSectionsEditor ? (
            <div className="flex flex-col gap-2">
              <Label>Page sections (optional)</Label>
              <Text className="text-xs text-[var(--seo-mute)]">
                Select and order sections used by this webpage template.
              </Text>
              <PageSectionsEditor value={pageSections} onChange={setPageSections} />
            </div>
          ) : null}

          {isAdmin ? (
            <>
              <div className="flex flex-col gap-1.5">
                <Label>System prompt</Label>
                <TextArea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="min-h-[14rem] font-mono text-sm leading-relaxed"
                  placeholder="System instructions with {placeholders}"
                />
                <Text className="text-xs text-[var(--seo-mute)]">
                  Brand voice and client context variables (see reference below).
                </Text>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>User prompt</Label>
                <TextArea
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  className="min-h-[14rem] font-mono text-sm leading-relaxed"
                  placeholder="Task-specific prompt with {placeholders}"
                />
                <Text className="text-xs text-[var(--seo-mute)]">SEO, structure, and form-field variables.</Text>
              </div>

              <VariableReference />
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--seo-border)] bg-slate-50/50 p-4">
              <Text className="text-sm text-[var(--seo-mute)]">
                Prompt configuration is managed by the admin. You can customize the content guidelines and structure
                above.
              </Text>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label>Content guidelines</Label>
            <TextArea
              value={promptInstructions}
              onChange={(e) => setPromptInstructions(e.target.value)}
              className="min-h-[88px]"
              placeholder="Additional content guidelines that will be applied when generating content with this template."
            />
            <Text className="text-xs text-[var(--seo-mute)]">
              Applied as extra instructions during generation (writer-friendly).
            </Text>
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}

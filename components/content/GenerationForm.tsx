"use client";

import type { BlogSubtype, ContentType, PageType, Platform, Role } from "@prisma/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Label, Text, TextArea } from "@heroui/react";
import { toast } from "@heroui/react";
import { DynamicFormFields } from "@/components/content/DynamicFormFields";
import { ContentTypeCards } from "@/components/content/ContentTypeCards";
import { PromptPreview } from "@/components/content/PromptPreview";
import { ContentOutline } from "@/components/content/ContentOutline";
import { AdminPromptPreview } from "@/components/content/AdminPromptPreview";
import { PromptControls } from "@/components/content/PromptControls";
import { BusinessContextIndicator } from "@/components/business-context/BusinessContextIndicator";
import { AnnotatedHTagEditor } from "@/components/content/AnnotatedHTagEditor";
import { AnnotatedSectionEditor } from "@/components/content/AnnotatedSectionEditor";
import { AdditionalInstructions } from "@/components/content/AdditionalInstructions";
import { useClientContext } from "@/components/providers/ClientProvider";
import type {
  AnnotatedHeading,
  AnnotatedSection,
  BusinessContext,
  FormFieldDefinition,
  PromptOutline,
  QAResult,
} from "@/types";
import {
  buildDefaultBlogPlanningUserPrompt,
  DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
} from "@/lib/blogPlanningPrompt";
import { getStructureForType } from "@/lib/blogStructure";
import { getMaxTokensDefault } from "@/lib/modelRouter";
import { DEFAULT_PAGE_SECTIONS } from "@/lib/pageSections";

const RATES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-sonnet-4-6": { input: 3.0, output: 15.0 },
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
};

function estimateInputTokens(text: string): number {
  // Rough heuristic: ~4 characters per token in English.
  return Math.max(0, Math.ceil((text ?? "").length / 4));
}

const BLOG_SUBS: { value: BlogSubtype | ""; label: string }[] = [
  { value: "", label: "Generic (all subtypes)" },
  { value: "COMPARISON", label: "Comparison" },
  { value: "HOWTO", label: "How-To" },
  { value: "LISTICLE", label: "Listicle" },
  { value: "CASESTUDY", label: "Case Study" },
  { value: "ULTIMATE_GUIDE", label: "Ultimate Guide" },
  { value: "FAQ_POST", label: "FAQ Post" },
  { value: "ROUNDUP", label: "Roundup" },
  { value: "THOUGHT_LEADERSHIP", label: "Thought Leadership" },
];

const PAGE_TYPES: { value: PageType; label: string }[] = [
  { value: "HOMEPAGE", label: "Homepage" },
  { value: "SERVICE", label: "Service" },
  { value: "LANDING", label: "Landing" },
  { value: "ABOUT", label: "About" },
  { value: "CONTACT", label: "Contact" },
  { value: "PRICING", label: "Pricing" },
];

const WEBPAGE_GUIDANCE: Record<PageType, string> = {
  SERVICE:
    "For the best results, provide detailed information about the specific service in the Page-Specific Brief below — what it includes, pricing, process, and real client results.",
  HOMEPAGE:
    "Include your company's key selling points, core services overview, and the primary action you want visitors to take.",
  LANDING:
    "Describe the specific offer, its benefits, social proof, and what the user gets when they convert.",
  ABOUT:
    "Share the founder's story, company history, team highlights, and what makes the company unique.",
  CONTACT:
    "List office locations, hours, preferred contact methods, and what happens after someone reaches out.",
  PRICING:
    "Provide exact tier names, prices, features per tier, and any guarantees or trial offers.",
};

type TemplateRow = {
  id: string;
  name: string;
  isDefault?: boolean;
  contentType: ContentType;
  hTagStructure?: unknown;
  pageType?: PageType | null;
  pageSections?: unknown;
};
type ClientTplRow = {
  id: string;
  name: string;
  templateId: string;
  hTagStructure?: unknown;
  pageSections?: unknown;
  parentTemplate?: { pageType?: PageType | null } | null;
};

function parsePageSections(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(String).map((x) => x.trim()).filter(Boolean);
}

function parseHtagLines(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(String).map((x) => x.trim()).filter(Boolean);
}

function htagLinesToAnnotated(lines: string[]): AnnotatedHeading[] {
  const out: AnnotatedHeading[] = [];
  for (const line of lines) {
    const m = line.match(/^(H[1-6])\s*:\s*(.+)$/i) ?? line.match(/^(H[1-6])\s+(.+)$/i);
    if (m) {
      out.push({ tag: m[1].toUpperCase() as AnnotatedHeading["tag"], text: m[2].trim(), note: null });
    } else {
      out.push({ tag: "H2", text: line.trim(), note: null });
    }
  }
  return out;
}

function annotatedToHtagLines(rows: AnnotatedHeading[]): string[] {
  return rows.map((r) => `${r.tag}: ${r.text}`.trim());
}

function buildTemplateQuery(ct: ContentType, blog: BlogSubtype | null, page: PageType | null): string {
  const p = new URLSearchParams();
  p.set("contentType", ct);
  if (ct === "BLOG") p.set("blogSubtype", blog ? blog : "GENERIC");
  if (ct === "WEBPAGE" && page) p.set("pageType", page);
  return p.toString();
}

type TokenUsageShape = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  model: string;
};

type CombinedTokenUsage = {
  generation: TokenUsageShape;
  qa: TokenUsageShape;
  total: { totalTokens: number; totalCost: number };
};

type GenerateDonePayload = {
  contentPiece: { id: string };
  tokenUsage: CombinedTokenUsage;
  qa?: QAResult;
};

type BatchGenerateDonePayload = {
  contentPieces: Array<{
    contentPiece: { id: string; title: string };
    tokenUsage: CombinedTokenUsage;
    qaPassed: boolean;
  }>;
  totalTokenUsage: { totalTokens: number; totalCost: number };
};

function summarizeQAFailures(qa: QAResult): string[] {
  const lines: string[] = [];
  if (qa.banned_words_found.length) lines.push(`Banned wording (${qa.banned_words_found.length})`);
  if (!qa.opening_check) lines.push("Opening / hook");
  if (!qa.structure_check) lines.push("Structure (H1, H2s, CTA)");
  if (!qa.keyword_in_h1) lines.push("Keyword not in H1");
  if (!qa.word_count_check) lines.push("Word count vs target");
  return lines;
}

/** NDJSON stream from POST generate/regenerate when streamProgress + long-form blog. */
async function readGenerateNdjsonStream(
  res: Response,
  onPhaseLabel: (label: string) => void,
): Promise<GenerateDonePayload> {
  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error("No response body");
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let result: GenerateDonePayload | null = null;

  const handleLine = (trimmed: string) => {
    if (!trimmed) return;
    type Ev = {
      phase: string;
      label?: string;
      message?: string;
      contentPiece?: { id: string };
      tokenUsage?: CombinedTokenUsage | TokenUsageShape;
      qa?: QAResult;
    };
    let ev: Ev;
    try {
      ev = JSON.parse(trimmed) as Ev;
    } catch {
      throw new Error("Invalid server stream");
    }
    if (ev.phase === "error") {
      throw new Error(ev.message ?? "Generation failed");
    }
    if (ev.phase === "done" && ev.contentPiece?.id && ev.tokenUsage) {
      const tu = ev.tokenUsage;
      const combined: CombinedTokenUsage =
        "generation" in tu && "qa" in tu && "total" in tu
          ? tu
          : {
              generation: tu as TokenUsageShape,
              qa: {
                inputTokens: 0,
                outputTokens: 0,
                totalTokens: 0,
                costEstimate: 0,
                model: "claude-haiku-4-5-20251001",
              },
              total: {
                totalTokens: (tu as TokenUsageShape).totalTokens,
                totalCost: (tu as TokenUsageShape).costEstimate,
              },
            };
      result = { contentPiece: ev.contentPiece, tokenUsage: combined, qa: ev.qa };
      return;
    }
    if (typeof ev.label === "string") {
      onPhaseLabel(ev.label);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const line of parts) {
      handleLine(line.trim());
    }
  }
  handleLine(buffer.trim());

  if (!result) {
    throw new Error("Generation finished without a result");
  }
  return result;
}

function isCombinedTokenUsage(u: unknown): u is CombinedTokenUsage {
  return Boolean(u && typeof u === "object" && "generation" in u && "qa" in u && "total" in u);
}

function nonEmptyList(value: string[] | undefined): string[] {
  return (Array.isArray(value) ? value : []).map((x) => String(x).trim()).filter(Boolean);
}

function hasBusinessContextData(ctx: BusinessContext | null): boolean {
  if (!ctx) return false;
  return Boolean(
    (ctx.companyOverview ?? "").trim() ||
      (ctx.pricingInfo ?? "").trim() ||
      (ctx.processOverview ?? "").trim() ||
      (ctx.additionalContext ?? "").trim() ||
      (Array.isArray(ctx.services) && ctx.services.length) ||
      nonEmptyList(ctx.uniqueSellingPoints).length ||
      nonEmptyList(ctx.companyStats).length ||
      nonEmptyList(ctx.clientTestimonials).length ||
      nonEmptyList(ctx.teamHighlights).length ||
      nonEmptyList(ctx.targetMarkets).length,
  );
}

function prefillPageBrief(pageType: PageType | null, ctx: BusinessContext | null): string {
  if (!pageType || !ctx) return "";
  const services = (ctx.services ?? [])
    .map((s) => {
      if (!s || typeof s !== "object") return "";
      const name = (s.name ?? "").trim();
      const desc = (s.description ?? "").trim();
      const price = (s.priceRange ?? "").trim();
      const benefits = nonEmptyList(s.keyBenefits);
      const audience = (s.targetAudience ?? "").trim();
      const lines = [
        name ? `Service: ${name}` : "",
        desc ? `Includes: ${desc}` : "",
        benefits.length ? `Benefits: ${benefits.join(", ")}` : "",
        price ? `Price: ${price}` : "",
        audience ? `For: ${audience}` : "",
      ].filter(Boolean);
      return lines.join("\n");
    })
    .filter(Boolean)
    .join("\n\n");

  switch (pageType) {
    case "SERVICE":
      return services || "";
    case "ABOUT":
      return [ctx.companyOverview, nonEmptyList(ctx.teamHighlights).join(", ")].filter(Boolean).join("\n\n");
    case "PRICING":
      return ctx.pricingInfo?.trim() ?? "";
    case "HOMEPAGE":
      return [
        ctx.companyOverview,
        nonEmptyList(ctx.uniqueSellingPoints).length
          ? `Unique selling points:\n- ${nonEmptyList(ctx.uniqueSellingPoints).join("\n- ")}`
          : "",
        nonEmptyList(ctx.companyStats).length
          ? `Company stats:\n- ${nonEmptyList(ctx.companyStats).join("\n- ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    case "LANDING":
      return [
        nonEmptyList(ctx.uniqueSellingPoints).length
          ? `Unique selling points:\n- ${nonEmptyList(ctx.uniqueSellingPoints).join("\n- ")}`
          : "",
        nonEmptyList(ctx.clientTestimonials).length
          ? `Testimonials:\n- ${nonEmptyList(ctx.clientTestimonials).join("\n- ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    case "CONTACT":
      return ctx.processOverview?.trim() ?? "";
    default:
      return "";
  }
}

function HaikuPlanningEditors({
  systemPrompt,
  userPrompt,
  onSystemChange,
  onUserChange,
  disabled,
}: {
  systemPrompt: string;
  userPrompt: string;
  onSystemChange: (v: string) => void;
  onUserChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-[var(--seo-border)] pt-6">
      <div>
        <Text className="text-sm font-semibold text-[var(--seo-ink)]">Haiku planning (step 1 of 2)</Text>
        <Text className="mt-1 text-xs text-[var(--seo-mute)]">
          Claude Haiku runs these prompts first; the plan is merged into your main user prompt for the Sonnet draft.
        </Text>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Planning — system prompt</Label>
        <TextArea
          value={systemPrompt}
          onChange={(e) => onSystemChange(e.target.value)}
          disabled={disabled}
          className="min-h-[6rem] font-mono text-sm leading-relaxed"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Planning — user prompt</Label>
        <TextArea
          value={userPrompt}
          onChange={(e) => onUserChange(e.target.value)}
          disabled={disabled}
          className="min-h-[10rem] font-mono text-sm leading-relaxed"
        />
      </div>
    </div>
  );
}

export function GenerationForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const regenId = sp.get("regenerate");
  const queryPrimaryKeyword = sp.get("primaryKeyword");
  const queryKeywordId = sp.get("keywordId");
  const queryScheduledDate = sp.get("scheduledDate");
  const queryPlatform = sp.get("platform");
  const { activeClientId } = useClientContext();

  const [step, setStep] = useState(1);
  const [contentType, setContentType] = useState<ContentType | null>(null);
  const [blogSubtype, setBlogSubtype] = useState<BlogSubtype | null>(null);
  const [pageType, setPageType] = useState<PageType | null>(null);
  const [title, setTitle] = useState("");
  const [fieldDefs, setFieldDefs] = useState<FormFieldDefinition[]>([]);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [templateKey, setTemplateKey] = useState("default");
  const [globals, setGlobals] = useState<TemplateRow[]>([]);
  const [clientTpls, setClientTpls] = useState<ClientTplRow[]>([]);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [model, setModel] = useState("");
  const [maxTokens, setMaxTokens] = useState(4096);
  const [loadingFields, setLoadingFields] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genPhase, setGenPhase] = useState("");
  const [blogPlanningSystemPrompt, setBlogPlanningSystemPrompt] = useState("");
  const [blogPlanningUserPrompt, setBlogPlanningUserPrompt] = useState("");
  const [userRole, setUserRole] = useState<Role | null>(null);
  const [promptOutline, setPromptOutline] = useState<PromptOutline | null>(null);
  const [postGen, setPostGen] = useState<GenerateDonePayload | null>(null);
  const [lastOutputLimit, setLastOutputLimit] = useState<number | null>(null);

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
  const [postBatchGen, setPostBatchGen] = useState<BatchGenerateDonePayload | null>(null);
  const [templateDefaultPageSections, setTemplateDefaultPageSections] = useState<string[]>([]);
  const [effectivePageSections, setEffectivePageSections] = useState<string[]>([]);
  const [annotatedHeadings, setAnnotatedHeadings] = useState<AnnotatedHeading[]>([]);
  const [annotatedSections, setAnnotatedSections] = useState<AnnotatedSection[]>([]);
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [regenPieceId, setRegenPieceId] = useState<string | null>(null);
  const [linkedKeywordId, setLinkedKeywordId] = useState<string | null>(null);
  const [batchEnabled, setBatchEnabled] = useState(false);
  const [batchCount, setBatchCount] = useState(3);
  const isMissingRequiredField = (value: unknown): boolean => {
    if (value === undefined || value === null) return true;
    if (typeof value === "string") return value.trim() === "";
    if (Array.isArray(value)) return value.length === 0;
    return false;
  };

  const [scheduledInfo, setScheduledInfo] = useState<{ date: string; platform: Platform } | null>(null);
  const [businessContext, setBusinessContext] = useState<BusinessContext | null>(null);
  const [businessContextLoading, setBusinessContextLoading] = useState(false);
  const prevStepRef = useRef(1);
  /** Locks the workspace for this wizard; switching clients mid-flow redirects to /content. */
  const generationWorkspaceRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeClientId) {
      if (generationWorkspaceRef.current !== null) {
        generationWorkspaceRef.current = null;
        toast.warning("No workspace selected. Returning to content list.");
        router.replace("/content");
      }
      return;
    }
    if (generationWorkspaceRef.current === null) {
      generationWorkspaceRef.current = activeClientId;
      return;
    }
    if (generationWorkspaceRef.current !== activeClientId) {
      generationWorkspaceRef.current = null;
      toast.warning("Workspace changed. Start content generation again for the new client.");
      router.replace("/content");
    }
  }, [activeClientId, router]);

  useEffect(() => {
    if (!activeClientId) return;
    let cancelled = false;
    (async () => {
      setBusinessContextLoading(true);
      try {
        const res = await fetch(`/api/clients/${activeClientId}`, { credentials: "include" });
        if (!res.ok) return;
        const data = (await res.json()) as { businessContext?: BusinessContext | null };
        if (!cancelled) setBusinessContext(data.businessContext ?? null);
      } finally {
        if (!cancelled) setBusinessContextLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeClientId]);

  const mergeFormValues = useCallback(() => {
    const fv = { ...formValues };
    if (contentType === "BLOG") {
      fv.annotated_headings = annotatedHeadings;
      fv.additional_instructions = additionalInstructions;
    }
    if (contentType === "WEBPAGE") {
      fv.annotated_sections = annotatedSections;
      fv.additional_instructions = additionalInstructions;
    }
    return fv;
  }, [additionalInstructions, annotatedHeadings, annotatedSections, contentType, formValues]);

  const wordCountTarget = useMemo(() => {
    const v = formValues.word_count_target;
    if (typeof v === "number") return v;
    if (typeof v === "string" && v.trim()) return Number(v);
    return undefined;
  }, [formValues]);

  const isLongFormBlog = contentType === "BLOG" && (wordCountTarget ?? 0) >= 2000;
  const isSocialType =
    contentType === "LINKEDIN" ||
    contentType === "INSTAGRAM" ||
    contentType === "FACEBOOK" ||
    contentType === "TWITTER" ||
    contentType === "REDDIT";
  const hasBusinessContext = useMemo(
    () => hasBusinessContextData(businessContext),
    [businessContext],
  );
  const pageBriefField = useMemo(
    () =>
      contentType === "WEBPAGE"
        ? fieldDefs.find((f) => f.key === "page_brief")
        : undefined,
    [contentType, fieldDefs],
  );
  const nonPageBriefFields = useMemo(
    () =>
      contentType === "WEBPAGE"
        ? fieldDefs.filter((f) => f.key !== "page_brief" && f.key !== "page_sections")
        : fieldDefs,
    [contentType, fieldDefs],
  );
  const recommendedGlobalTemplate = useMemo(() => {
    if (contentType !== "WEBPAGE" || !pageType) return null;
    return (
      globals.find((t) => t.contentType === "WEBPAGE" && t.isDefault && t.pageType === pageType) ?? null
    );
  }, [contentType, pageType, globals]);
  const webpageGlobalTemplates = useMemo(() => {
    if (contentType !== "WEBPAGE" || !pageType) return globals;
    return globals.filter((t) => t.pageType === pageType || t.pageType == null);
  }, [contentType, pageType, globals]);
  const webpageClientTemplates = useMemo(() => {
    if (contentType !== "WEBPAGE" || !pageType) return clientTpls;
    return clientTpls.filter((t) => {
      const p = t.parentTemplate?.pageType ?? null;
      return p === pageType || p == null;
    });
  }, [contentType, pageType, clientTpls]);
  const selectedTemplateSections = useMemo(() => {
    if (contentType !== "WEBPAGE") return [];
    if (templateKey.startsWith("g:")) {
      const t = globals.find((g) => g.id === templateKey.slice(2));
      return parsePageSections(t?.pageSections);
    }
    if (templateKey.startsWith("c:")) {
      const t = clientTpls.find((c) => c.id === templateKey.slice(2));
      const own = parsePageSections(t?.pageSections);
      if (own.length > 0) return own;
      const parent = globals.find((g) => g.id === t?.templateId);
      return parsePageSections(parent?.pageSections);
    }
    if (pageType) {
      return [...(DEFAULT_PAGE_SECTIONS[pageType] ?? [])];
    }
    return [];
  }, [contentType, templateKey, globals, clientTpls, pageType]);

  const selectedTemplateHTags = useMemo(() => {
    if (contentType !== "BLOG") return [];
    if (templateKey.startsWith("g:")) {
      const t = globals.find((g) => g.id === templateKey.slice(2));
      return parseHtagLines(t?.hTagStructure);
    }
    if (templateKey.startsWith("c:")) {
      const t = clientTpls.find((c) => c.id === templateKey.slice(2));
      const own = parseHtagLines(t?.hTagStructure);
      if (own.length > 0) return own;
      const parent = globals.find((g) => g.id === t?.templateId);
      return parseHtagLines(parent?.hTagStructure);
    }
    return [];
  }, [contentType, templateKey, globals, clientTpls]);

  useEffect(() => {
    if (!isLongFormBlog) {
      setBlogPlanningSystemPrompt("");
      setBlogPlanningUserPrompt("");
    }
  }, [isLongFormBlog]);

  useEffect(() => {
    if (contentType !== "WEBPAGE") return;
    setTemplateDefaultPageSections(selectedTemplateSections);
    setEffectivePageSections(selectedTemplateSections);
  }, [contentType, selectedTemplateSections, templateKey]);

  useEffect(() => {
    if (contentType !== "WEBPAGE") return;
    const fromForm = (formValues.annotated_sections as unknown) ?? null;
    const prevByKey = new Map<string, AnnotatedSection>();
    if (Array.isArray(fromForm)) {
      for (const r of fromForm) {
        if (r && typeof r === "object" && "key" in r) {
          const key = String((r as { key: unknown }).key);
          const note =
            "note" in (r as Record<string, unknown>)
              ? String((r as { note?: unknown }).note ?? "").trim()
              : "";
          const description =
            "description" in (r as Record<string, unknown>)
              ? String((r as { description?: unknown }).description ?? "")
              : "";
          prevByKey.set(key, { key, description, note: note ? note : null });
        }
      }
    }
    const next: AnnotatedSection[] = effectivePageSections.map((key) => {
      const prev = prevByKey.get(key);
      return {
        key,
        description: prev?.description || key,
        note: prev?.note ?? null,
      };
    });
    setAnnotatedSections(next);
    setFormValues((p) => ({ ...p, annotated_sections: next }));
    const ai = typeof formValues.additional_instructions === "string" ? formValues.additional_instructions : "";
    if (ai && ai !== additionalInstructions) setAdditionalInstructions(ai);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentType, effectivePageSections]);

  useEffect(() => {
    if (contentType !== "BLOG") return;
    const fromForm = formValues.annotated_headings as unknown;
    if (Array.isArray(fromForm) && fromForm.length > 0) {
      const rows: AnnotatedHeading[] = [];
      for (const r of fromForm) {
        if (r && typeof r === "object" && "tag" in r && "text" in r) {
          const tag = String((r as { tag: unknown }).tag).toUpperCase() as AnnotatedHeading["tag"];
          const text = String((r as { text: unknown }).text ?? "").trim();
          const noteRaw =
            "note" in (r as Record<string, unknown>)
              ? String((r as { note?: unknown }).note ?? "")
              : "";
          if (!text) continue;
          rows.push({ tag, text, note: noteRaw.trim() ? noteRaw.trim() : null });
        }
      }
      if (rows.length) {
        setAnnotatedHeadings(rows);
      }
    } else {
      const pk = (typeof formValues.primary_keyword === "string" && formValues.primary_keyword) || "";
      const paaRaw = formValues.paa_questions;
      const paa = Array.isArray(paaRaw) ? paaRaw.map(String).filter(Boolean) : [];
      const listCountRaw = formValues.list_count;
      const listCount =
        typeof listCountRaw === "number"
          ? listCountRaw
          : typeof listCountRaw === "string"
            ? Number(listCountRaw)
            : undefined;
      const baseLines =
        selectedTemplateHTags.length > 0
          ? selectedTemplateHTags
          : getStructureForType(blogSubtype ?? null, {
              primaryKeyword: pk || undefined,
              paaQuestions: paa,
              hTagOutline: null,
              listCount: Number.isFinite(listCount as number) ? (listCount as number) : undefined,
            });
      const next = htagLinesToAnnotated(baseLines);
      setAnnotatedHeadings(next);
      setFormValues((p) => ({ ...p, annotated_headings: next }));
    }
    const ai = typeof formValues.additional_instructions === "string" ? formValues.additional_instructions : "";
    if (ai && ai !== additionalInstructions) setAdditionalInstructions(ai);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentType, templateKey, blogSubtype, selectedTemplateHTags]);

  useEffect(() => {
    if (step !== 3 || !contentType || !activeClientId) return;
    let cancelled = false;
    (async () => {
      setLoadingFields(true);
      try {
        const q = new URLSearchParams();
        if (contentType === "BLOG" && blogSubtype) q.set("blogSubtype", blogSubtype);
        if (contentType === "WEBPAGE" && pageType) q.set("pageType", pageType);
        const qs = q.toString();
        const res = await fetch(
          `/api/clients/${activeClientId}/form-fields/${contentType}${qs ? `?${qs}` : ""}`,
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to load fields");
        const data = (await res.json()) as { fields: FormFieldDefinition[] };
        if (cancelled) return;
        setFieldDefs(data.fields);
        setFormValues((prev) => {
          const next = { ...prev };
          for (const f of data.fields) {
            if (next[f.key] === undefined && f.defaultValue !== undefined) {
              next[f.key] = f.defaultValue;
            }
          }
          return next;
        });
      } catch {
        if (!cancelled) toast.danger("Could not load form fields.");
      } finally {
        if (!cancelled) setLoadingFields(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [step, activeClientId, contentType, blogSubtype, pageType]);

  const loadTemplates = useCallback(async () => {
    if (!activeClientId || !contentType) return;
    const tq = buildTemplateQuery(contentType, blogSubtype, pageType);
    const [gr, cr] = await Promise.all([
      fetch(`/api/templates?${tq}`, { credentials: "include" }),
      fetch(`/api/clients/${activeClientId}/templates?${tq}`, { credentials: "include" }),
    ]);
    if (gr.ok) setGlobals((await gr.json()) as TemplateRow[]);
    if (cr.ok) setClientTpls((await cr.json()) as ClientTplRow[]);
  }, [activeClientId, contentType, blogSubtype, pageType]);

  useEffect(() => {
    if (step !== 4 || !contentType) return;
    void loadTemplates();
  }, [step, contentType, loadTemplates]);

  useEffect(() => {
    if (contentType) setMaxTokens(getMaxTokensDefault(contentType));
  }, [contentType]);

  useEffect(() => {
    if (!regenId || !activeClientId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/clients/${activeClientId}/content/${regenId}`, {
          credentials: "include",
        });
        if (!res.ok) return;
        const piece = await res.json();
        if (cancelled) return;
        setRegenPieceId(piece.id);
        setTitle(piece.title);
        setContentType(piece.type);
        setBlogSubtype(piece.blogSubtype ?? null);
        setPageType(piece.pageType ?? null);
        const rawFv = piece.formFieldValues;
        if (rawFv && typeof rawFv === "object") {
          setFormValues(rawFv as Record<string, unknown>);
        }
        if (Array.isArray(piece.pageSections)) {
          setEffectivePageSections((piece.pageSections as unknown[]).map(String).filter(Boolean));
        }
        if (piece.templateId) setTemplateKey(`g:${piece.templateId}`);
        else if (piece.clientTemplateId) setTemplateKey(`c:${piece.clientTemplateId}`);
        else setTemplateKey("default");
        setStep(5);
        setPreviewLoading(true);
        const brief = {
          contentType: piece.type,
          blogSubtype: piece.blogSubtype ?? null,
          pageType: piece.pageType ?? null,
          pageSections: Array.isArray(piece.pageSections) ? (piece.pageSections as string[]) : null,
          templateId: piece.templateId ?? null,
          clientTemplateId: piece.clientTemplateId ?? null,
          formFieldValues: (rawFv as Record<string, unknown>) ?? {},
          wordCountTarget: piece.wordCountTarget ?? undefined,
        };
        const ar = await fetch(`/api/clients/${activeClientId}/content/assemble-prompt`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brief),
        });
        if (ar.ok) {
          const a = (await ar.json()) as {
            systemPrompt: string;
            userPrompt: string;
            model: string;
            maxTokensDefault?: number;
            blogPlanningSystemPrompt?: string;
            blogPlanningUserPrompt?: string;
            outline?: PromptOutline;
          };
          setSystemPrompt(a.systemPrompt);
          setUserPrompt(a.userPrompt);
          setModel(a.model);
          setMaxTokens(a.maxTokensDefault ?? getMaxTokensDefault(piece.type));
          setPromptOutline(a.outline ?? null);
          const fv = (rawFv as Record<string, unknown>) ?? {};
          const wctRaw = piece.wordCountTarget ?? fv.word_count_target;
          const wct =
            typeof wctRaw === "number"
              ? wctRaw
              : typeof wctRaw === "string" && wctRaw.trim()
                ? Number(wctRaw)
                : 0;
          if (piece.type === "BLOG" && wct >= 2000) {
            setBlogPlanningSystemPrompt(
              a.blogPlanningSystemPrompt ?? DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
            );
            setBlogPlanningUserPrompt(
              a.blogPlanningUserPrompt ??
                buildDefaultBlogPlanningUserPrompt({
                  blogSubtype: piece.blogSubtype ?? null,
                  formFieldValues: fv,
                  wordCountTarget: Number.isFinite(wct) ? wct : undefined,
                }),
            );
          }
        }
      } catch {
        toast.danger("Could not load content for regeneration.");
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [regenId, activeClientId]);

  useEffect(() => {
    if (!queryPrimaryKeyword || regenId) return;
    setFormValues((prev) => {
      if (prev.primary_keyword === queryPrimaryKeyword) return prev;
      return { ...prev, primary_keyword: queryPrimaryKeyword };
    });
  }, [queryPrimaryKeyword, regenId]);

  useEffect(() => {
    if (!queryKeywordId) return;
    setLinkedKeywordId(queryKeywordId);
  }, [queryKeywordId]);

  useEffect(() => {
    if (!queryScheduledDate || !queryPlatform) return;
    const validPlatforms: Platform[] = ["WEBSITE", "LINKEDIN", "INSTAGRAM", "FACEBOOK", "TWITTER", "REDDIT"];
    if (!validPlatforms.includes(queryPlatform as Platform)) return;
    const dt = new Date(queryScheduledDate);
    if (Number.isNaN(dt.getTime())) return;
    const date = queryScheduledDate.slice(0, 10);
    setScheduledInfo({ date, platform: queryPlatform as Platform });
    setTitle((prev) => prev || `${queryPlatform} content - ${date}`);
  }, [queryPlatform, queryScheduledDate]);

  const runPreview = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!activeClientId || !contentType) return;
      setPreviewLoading(true);
      try {
        let templateId: string | null = null;
        let clientTemplateId: string | null = null;
        if (templateKey.startsWith("g:")) templateId = templateKey.slice(2);
        else if (templateKey.startsWith("c:")) clientTemplateId = templateKey.slice(2);

        const body = {
          contentType,
          blogSubtype: contentType === "BLOG" ? blogSubtype : null,
          pageType: contentType === "WEBPAGE" ? pageType : null,
          pageSections: contentType === "WEBPAGE" ? effectivePageSections : null,
          templateId,
          clientTemplateId,
          formFieldValues: mergeFormValues(),
          wordCountTarget: wordCountTarget,
        };
        const res = await fetch(`/api/clients/${activeClientId}/content/assemble-prompt`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error((j as { error?: string }).error ?? "Preview failed");
        }
        const a = (await res.json()) as {
          systemPrompt: string;
          userPrompt: string;
          model: string;
          maxTokensDefault?: number;
          blogPlanningSystemPrompt?: string;
          blogPlanningUserPrompt?: string;
          outline?: PromptOutline;
        };
        setSystemPrompt(a.systemPrompt);
        setUserPrompt(a.userPrompt);
        setModel(a.model);
        setMaxTokens((prev) => a.maxTokensDefault ?? prev);
        setPromptOutline(a.outline ?? null);
        const wc = wordCountTarget ?? 0;
        if (contentType === "BLOG" && wc >= 2000) {
          setBlogPlanningSystemPrompt(
            a.blogPlanningSystemPrompt ?? DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
          );
          setBlogPlanningUserPrompt(
            a.blogPlanningUserPrompt ??
              buildDefaultBlogPlanningUserPrompt({
                blogSubtype,
                formFieldValues: mergeFormValues(),
                wordCountTarget,
              }),
          );
        }
        if (!opts?.silent) {
          toast.success("Prompt refreshed.");
        }
      } catch (e) {
        toast.danger(e instanceof Error ? e.message : "Preview failed");
      } finally {
        setPreviewLoading(false);
      }
    },
    [
      activeClientId,
      contentType,
      blogSubtype,
      pageType,
      templateKey,
      mergeFormValues,
      effectivePageSections,
      wordCountTarget,
    ],
  );

  /** Assemble prompt as soon as the user reaches step 5 from template selection (not when returning from step 6). */
  useEffect(() => {
    const prev = prevStepRef.current;
    prevStepRef.current = step;
    if (step !== 5 || !activeClientId || !contentType) return;
    if (prev === 4) {
      void runPreview({ silent: true });
    }
  }, [step, activeClientId, contentType, runPreview]);

  const runGenerate = async () => {
    if (!activeClientId || !contentType || !title.trim()) {
      toast.danger("Title and client are required.");
      return;
    }
    const wc = wordCountTarget ?? 0;
    const twoStep = contentType === "BLOG" && wc >= 2000;
    if (
      userRole === "ADMIN" &&
      twoStep &&
      (!blogPlanningSystemPrompt.trim() || !blogPlanningUserPrompt.trim())
    ) {
      toast.danger("Fill in both Haiku planning prompts (system and user), or go back and refresh the prompt.");
      return;
    }
    setGenLoading(true);
    setPostGen(null);
    setPostBatchGen(null);
    setLastOutputLimit(maxTokens);
    setGenPhase(twoStep ? "Starting long-form blog (Haiku → Sonnet)…" : "Generating content…");
    try {
      let templateId: string | null = null;
      let clientTemplateId: string | null = null;
      if (templateKey.startsWith("g:")) templateId = templateKey.slice(2);
      else if (templateKey.startsWith("c:")) clientTemplateId = templateKey.slice(2);

      const writerFlow = userRole === "WRITER";
      const base = {
        title: title.trim(),
        contentType,
        blogSubtype: contentType === "BLOG" ? blogSubtype : null,
        pageType: contentType === "WEBPAGE" ? pageType : null,
        pageSections: contentType === "WEBPAGE" ? effectivePageSections : undefined,
        primaryKeyword: (formValues.primary_keyword as string) || undefined,
        lsiKeywords: Array.isArray(formValues.lsi_keywords)
          ? (formValues.lsi_keywords as string[])
          : undefined,
        paaQuestions: Array.isArray(formValues.paa_questions)
          ? (formValues.paa_questions as string[])
          : undefined,
        wordCountTarget: wordCountTarget,
        templateId,
        clientTemplateId,
        formFieldValues: mergeFormValues(),
        maxTokens,
        ...(writerFlow
          ? {}
          : {
              systemPrompt,
              userPrompt,
              model,
            }),
        ...(twoStep && !writerFlow
          ? {
              streamProgress: true as const,
              blogPlanningSystemPrompt: blogPlanningSystemPrompt.trim(),
              blogPlanningUserPrompt: blogPlanningUserPrompt.trim(),
            }
          : {}),
        ...(twoStep && writerFlow
          ? {
              streamProgress: true as const,
            }
          : {}),
      };

      const url =
        batchEnabled && isSocialType && !regenPieceId
          ? `/api/clients/${activeClientId}/content/generate-batch`
          : regenPieceId
            ? `/api/clients/${activeClientId}/content/${regenPieceId}/regenerate`
            : `/api/clients/${activeClientId}/content/generate`;
      const reqBody =
        batchEnabled && isSocialType && !regenPieceId
          ? { ...base, count: Math.max(2, Math.min(5, batchCount)) }
          : base;
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Generation failed");
      }

      if (batchEnabled && isSocialType && !regenPieceId) {
        const batch = (await res.json()) as BatchGenerateDonePayload;
        const passed = batch.contentPieces.filter((p) => p.qaPassed).length;
        const failed = batch.contentPieces.length - passed;
        setPostBatchGen(batch);
        toast.success(
          `${batch.contentPieces.length} variations generated. ${passed} passed QA, ${failed} failed QA. Total cost: $${batch.totalTokenUsage.totalCost.toFixed(4)}`,
        );
        setStep(6);
        router.refresh();
        return;
      }

      const ct = res.headers.get("content-type") ?? "";
      const rawJson =
        twoStep && ct.includes("ndjson")
          ? await readGenerateNdjsonStream(res, (label) => setGenPhase(label))
          : ((await res.json()) as {
              contentPiece: { id: string };
              tokenUsage: CombinedTokenUsage | TokenUsageShape;
              qa?: QAResult;
            });

      const tokenUsage: CombinedTokenUsage = isCombinedTokenUsage(rawJson.tokenUsage)
        ? rawJson.tokenUsage
        : {
            generation: rawJson.tokenUsage as TokenUsageShape,
            qa: {
              inputTokens: 0,
              outputTokens: 0,
              totalTokens: 0,
              costEstimate: 0,
              model: "claude-haiku-4-5-20251001",
            },
            total: {
              totalTokens: (rawJson.tokenUsage as TokenUsageShape).totalTokens,
              totalCost: (rawJson.tokenUsage as TokenUsageShape).costEstimate,
            },
          };

      const out: GenerateDonePayload = {
        contentPiece: rawJson.contentPiece,
        tokenUsage,
        qa: rawJson.qa,
      };

      setPostGen(out);
      if (scheduledInfo) {
        try {
          const calRes = await fetch(`/api/clients/${activeClientId}/calendar`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              plannedDate: scheduledInfo.date,
              platform: scheduledInfo.platform,
              contentPieceId: out.contentPiece.id,
            }),
          });
          if (!calRes.ok) {
            throw new Error("Calendar scheduling failed");
          }
        } catch {
          toast.warning("Content generated, but calendar auto-scheduling failed.");
        }
      }
      try {
        sessionStorage.setItem("seo_last_token_usage", JSON.stringify(out.tokenUsage));
      } catch {
        /* ignore */
      }
      toast.success("Content generated.");
      setStep(6);
      router.refresh();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenLoading(false);
      setGenPhase("");
    }
  };

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] p-8 text-center">
        <Text className="text-[var(--seo-mute)]">Select a client in the navbar to generate content.</Text>
      </Card>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            {step === 6
              ? "Generation complete"
              : regenPieceId
                ? "Regenerate content"
                : "Generate content"}
          </h1>
          <Text className="mt-1 text-sm text-[var(--seo-mute)]">
            {step === 6 ? "Review QA and token usage, then open the editor." : `Step ${step} of 5`}
          </Text>
          {linkedKeywordId ? (
            <Text className="mt-1 text-xs text-[var(--seo-mute)]">
              Linked keyword flow active.
            </Text>
          ) : null}
        </div>
        <Link href="/content" className="text-sm font-medium text-[var(--seo-accent-dim)] hover:underline">
          ← Back to list
        </Link>
      </div>

      {step < 6 && step === 1 ? (
        <ContentTypeCards
          onPick={(type) => {
            setContentType(type);
            setBlogSubtype(null);
            setPageType(null);
            setStep(2);
          }}
          onMetaShortcut={() => router.push("/content/meta")}
          onSocialQuick={(type) => router.push(`/content/social/generate?platform=${type}`)}
        />
      ) : null}

      {step < 6 && step === 2 ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          {contentType === "BLOG" ? (
            <div className="flex flex-col gap-3">
              <Text className="font-medium text-[var(--seo-ink)]">Blog subtype</Text>
              <select
                className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                value={blogSubtype ?? ""}
                onChange={(e) => setBlogSubtype((e.target.value || null) as BlogSubtype | null)}
              >
                {BLOG_SUBS.map((b) => (
                  <option key={b.label} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {contentType === "WEBPAGE" ? (
            <div className="flex flex-col gap-3">
              <Text className="font-medium text-[var(--seo-ink)]">Page type</Text>
              <select
                className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                value={pageType ?? ""}
                onChange={(e) => setPageType(e.target.value as PageType)}
              >
                <option value="">Select page type</option>
                {PAGE_TYPES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              {pageType ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
                  {WEBPAGE_GUIDANCE[pageType]}
                </div>
              ) : null}
            </div>
          ) : null}
          {contentType && contentType !== "BLOG" && contentType !== "WEBPAGE" ? (
            <Text className="text-sm text-[var(--seo-mute)]">No subtype needed for this type.</Text>
          ) : null}
          <div className="mt-6 flex gap-2">
            <Button variant="secondary" type="button" onPress={() => setStep(1)}>
              Back
            </Button>
            <Button
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => {
                if (contentType === "WEBPAGE" && !pageType) {
                  toast.danger("Choose a page type.");
                  return;
                }
                setStep(3);
              }}
            >
              Continue
            </Button>
          </div>
        </Card>
      ) : null}

      {step < 6 && step === 3 && contentType ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          {isSocialType ? (
            <div className="mb-4 rounded-lg border border-[var(--seo-border)] bg-slate-50/70 px-3 py-2 text-xs text-[var(--seo-mute)]">
              {contentType === "LINKEDIN"
                ? "LinkedIn posts perform best at 150-300 words. First line should be under 12 words (hook)."
                : contentType === "INSTAGRAM"
                  ? "Instagram captions: 80-150 words. First line under 10 words. End with CTA + 10-15 hashtags."
                  : contentType === "FACEBOOK"
                    ? "Facebook posts: 100-200 words. Start with a relatable hook."
                    : contentType === "TWITTER"
                      ? "Twitter/X: hard limit 280 chars per tweet. Keep it punchy; for threads, label each tweet."
                      : "Reddit: 200-500 words. Must sound human, non-promotional, subreddit-native."}
            </div>
          ) : null}
          <div className="mb-4 flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[var(--seo-ink)]">Title *</label>
            <input
              className="rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Content piece title"
            />
          </div>
          {loadingFields ? (
            <Text className="text-[var(--seo-mute)]">Loading fields…</Text>
          ) : (
            <div className="space-y-4">
              <DynamicFormFields
                fields={nonPageBriefFields}
                values={formValues}
                onChange={(k, v) => setFormValues((prev) => ({ ...prev, [k]: v }))}
              />
              {contentType === "WEBPAGE" && pageBriefField ? (
                <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--seo-border)] bg-slate-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>{pageBriefField.label}</Label>
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={!hasBusinessContext || businessContextLoading}
                      onPress={() => {
                        const prefill = prefillPageBrief(pageType, businessContext);
                        if (!prefill) {
                          toast.warning("No matching business context data available for this page type.");
                          return;
                        }
                        setFormValues((prev) => ({ ...prev, page_brief: prefill }));
                      }}
                    >
                      Pre-fill from Business Context
                    </Button>
                  </div>
                  {!hasBusinessContext ? (
                    <Text className="text-xs text-amber-800">
                      No business context configured yet.{" "}
                      <Link href="/business-context" className="underline underline-offset-2">
                        Add it in Business Info settings →
                      </Link>
                    </Text>
                  ) : null}
                  <TextArea
                    value={typeof formValues.page_brief === "string" ? formValues.page_brief : ""}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, page_brief: e.target.value }))}
                    placeholder={pageBriefField.placeholder}
                    className="min-h-[160px]"
                  />
                </div>
              ) : null}
            </div>
          )}
          {contentType === "EMAIL" ? (
            <Text className="mt-3 text-xs text-[var(--seo-mute)]">
              The system will generate a subject line (under 50 chars) and preview text (40-90 chars) along with the email body.
            </Text>
          ) : null}
          <div className="mt-6 flex gap-2">
            <Button variant="secondary" type="button" onPress={() => setStep(2)}>
              Back
            </Button>
            <Button
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => {
                if (!title.trim()) {
                  toast.danger("Title is required.");
                  return;
                }
                for (const f of fieldDefs) {
                  if (!f.required) continue;
                  const v = formValues[f.key];
                  if (isMissingRequiredField(v)) {
                    toast.danger(`Fill in: ${f.label}`);
                    return;
                  }
                }
                setStep(4);
              }}
            >
              Continue
            </Button>
          </div>
        </Card>
      ) : null}

      {step < 6 && step === 4 && contentType ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          {contentType === "WEBPAGE" ? (
            <div className="mb-3">
              <BusinessContextIndicator hasBusinessContext={hasBusinessContext} />
            </div>
          ) : null}
          <Text className="mb-3 font-medium text-[var(--seo-ink)]">Template</Text>
          {contentType === "WEBPAGE" && pageType && recommendedGlobalTemplate ? (
            <Text className="mb-2 text-xs text-[var(--seo-mute)]">
              Default: <strong>{recommendedGlobalTemplate.name}</strong> (auto-selected)
            </Text>
          ) : null}
          <select
            className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
            value={templateKey}
            onChange={(e) => setTemplateKey(e.target.value)}
          >
            <option value="default">Default (system template)</option>
            {contentType === "WEBPAGE" && pageType && recommendedGlobalTemplate ? (
              <optgroup label="Recommended">
                <option value={`g:${recommendedGlobalTemplate.id}`}>
                  {recommendedGlobalTemplate.name} (Recommended)
                </option>
              </optgroup>
            ) : null}
            <optgroup label="Global templates">
              {(contentType === "WEBPAGE" && pageType ? webpageGlobalTemplates : globals)
                .filter((t) => t.id !== recommendedGlobalTemplate?.id)
                .map((t) => (
                <option key={t.id} value={`g:${t.id}`}>
                  {t.name}
                  {t.isDefault ? " ★" : ""}
                </option>
                ))}
            </optgroup>
            <optgroup label="Client templates">
              {(contentType === "WEBPAGE" && pageType ? webpageClientTemplates : clientTpls).map((t) => (
                <option key={t.id} value={`c:${t.id}`}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          </select>
          {contentType === "BLOG" ? (
            <AnnotatedHTagEditor
              value={annotatedHeadings}
              onChange={(next) => {
                setAnnotatedHeadings(next);
                setFormValues((p) => ({ ...p, annotated_headings: next, hTagOutline: annotatedToHtagLines(next) }));
              }}
              title="Structure (H-tags) + notes"
            />
          ) : null}

          {contentType === "WEBPAGE" ? (
            <AnnotatedSectionEditor
              value={annotatedSections}
              onChange={(next) => {
                setAnnotatedSections(next);
                setEffectivePageSections(next.map((r) => r.key));
                setFormValues((p) => ({ ...p, annotated_sections: next }));
              }}
              title="Page sections + notes"
            />
          ) : null}

          <AdditionalInstructions
            value={additionalInstructions}
            onChange={(v) => {
              setAdditionalInstructions(v);
              setFormValues((p) => ({ ...p, additional_instructions: v }));
            }}
          />
          <div className="mt-6 flex gap-2">
            <Button variant="secondary" type="button" onPress={() => setStep(3)}>
              Back
            </Button>
            <Button
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => setStep(5)}
            >
              Continue
            </Button>
          </div>
        </Card>
      ) : null}

      {step < 6 && step === 5 ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          {contentType === "WEBPAGE" ? (
            <div className="mb-4">
              <BusinessContextIndicator hasBusinessContext={hasBusinessContext} />
            </div>
          ) : null}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" type="button" onPress={() => setStep(4)} isDisabled={!!regenId || previewLoading}>
              Back
            </Button>
            <Button
              className="bg-slate-800 font-semibold text-white"
              type="button"
              onPress={() => void runPreview()}
              isPending={previewLoading}
              isDisabled={previewLoading}
            >
              Refresh prompt
            </Button>
            {previewLoading ? (
              <Text className="text-sm text-[var(--seo-mute)]">Assembling prompt…</Text>
            ) : null}
          </div>
          <ContentOutline outline={promptOutline} loading={previewLoading} />
          <div className="mt-4">
            <PromptControls
              model={model}
              maxTokens={maxTokens}
              onModelChange={setModel}
              onMaxTokensChange={setMaxTokens}
              disabled={previewLoading}
            />
          </div>
          {(() => {
            const promptText = [systemPrompt, userPrompt].filter(Boolean).join("\n\n");
            const estIn = estimateInputTokens(promptText);
            const r = RATES_PER_MTOK[model];
            const estInCost = r ? (estIn / 1_000_000) * r.input : null;
            const estOutCost = r ? (maxTokens / 1_000_000) * r.output : null;
            const estTotal = estInCost != null && estOutCost != null ? estInCost + estOutCost : null;
            if (!promptText.trim() || previewLoading) return null;
            return (
              <div className="mt-4 rounded-xl border border-[var(--seo-border)] bg-slate-50/60 px-4 py-3 text-sm text-[var(--seo-mute)]">
                <div className="font-medium text-[var(--seo-ink)]">Estimated cost (rough)</div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="tabular-nums">
                    Estimated input: ~{estIn.toLocaleString()} tokens
                    {estInCost != null ? ` ($${estInCost.toFixed(4)})` : ""}
                  </span>
                  <span className="tabular-nums">
                    Estimated output: up to {maxTokens.toLocaleString()} tokens
                    {estOutCost != null ? ` ($${estOutCost.toFixed(4)})` : ""}
                  </span>
                  <span className="tabular-nums">
                    Estimated total: {estTotal != null ? `~$${estTotal.toFixed(4)}` : "—"}
                  </span>
                </div>
              </div>
            );
          })()}
          {userRole === "WRITER" ? (
            isLongFormBlog ? (
              <Text className="mt-4 text-sm text-[var(--seo-mute)]">
                Long-form blogs use an automatic Haiku planning step, then Sonnet for the full draft.
              </Text>
            ) : null
          ) : (
            <>
              <AdminPromptPreview
                systemPrompt={systemPrompt}
                userPrompt={userPrompt}
                onSystemChange={setSystemPrompt}
                onUserChange={setUserPrompt}
                onResetToAssembled={() => void runPreview({ silent: true })}
                disabled={previewLoading}
              />
              {isLongFormBlog ? (
                <HaikuPlanningEditors
                  systemPrompt={blogPlanningSystemPrompt}
                  userPrompt={blogPlanningUserPrompt}
                  onSystemChange={setBlogPlanningSystemPrompt}
                  onUserChange={setBlogPlanningUserPrompt}
                  disabled={previewLoading}
                />
              ) : null}
            </>
          )}
          {isSocialType && !regenPieceId ? (
            <div className="mt-6 rounded-lg border border-[var(--seo-border)] bg-slate-50/70 p-3">
              <label className="flex items-center gap-2 text-sm font-medium text-[var(--seo-ink)]">
                <input
                  type="checkbox"
                  checked={batchEnabled}
                  onChange={(e) => setBatchEnabled(e.target.checked)}
                />
                Generate multiple variations
              </label>
              {batchEnabled ? (
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <span className="text-[var(--seo-mute)]">Number of variations</span>
                  <input
                    type="number"
                    min={2}
                    max={5}
                    value={batchCount}
                    onChange={(e) => setBatchCount(Number(e.target.value))}
                    className="w-20 rounded border border-[var(--seo-border)] px-2 py-1"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="secondary" type="button" onPress={() => setStep(4)} isDisabled={genLoading || previewLoading}>
              Back
            </Button>
            <Button
              className="inline-flex min-w-[10rem] items-center justify-center gap-2 bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => void runGenerate()}
              isPending={genLoading}
              isDisabled={
                previewLoading ||
                genLoading ||
                userRole === null ||
                (userRole === "WRITER"
                  ? !promptOutline
                  : !systemPrompt ||
                    !userPrompt ||
                    (isLongFormBlog &&
                      (!blogPlanningSystemPrompt.trim() || !blogPlanningUserPrompt.trim())))
              }
            >
              {genLoading ? (
                <>
                  <span
                    className="size-4 shrink-0 animate-spin rounded-full border-2 border-[var(--seo-void)] border-t-transparent"
                    aria-hidden
                  />
                  <span className="truncate">{genPhase || "Generating…"}</span>
                </>
              ) : regenPieceId ? (
                "Regenerate"
              ) : batchEnabled && isSocialType ? (
                `Generate ${Math.max(2, Math.min(5, batchCount))} Variations`
              ) : (
                "Generate content"
              )}
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 6 && postBatchGen ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          <Text className="text-lg font-semibold text-[var(--seo-ink)]">Batch generation complete</Text>
          <Text className="mt-2 text-sm text-[var(--seo-mute)]">
            Generated {postBatchGen.contentPieces.length} variations · Total tokens{" "}
            {postBatchGen.totalTokenUsage.totalTokens.toLocaleString()} · Total cost $
            {postBatchGen.totalTokenUsage.totalCost.toFixed(4)}
          </Text>
          <div className="mt-4 space-y-2">
            {postBatchGen.contentPieces.map((row) => (
              <div key={row.contentPiece.id} className="rounded-lg border border-[var(--seo-border)] bg-slate-50 px-3 py-2 text-sm">
                <span className="font-medium text-[var(--seo-ink)]">{row.contentPiece.title}</span>
                <span className={`ml-2 text-xs ${row.qaPassed ? "text-emerald-700" : "text-amber-700"}`}>
                  {row.qaPassed ? "QA passed" : "QA needs review"}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => router.push("/content/social")}
            >
              Go to Social Hub
            </Button>
            <Button variant="secondary" type="button" onPress={() => router.push("/content")}>
              Open content list
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 6 && postGen ? (
        <Card className="border border-[var(--seo-border)] p-6 shadow-sm">
          <Text className="text-lg font-semibold text-[var(--seo-ink)]">Generation complete</Text>
          {postGen.qa ? (
            postGen.qa.overall_pass ? (
              <div className="mt-4 rounded-xl border border-emerald-300/60 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
                <strong>QA passed</strong> — Content is ready for review.
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-amber-300/70 bg-amber-50/90 px-4 py-3 text-sm text-amber-950">
                <strong>QA failed</strong> — {summarizeQAFailures(postGen.qa).length || 1} issue
                {(summarizeQAFailures(postGen.qa).length || 1) === 1 ? "" : "s"} flagged.
                {summarizeQAFailures(postGen.qa).length ? (
                  <ul className="mt-2 list-disc pl-5 text-[var(--seo-ink)]">
                    {summarizeQAFailures(postGen.qa).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )
          ) : (
            <Text className="mt-2 text-sm text-[var(--seo-mute)]">QA results were not returned — open the editor to re-run QA.</Text>
          )}

          <div className="mt-6 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-sm">
            <Text className="text-xs font-semibold uppercase tracking-wider text-emerald-900">Token usage</Text>
            <ul className="mt-2 space-y-2 text-[var(--seo-mute)]">
              <li>
                <span className="font-medium text-[var(--seo-ink)]">Generation</span> ·{" "}
                <span className="font-mono text-xs">{postGen.tokenUsage.generation.model}</span> ·{" "}
                {postGen.tokenUsage.generation.inputTokens.toLocaleString()} in /{" "}
                {postGen.tokenUsage.generation.outputTokens.toLocaleString()} out · ~$
                {postGen.tokenUsage.generation.costEstimate.toFixed(4)}
              </li>
              <li>
                <span className="font-medium text-[var(--seo-ink)]">QA check</span> ·{" "}
                <span className="font-mono text-xs">{postGen.tokenUsage.qa.model}</span> ·{" "}
                {postGen.tokenUsage.qa.inputTokens.toLocaleString()} in /{" "}
                {postGen.tokenUsage.qa.outputTokens.toLocaleString()} out · ~$
                {postGen.tokenUsage.qa.costEstimate.toFixed(4)}
              </li>
              <li className="border-t border-emerald-200/80 pt-2 font-medium text-[var(--seo-ink)]">
                Total · {postGen.tokenUsage.total.totalTokens.toLocaleString()} tokens · ~$
                {postGen.tokenUsage.total.totalCost.toFixed(4)}
              </li>
            </ul>
          </div>
          {scheduledInfo ? (
            <div className="mt-4 rounded-lg border border-[var(--seo-border)] bg-white/80 px-4 py-3 text-sm text-[var(--seo-ink)]">
              Scheduled for <strong>{scheduledInfo.date}</strong> on <strong>{scheduledInfo.platform}</strong>.
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              type="button"
              onPress={() => router.push(`/content/${postGen.contentPiece.id}`)}
            >
              Open in editor
            </Button>
            {postGen.qa && !postGen.qa.overall_pass ? (
              <Button
                variant="secondary"
                type="button"
                className="border border-amber-400/70 bg-amber-50 font-semibold text-amber-950"
                onPress={() => {
                  router.push(`/content/generate?regenerate=${postGen.contentPiece.id}`);
                }}
              >
                Regenerate
              </Button>
            ) : null}
            <Button variant="secondary" type="button" onPress={() => setStep(5)}>
              Back to review step
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

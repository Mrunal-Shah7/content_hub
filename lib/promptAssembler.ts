import { BlogSubtype, ContentType, PageType, Prisma } from "@prisma/client";
import type {
  AnnotatedHeading,
  AnnotatedSection,
  BrandVoice,
  ContentBrief,
  AssembledPrompt,
  BusinessContext,
  PromptOutline,
} from "@/types";
import { prisma } from "@/lib/db";
import { formatMemoryForPrompt, getRelevantMemory } from "@/lib/memoryRetriever";
import { getStructureForType } from "@/lib/blogStructure";
import { BANNED_WORDS } from "@/lib/qualityRules";
import { DEFAULT_PAGE_SECTIONS, formatPageSectionsForPrompt, PAGE_SECTIONS } from "@/lib/pageSections";
import {
  buildDefaultBlogPlanningUserPrompt,
  DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
} from "@/lib/blogPlanningPrompt";
import { getMaxTokensDefault, getModelForContent } from "@/lib/modelRouter";
import { formatBusinessContext } from "@/lib/formatBusinessContext";

function defaultBrandVoice(): BrandVoice {
  return {
    tone: "",
    person: "",
    sentence_style: "",
    vocabulary: [],
    avoid: [],
    opening_style: "",
    cta_style: "",
    industry: "",
    target_audience: "",
  };
}

function parseBrandVoice(raw: unknown): BrandVoice {
  if (!raw || typeof raw !== "object") return defaultBrandVoice();
  const b = raw as Record<string, unknown>;
  const str = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
  const arr = (k: string) => (Array.isArray(b[k]) ? (b[k] as unknown[]).map(String) : []);
  return {
    tone: str("tone"),
    person: str("person"),
    sentence_style: str("sentence_style"),
    vocabulary: arr("vocabulary"),
    avoid: arr("avoid"),
    opening_style: str("opening_style"),
    cta_style: str("cta_style"),
    industry: str("industry"),
    target_audience: str("target_audience"),
  };
}

function stringifyFormValue(v: unknown): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(String).filter(Boolean).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function formatListWithBullets(v: unknown): string {
  const arr = Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : [];
  return arr.map((x) => `- ${x}`).join("\n");
}

function replaceAllVars(template: string, map: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => map[key] ?? "");
}

function numFromForm(values: Record<string, unknown>, key: string): number | undefined {
  const v = values[key];
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (!Number.isNaN(n)) return n;
  }
  return undefined;
}

export async function findDefaultTemplate(
  contentType: ContentType,
  blogSubtype?: BlogSubtype | null,
  pageType?: PageType | null,
) {
  if (contentType === ContentType.BLOG) {
    return prisma.template.findFirst({
      where: {
        isDefault: true,
        contentType,
        blogSubtype: blogSubtype ?? null,
      },
      orderBy: { name: "asc" },
    });
  }
  if (contentType === ContentType.WEBPAGE) {
    const byPage = await prisma.template.findFirst({
      where: {
        isDefault: true,
        contentType,
        pageType: pageType ?? null,
      },
      orderBy: { name: "asc" },
    });
    if (byPage) return byPage;
    return prisma.template.findFirst({
      where: { isDefault: true, contentType, pageType: null },
      orderBy: { name: "asc" },
    });
  }
  return prisma.template.findFirst({
    where: { isDefault: true, contentType },
    orderBy: { name: "asc" },
  });
}

function parseHTagStructure(raw: Prisma.JsonValue | null | undefined): string[] | null {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.every((x) => typeof x === "string")) {
    return raw.length ? (raw as string[]) : null;
  }
  return null;
}

function parseStringArray(raw: Prisma.JsonValue | null | undefined): string[] | null {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.every((x) => typeof x === "string")) {
    return raw.length ? (raw as string[]) : null;
  }
  return null;
}

function parseAnnotatedHeadings(raw: unknown): AnnotatedHeading[] | null {
  if (!Array.isArray(raw)) return null;
  const out: AnnotatedHeading[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const rec = r as Record<string, unknown>;
    const tag = typeof rec.tag === "string" ? rec.tag.toUpperCase() : "";
    const text = typeof rec.text === "string" ? rec.text.trim() : "";
    const note = typeof rec.note === "string" ? rec.note.trim() : "";
    if (!text) continue;
    if (!/^H[1-6]$/.test(tag)) continue;
    out.push({ tag: tag as AnnotatedHeading["tag"], text, note: note ? note : null });
  }
  return out.length ? out : null;
}

function formatAnnotatedHeadingsForPrompt(rows: AnnotatedHeading[]): string[] {
  const out: string[] = [];
  for (const r of rows) {
    const indent =
      r.tag === "H1"
        ? ""
        : r.tag === "H2"
          ? ""
          : r.tag === "H3"
            ? "  "
            : r.tag === "H4"
              ? "    "
              : r.tag === "H5"
                ? "      "
                : "        ";
    out.push(`${indent}${r.tag}: ${r.text}`.trimEnd());
    if (r.note?.trim()) {
      out.push(`${indent}  → NOTE: ${r.note.trim()}`.trimEnd());
    }
  }
  return out;
}

function parseAnnotatedSections(raw: unknown): AnnotatedSection[] | null {
  if (!Array.isArray(raw)) return null;
  const out: AnnotatedSection[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const rec = r as Record<string, unknown>;
    const key = typeof rec.key === "string" ? rec.key.trim() : "";
    if (!key) continue;
    const note = typeof rec.note === "string" ? rec.note.trim() : "";
    const description =
      typeof rec.description === "string" && rec.description.trim()
        ? rec.description.trim()
        : (PAGE_SECTIONS[key]?.description ?? key);
    out.push({ key, description, note: note ? note : null });
  }
  return out.length ? out : null;
}

function formatAnnotatedSectionsForPrompt(rows: AnnotatedSection[]): string[] {
  const out: string[] = [];
  rows.forEach((r, idx) => {
    out.push(`${idx + 1}. ${r.key} — ${r.description}`);
    if (r.note?.trim()) out.push(`   → NOTE: ${r.note.trim()}`);
  });
  return out;
}

function summarizeBusinessContext(raw: unknown): PromptOutline["businessContextSummary"] {
  if (!raw || typeof raw !== "object") {
    return { services: [], usps: [], stats: [], hasFullContext: false };
  }
  const bc = raw as BusinessContext;
  const services = (bc.services ?? [])
    .map((s) => (s?.name ? String(s.name).trim() : ""))
    .filter(Boolean);
  const usps = [...(bc.uniqueSellingPoints ?? [])].map(String).filter(Boolean);
  const stats = [...(bc.companyStats ?? [])].map(String).filter(Boolean);
  const hasFullContext = Boolean(
    (bc.companyOverview && String(bc.companyOverview).trim()) ||
      services.length ||
      usps.length ||
      stats.length ||
      (bc.processOverview && String(bc.processOverview).trim()),
  );
  return { services, usps, stats, hasFullContext };
}

function humanizeKey(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Builds final system/user prompts with all `{variable}` slots filled.
 */
export async function assemblePrompt(brief: ContentBrief): Promise<AssembledPrompt> {
  const client = await prisma.client.findUniqueOrThrow({
    where: { id: brief.clientId },
  });

  const bv = parseBrandVoice(client.brandVoice);

  let systemPrompt = "";
  let userPrompt = "";
  let promptInstructions: string | null = null;
  let hTagFromTemplate: string[] | null = null;
  let pageSectionsFromTemplate: string[] | null = null;
  let templateName = "Default";

  if (brief.clientTemplateId) {
    const ct = await prisma.clientTemplate.findFirst({
      where: { id: brief.clientTemplateId, clientId: brief.clientId },
    });
    if (!ct) {
      throw new Error("Client template not found for this workspace");
    }
    templateName = ct.name;
    systemPrompt = ct.systemPrompt;
    userPrompt = ct.userPrompt;
    promptInstructions = ct.promptInstructions;
    hTagFromTemplate = parseHTagStructure(ct.hTagStructure as Prisma.JsonValue);
    pageSectionsFromTemplate = parseStringArray(ct.pageSections as Prisma.JsonValue);
  } else if (brief.templateId) {
    const t = await prisma.template.findUnique({
      where: { id: brief.templateId },
    });
    if (!t) {
      throw new Error("Template not found");
    }
    templateName = t.name;
    systemPrompt = t.systemPrompt;
    userPrompt = t.userPrompt;
    promptInstructions = t.promptInstructions;
    hTagFromTemplate = parseHTagStructure(t.hTagStructure as Prisma.JsonValue);
    pageSectionsFromTemplate = parseStringArray(t.pageSections as Prisma.JsonValue);
  } else {
    const t = await findDefaultTemplate(brief.contentType, brief.blogSubtype, brief.pageType);
    if (!t) {
      throw new Error(`No default template found for ${brief.contentType}`);
    }
    templateName = t.name;
    systemPrompt = t.systemPrompt;
    userPrompt = t.userPrompt;
    promptInstructions = t.promptInstructions;
    hTagFromTemplate = parseHTagStructure(t.hTagStructure as Prisma.JsonValue);
    pageSectionsFromTemplate = parseStringArray(t.pageSections as Prisma.JsonValue);
  }

  const fv = brief.formFieldValues ?? {};
  const additionalInstructions =
    typeof fv.additional_instructions === "string" ? fv.additional_instructions.trim() : "";
  const primaryKeyword =
    (typeof fv.primary_keyword === "string" && fv.primary_keyword) ||
    (typeof fv.primaryKeyword === "string" && fv.primaryKeyword) ||
    "";

  const wordCount =
    brief.wordCountTarget ??
    numFromForm(fv, "word_count_target") ??
    (brief.contentType === ContentType.BLOG ? 2000 : brief.contentType === ContentType.WEBPAGE ? 1000 : undefined) ??
    500;

  const listCount = numFromForm(fv, "list_count") ?? 10;

  const paaRaw = fv.paa_questions;
  const paaQuestions = Array.isArray(paaRaw) ? paaRaw.map(String) : [];

  let structureLines =
    brief.contentType === ContentType.BLOG
      ? hTagFromTemplate?.length
        ? hTagFromTemplate.map((line) => line.replace(/\{primary_keyword\}/gi, primaryKeyword || "{primary_keyword}"))
        : getStructureForType(brief.blogSubtype ?? null, {
            primaryKeyword: primaryKeyword || undefined,
            paaQuestions,
            hTagOutline: null,
            listCount,
          })
      : [];

  // BLOG annotations override the structure presentation (but still produce a valid H-tag outline).
  const annotatedHeadings = brief.contentType === ContentType.BLOG ? parseAnnotatedHeadings(fv.annotated_headings) : null;
  if (brief.contentType === ContentType.BLOG && annotatedHeadings?.length) {
    structureLines = formatAnnotatedHeadingsForPrompt(annotatedHeadings);
  }

  let structureText = structureLines.join("\n");

  let pageSectionsText = "";
  const pageType = brief.pageType ?? null;
  if (brief.contentType === ContentType.WEBPAGE) {
    const explicitPageSections =
      Array.isArray(brief.pageSections) && brief.pageSections.length > 0 ? brief.pageSections.map(String) : null;
    const legacySelectedFromForm =
      Array.isArray(fv.page_sections) && fv.page_sections.length > 0 ? fv.page_sections.map(String) : null;
    const fallbackByPageType = pageType ? (DEFAULT_PAGE_SECTIONS[pageType] ?? []) : [];
    const keys = explicitPageSections ?? pageSectionsFromTemplate ?? legacySelectedFromForm ?? fallbackByPageType;
    const annotatedSections = parseAnnotatedSections(fv.annotated_sections);
    if (annotatedSections?.length) {
      const lines = formatAnnotatedSectionsForPrompt(annotatedSections);
      pageSectionsText = lines.join("\n");
      structureText = pageSectionsText;
    } else {
      pageSectionsText = formatPageSectionsForPrompt(keys);
      structureText = formatPageSectionsForPrompt(keys);
    }
  }

  let pagesArrayText = "";
  let pageCountStr = "0";
  if (brief.contentType === ContentType.META && typeof fv.pages_json === "string") {
    const raw = fv.pages_json.trim();
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        pagesArrayText = JSON.stringify(parsed, null, 2);
        pageCountStr = String(parsed.length);
      } else {
        pagesArrayText = raw;
      }
    } catch {
      pagesArrayText = raw;
    }
  }

  const map: Record<string, string> = {
    client_name: client.name,
    industry: client.industry ?? bv.industry ?? "",
    target_audience: client.targetAudience ?? bv.target_audience ?? "",
    tone: bv.tone,
    person: bv.person,
    sentence_style: bv.sentence_style,
    vocabulary: bv.vocabulary.join(", "),
    avoid: bv.avoid.join(", "),
    opening_style: bv.opening_style,
    cta_style: bv.cta_style,
    content_rules: client.contentRules?.trim() || "None",
    banned_words: BANNED_WORDS,
    structure: structureText,
    page_sections: pageSectionsText,
    primary_keyword: primaryKeyword,
    lsi_keywords: stringifyFormValue(fv.lsi_keywords),
    paa_questions: stringifyFormValue(fv.paa_questions),
    word_count: String(wordCount),
    intent: stringifyFormValue(fv.intent) || "INFORMATIONAL",
    planning_output: "",
    page_count: pageCountStr,
    pages_array: pagesArrayText,
    page_type: brief.pageType ? String(brief.pageType).replace(/_/g, " ") : stringifyFormValue(fv.page_type),
    tone_override: stringifyFormValue(fv.tone_override),
    product_category: stringifyFormValue(fv.product_category),
    trust_signals: stringifyFormValue(fv.trust_signals),
    trust_signals_formatted: formatListWithBullets(fv.trust_signals),
    additional_instructions: additionalInstructions,
  };

  const businessContextText = formatBusinessContext(client.businessContext as Record<string, unknown> | null);
  const pageBriefText = stringifyFormValue(fv.page_brief).trim();
  if (brief.contentType === ContentType.WEBPAGE) {
    map.business_context = businessContextText || "No additional business context available.";
    map.page_brief = pageBriefText || "No page-specific brief provided.";
  }

  const socialKeys = [
    "topic",
    "key_insight",
    "key_message",
    "key_point",
    "image_desc",
    "subreddit",
    "post_type",
    "topic_and_info",
    "format",
    "subject_topic",
    "sections",
    "cta_target",
    "product_name",
    "features",
    "target_buyer",
    "price_point",
    "option_a",
    "option_b",
    "featured_product",
  ];
  for (const k of socialKeys) {
    if (fv[k] !== undefined) {
      map[k] = stringifyFormValue(fv[k]);
    }
  }

  for (const [k, v] of Object.entries(fv)) {
    const key = k;
    if (map[key] === undefined || map[key] === "") {
      map[key] = stringifyFormValue(v);
    }
  }

  if (Array.isArray(fv.sections)) {
    const sections = fv.sections.map(String).filter(Boolean);
    map.sections = sections.join(", ");
    map.sections_formatted = sections.map((s, i) => `${i + 1}. ${s}`).join("\n");
  }

  if (Array.isArray(fv.features)) {
    const rows = fv.features
      .map((raw) => {
        if (raw && typeof raw === "object") {
          const r = raw as { feature?: unknown; benefit?: unknown };
          const f = typeof r.feature === "string" ? r.feature.trim() : "";
          const b = typeof r.benefit === "string" ? r.benefit.trim() : "";
          if (!f && !b) return null;
          return b ? `${f} -> ${b}` : f;
        }
        const s = String(raw).trim();
        return s || null;
      })
      .filter((x): x is string => Boolean(x));
    map.features = rows.join(", ");
    map.features_formatted = rows.map((line, i) => `${i + 1}. ${line}`).join("\n");
  }

  map.word_count = String(wordCount);

  const relevantMemory = await getRelevantMemory(
    brief.clientId,
    brief.contentType,
    brief.blogSubtype ?? null,
    primaryKeyword || null,
  );
  const memoryBlock = formatMemoryForPrompt(relevantMemory);
  map.client_memory = memoryBlock;

  const ffc = await prisma.formFieldConfig.findFirst({
    where: {
      clientId: brief.clientId,
      contentType: brief.contentType,
      blogSubtype: brief.blogSubtype ?? null,
      pageType: brief.pageType ?? null,
    },
  });
  const fieldRows = ffc?.fields;
  const labelByKey = new Map<string, string>();
  if (Array.isArray(fieldRows)) {
    for (const row of fieldRows) {
      if (row && typeof row === "object" && "key" in row && "label" in row) {
        const k = String((row as { key: string }).key);
        labelByKey.set(k, String((row as { label: string }).label));
      }
    }
  }
  const formFieldSummary = Object.entries(fv)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([key, value]) => ({
      key,
      label: labelByKey.get(key) ?? humanizeKey(key),
      value: stringifyFormValue(value),
    }));

  let outlineStructure: string[] | null = null;
  let outlineStructureType: "htags" | "sections" | null = null;
  if (brief.contentType === ContentType.BLOG && structureLines.length) {
    outlineStructure = [...structureLines];
    outlineStructureType = "htags";
  } else if (brief.contentType === ContentType.WEBPAGE) {
    const explicitPageSections =
      Array.isArray(brief.pageSections) && brief.pageSections.length > 0 ? brief.pageSections.map(String) : null;
    const legacySelectedFromForm =
      Array.isArray(fv.page_sections) && fv.page_sections.length > 0 ? fv.page_sections.map(String) : null;
    const fallbackByPageType = pageType ? (DEFAULT_PAGE_SECTIONS[pageType] ?? []) : [];
    const keys = explicitPageSections ?? pageSectionsFromTemplate ?? legacySelectedFromForm ?? fallbackByPageType;
    const annotatedSections = parseAnnotatedSections(fv.annotated_sections);
    if (annotatedSections?.length) {
      outlineStructure = formatAnnotatedSectionsForPrompt(annotatedSections);
      outlineStructureType = "sections";
    } else {
      outlineStructure = keys.length ? [...keys] : null;
      outlineStructureType = keys.length ? "sections" : null;
    }
  }

  const outline: PromptOutline = {
    contentType: brief.contentType,
    blogSubtype: brief.blogSubtype ?? null,
    pageType: brief.pageType ?? null,
    templateName,
    primaryKeyword: primaryKeyword || null,
    wordCountTarget: wordCount,
    formFieldSummary,
    brandVoiceSummary: {
      tone: bv.tone,
      person: bv.person,
      sentenceStyle: bv.sentence_style,
      keyVocabulary: bv.vocabulary.slice(0, 8),
      wordsToAvoid: bv.avoid.slice(0, 12),
    },
    businessContextSummary: summarizeBusinessContext(client.businessContext),
    memoryApplied: {
      claimsCount: relevantMemory.claimsToAvoid.length,
      preferences: relevantMemory.preferences,
      topicsCount: relevantMemory.topicsCovered.length,
    },
    additionalInstructions: additionalInstructions ? additionalInstructions : null,
    structure: outlineStructure,
    structureType: outlineStructureType,
  };

  const sys = replaceAllVars(systemPrompt, map);
  let usr = replaceAllVars(userPrompt, map);

  if (brief.contentType === ContentType.WEBPAGE) {
    const hasBusinessPlaceholder = userPrompt.includes("{business_context}");
    const hasPageBriefPlaceholder = userPrompt.includes("{page_brief}");
    if (!hasBusinessPlaceholder || !hasPageBriefPlaceholder) {
      usr = `${usr.trim()}

REAL BUSINESS INFORMATION:
${map.business_context}

PAGE-SPECIFIC BRIEF:
${map.page_brief}`;
    }
  }

  if (!userPrompt.includes("{client_memory}")) {
    usr = `${usr.trim()}\n\n${memoryBlock}`;
  }

  if (promptInstructions?.trim()) {
    const instr = replaceAllVars(promptInstructions.trim(), map);
    usr = `${usr.trim()}\n\n${instr}`;
  }

  if (additionalInstructions) {
    usr = `${usr.trim()}\n\nADDITIONAL WRITER INSTRUCTIONS:\n${additionalInstructions}`;
  }

  const model = getModelForContent(brief.contentType, wordCount);
  const maxTokensDefault = getMaxTokensDefault(brief.contentType);

  const base: AssembledPrompt = {
    systemPrompt: sys,
    userPrompt: usr,
    model,
    maxTokensDefault,
    outline,
  };

  if (brief.contentType === ContentType.BLOG && wordCount >= 2000) {
    base.blogPlanningSystemPrompt = DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT;
    base.blogPlanningUserPrompt = buildDefaultBlogPlanningUserPrompt({
      blogSubtype: brief.blogSubtype ?? null,
      formFieldValues: fv,
      wordCountTarget: wordCount,
    });
  }

  return base;
}

import type { BlogSubtype, ContentType, PageType, Role } from "@prisma/client";

export type AppRole = Role;

/** Dynamic form field definition (stored in FormFieldConfig or returned as defaults). */
export type FormFieldDefinition = {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "multiselect" | "tags";
  required: boolean;
  placeholder?: string;
  defaultValue?: unknown;
  options?: string[];
};

/** Input to prompt assembly (from API or internal). */
export type ContentBrief = {
  clientId: string;
  contentType: ContentType;
  blogSubtype?: BlogSubtype | null;
  pageType?: PageType | null;
  templateId?: string | null;
  clientTemplateId?: string | null;
  pageSections?: string[] | null;
  formFieldValues: Record<string, unknown>;
  wordCountTarget?: number;
};

export type RelevantMemory = {
  claimsToAvoid: string[];
  preferences: string[];
  topicsCovered: string[];
};

export type PromptOutline = {
  contentType: string;
  blogSubtype: string | null;
  pageType: string | null;
  templateName: string;
  primaryKeyword: string | null;
  wordCountTarget: number | null;
  formFieldSummary: { key: string; label: string; value: string }[];
  brandVoiceSummary: {
    tone: string;
    person: string;
    sentenceStyle: string;
    keyVocabulary: string[];
    wordsToAvoid: string[];
  } | null;
  businessContextSummary: {
    services: string[];
    usps: string[];
    stats: string[];
    hasFullContext: boolean;
  } | null;
  memoryApplied: {
    claimsCount: number;
    preferences: string[];
    topicsCount: number;
  };
  additionalInstructions: string | null;
  structure: string[] | null;
  structureType: "htags" | "sections" | null;
};

export type AnnotatedHeading = {
  tag: "H1" | "H2" | "H3" | "H4" | "H5" | "H6";
  text: string;
  note: string | null;
};

export type AnnotatedSection = {
  key: string;
  description: string;
  note: string | null;
};

export type AssembledPrompt = {
  systemPrompt: string;
  userPrompt: string;
  model: string;
  maxTokensDefault: number;
  /** Present when long-form blog (≥2000 words): Haiku planning system prompt. */
  blogPlanningSystemPrompt?: string;
  /** Present when long-form blog: Haiku planning user prompt. */
  blogPlanningUserPrompt?: string;
  /** Writer-facing outline + memory counts (same for all roles; prompts hidden on client for writers). */
  outline: PromptOutline;
};

export type MemoryAgentResult = {
  claimsExtracted: { content: string; category: "CLAIMS_AND_STATS" }[];
  topicRecorded: { content: string; category: "TOPICS_COVERED" }[];
  preferencesInferred: { content: string; category: "CONTENT_PREFERENCES" }[];
  totalEntriesCreated: number;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costEstimate: number;
  };
};

export type GenerationResult = {
  content: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
};

export type TokenUsageSummary = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  model: string;
};

/** Structured QA output from Haiku (stored in ContentPiece.qaNotes). */
export type QAResult = {
  word_count: number;
  word_count_check: boolean;
  keyword_in_h1: boolean;
  keyword_in_first_100: boolean;
  keyword_density: number;
  meta_title: string | null;
  meta_title_length: number;
  meta_title_check: boolean;
  meta_description: string | null;
  meta_description_length: number;
  meta_description_check: boolean;
  banned_words_found: string[];
  banned_word_sentences: string[];
  vague_claims: string[];
  opening_check: boolean;
  structure_check: boolean;
  overall_pass: boolean;
  priority_fixes: string[];
  notes: string;
};

export type QAStoredNotes = QAResult & {
  overridden?: boolean;
  override_reason?: string;
};

/** Client brand voice profile (editor + API). */
export type BrandVoice = {
  tone: string;
  person: string;
  sentence_style: string;
  vocabulary: string[];
  avoid: string[];
  opening_style: string;
  cta_style: string;
  industry: string;
  target_audience: string;
};

export type SessionUserDTO = {
  userId: string;
  email: string;
  name: string;
  role: Role;
};

export type ServiceDetail = {
  name?: string;
  description?: string;
  keyBenefits?: string[];
  priceRange?: string;
  targetAudience?: string;
};

export type BusinessContext = {
  companyOverview?: string;
  services?: ServiceDetail[];
  uniqueSellingPoints?: string[];
  teamHighlights?: string[];
  pricingInfo?: string;
  clientTestimonials?: string[];
  companyStats?: string[];
  targetMarkets?: string[];
  processOverview?: string;
  additionalContext?: string;
};

export type GapAnalysisResult = {
  content_issues: string[];
  recommended_additions: string[];
  recommended_removals: string[];
  new_word_count_target: number;
  refresh_angle: string;
  effort_level: "light" | "moderate" | "heavy";
  outdated_stats: string[];
  missing_keywords: string[];
  structural_issues: string[];
  summary: string;
};

export type RewriteResult = {
  content: string;
  refreshSummary: string;
  metaTitle: string | null;
  metaDescription: string | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
};

/** Public list row from GET /api/clients */
export type ClientListItem = {
  id: string;
  name: string;
  websiteUrl: string;
  industry: string | null;
  targetAudience: string | null;
  createdAt: string;
  hasBrandVoice?: boolean;
  hasBusinessContext?: boolean;
};

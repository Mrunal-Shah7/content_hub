import Anthropic from "@anthropic-ai/sdk";
import type { ContentBrief, GenerationResult, TokenUsageSummary } from "@/types";
import {
  buildDefaultBlogPlanningUserPrompt,
  DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
} from "@/lib/blogPlanningPrompt";
import { estimateCostUsd, logTokenUsage } from "@/lib/tokenTracker";
import { HAIKU, SONNET } from "@/lib/modelRouter";
import { ContentType } from "@prisma/client";

function getAnthropic(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }
  return new Anthropic({ apiKey: key });
}

function extractTextContent(response: Anthropic.Messages.Message): string {
  const blocks = response.content ?? [];
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.type === "text" && "text" in b) {
      parts.push(b.text);
    }
  }
  return parts.join("\n").trim();
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

export type GenerateContentParams = {
  systemPrompt: string;
  userPrompt: string;
  model: string;
  maxTokens: number;
  clientId: string;
  userId: string;
  contentPieceId?: string | null;
  purpose: string;
};

/**
 * Single Claude completion with retries on 429.
 */
export async function generateContent(params: GenerateContentParams): Promise<GenerationResult> {
  const client = getAnthropic();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await client.messages.create({
        model: params.model,
        max_tokens: params.maxTokens,
        system: params.systemPrompt,
        messages: [{ role: "user", content: params.userPrompt }],
      });

      const text = extractTextContent(response);
      const inputTokens = response.usage?.input_tokens ?? 0;
      const outputTokens = response.usage?.output_tokens ?? 0;
      const totalTokens = inputTokens + outputTokens;
      const costEstimate = estimateCostUsd(params.model, inputTokens, outputTokens);

      await logTokenUsage({
        clientId: params.clientId,
        contentPieceId: params.contentPieceId,
        userId: params.userId,
        model: params.model,
        inputTokens,
        outputTokens,
        maxTokensSent: params.maxTokens,
        purpose: params.purpose,
      });

      return {
        content: text,
        model: params.model,
        inputTokens,
        outputTokens,
        totalTokens,
        costEstimate,
      };
    } catch (e: unknown) {
      lastErr = e;
      const status =
        e && typeof e === "object" && "status" in e ? (e as { status?: number }).status : undefined;
      if (status === 429 && attempt < 2) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      const msg = e instanceof Error ? e.message : String(e);
      throw new Error(`Claude API error: ${msg}`);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Claude API failed after retries");
}

export type BlogTwoStepParams = {
  brief: ContentBrief;
  assembledSystemPrompt: string;
  assembledUserPrompt: string;
  maxTokensStep1: number;
  maxTokensStep2: number;
  clientId: string;
  userId: string;
  contentPieceId?: string | null;
  /** Overrides default Haiku system prompt for the planning call. */
  planningSystemPrompt?: string | null;
  /** Overrides default Haiku user prompt for the planning call. */
  planningUserPrompt?: string | null;
  /** Fires after Haiku planning completes, before Sonnet writing starts (e.g. stream progress). */
  hooks?: {
    onAfterPlanning?: (plan: string) => void | Promise<void>;
  };
};

export function injectPlanningIntoUserPrompt(assembledUserPrompt: string, plan: string): string {
  let user2 = assembledUserPrompt;
  if (user2.includes("{planning_output}")) {
    user2 = user2.replace(/\{planning_output\}/g, plan);
  } else {
    user2 = `${user2.trim()}\n\nFollow this content plan:\n${plan}`;
  }
  return user2;
}

/** Haiku: outline and section plan only. */
export async function runBlogPlanningStep(params: BlogTwoStepParams): Promise<GenerationResult> {
  const systemPrompt =
    params.planningSystemPrompt?.trim() || DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT;
  const userPrompt =
    params.planningUserPrompt?.trim() ||
    buildDefaultBlogPlanningUserPrompt({
      blogSubtype: params.brief.blogSubtype,
      formFieldValues: params.brief.formFieldValues ?? {},
      wordCountTarget: params.brief.wordCountTarget,
    });

  return generateContent({
    systemPrompt,
    userPrompt,
    model: HAIKU,
    maxTokens: params.maxTokensStep1,
    clientId: params.clientId,
    userId: params.userId,
    contentPieceId: params.contentPieceId,
    purpose: "blog_planning",
  });
}

/** Sonnet: full draft using assembled prompts + injected plan. */
export async function runBlogWritingStepFromPlan(
  params: BlogTwoStepParams & { finalUserPrompt: string },
): Promise<GenerationResult> {
  return generateContent({
    systemPrompt: params.assembledSystemPrompt,
    userPrompt: params.finalUserPrompt,
    model: SONNET,
    maxTokens: params.maxTokensStep2,
    clientId: params.clientId,
    userId: params.userId,
    contentPieceId: params.contentPieceId,
    purpose: "blog_writing",
  });
}

/**
 * Haiku plan → inject `{planning_output}` → Sonnet draft.
 */
export async function generateBlogTwoStep(
  params: BlogTwoStepParams,
): Promise<{ plan: string; content: string; finalUserPrompt: string; totalUsage: TokenUsageSummary }> {
  const step1 = await runBlogPlanningStep(params);
  await params.hooks?.onAfterPlanning?.(step1.content);
  const user2 = injectPlanningIntoUserPrompt(params.assembledUserPrompt, step1.content);
  const step2 = await runBlogWritingStepFromPlan({ ...params, finalUserPrompt: user2 });

  const inputTokens = step1.inputTokens + step2.inputTokens;
  const outputTokens = step1.outputTokens + step2.outputTokens;
  const totalTokens = inputTokens + outputTokens;
  const costEstimate = step1.costEstimate + step2.costEstimate;

  return {
    plan: step1.content,
    content: step2.content,
    finalUserPrompt: user2,
    totalUsage: {
      inputTokens,
      outputTokens,
      totalTokens,
      costEstimate,
      model: `${SONNET} (2-step)`,
    },
  };
}

export function generationPurposeForType(type: ContentType): string {
  switch (type) {
    case ContentType.BLOG:
      return "blog_generation";
    case ContentType.WEBPAGE:
      return "webpage_generation";
    case ContentType.META:
      return "meta_generation";
    default:
      return "content_generation";
  }
}

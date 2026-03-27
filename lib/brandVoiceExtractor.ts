import Anthropic from "@anthropic-ai/sdk";
import type { BrandVoice } from "@/types";

const MODEL =
  process.env.ANTHROPIC_MODEL_BRAND_VOICE?.trim() || "claude-sonnet-4-20250514";

export type BrandVoiceAnthropicUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  model: string;
};

const SYSTEM = `You are a brand strategist specializing in extracting tone-of-voice profiles from website copy. Analyze the provided website content carefully and return ONLY a valid JSON object with no additional text, no markdown formatting, no code fences. Just the raw JSON object.`;

function buildUserMessage(clientName: string, websiteUrl: string, scrapedText: string): string {
  return `Analyze this website copy from ${clientName} (${websiteUrl}).

Extract the brand's voice profile and return this exact JSON structure:
{
  "tone": "one of: formal, conversational, expert, friendly, authoritative",
  "person": "one of: first-person-we, second-person-you, third-person",
  "sentence_style": "one of: short-punchy, long-detailed, mixed",
  "vocabulary": ["list of 10-15 words or phrases they use frequently"],
  "avoid": ["list of 5-10 words or phrases they never use"],
  "opening_style": "describe how they typically open content in one sentence",
  "cta_style": "describe how they phrase calls to action in one sentence",
  "industry": "the detected industry category",
  "target_audience": "who they write for in one sentence"
}

Website copy:
${scrapedText}`;
}

function stripCodeFences(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  }
  return s.trim();
}

function defaultBrandVoice(): BrandVoice {
  return {
    tone: "conversational",
    person: "second-person-you",
    sentence_style: "mixed",
    vocabulary: [],
    avoid: [],
    opening_style: "",
    cta_style: "",
    industry: "",
    target_audience: "",
  };
}

function normalizeParsed(data: Record<string, unknown>): BrandVoice {
  const d = defaultBrandVoice();
  const str = (v: unknown, fallback: string) =>
    typeof v === "string" && v.trim() ? v.trim() : fallback;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);

  d.tone = str(data.tone, d.tone);
  d.person = str(data.person, d.person);
  d.sentence_style = str(data.sentence_style, d.sentence_style);
  d.vocabulary = arr(data.vocabulary).length ? (arr(data.vocabulary) as string[]) : d.vocabulary;
  d.avoid = arr(data.avoid).length ? (arr(data.avoid) as string[]) : d.avoid;
  d.opening_style = str(data.opening_style, d.opening_style);
  d.cta_style = str(data.cta_style, d.cta_style);
  d.industry = str(data.industry, d.industry);
  d.target_audience = str(data.target_audience, d.target_audience);
  return d;
}

function usageFromMessage(usage: {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}): BrandVoiceAnthropicUsage {
  const inputTokens =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0);
  const outputTokens = usage.output_tokens;
  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    model: MODEL,
  };
}

export async function extractBrandVoice(
  clientName: string,
  websiteUrl: string,
  scrapedText: string,
): Promise<{ brandVoice: BrandVoice; usage: BrandVoiceAnthropicUsage }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.includes("placeholder")) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }

  const client = new Anthropic({ apiKey });

  let text: string;
  let usage: BrandVoiceAnthropicUsage;
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: buildUserMessage(clientName, websiteUrl, scrapedText),
        },
      ],
    });
    const block = msg.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") {
      throw new Error("No text response from Claude");
    }
    text = block.text;
    usage = usageFromMessage(msg.usage);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Brand voice extraction failed: ${msg}`);
  }

  let parsed: Record<string, unknown>;
  try {
    const cleaned = stripCodeFences(text);
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    try {
      const cleaned = stripCodeFences(text);
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) {
        throw new Error("no json object");
      }
      parsed = JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      throw new Error("Failed to parse brand voice response from Claude");
    }
  }

  return { brandVoice: normalizeParsed(parsed), usage };
}

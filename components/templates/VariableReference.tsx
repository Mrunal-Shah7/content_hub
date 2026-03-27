"use client";

import { Text } from "@heroui/react";

const GROUPS: { title: string; items: { key: string; desc: string }[] }[] = [
  {
    title: "Client & brand voice",
    items: [
      { key: "{client_name}", desc: "Client display name" },
      { key: "{industry}", desc: "Client industry" },
      { key: "{target_audience}", desc: "Target audience (client or brand voice)" },
      { key: "{tone}", desc: "Brand voice tone" },
      { key: "{person}", desc: "Grammatical person" },
      { key: "{sentence_style}", desc: "Sentence length / rhythm style" },
      { key: "{vocabulary}", desc: "Preferred words/phrases" },
      { key: "{avoid}", desc: "Words/phrases to avoid" },
      { key: "{opening_style}", desc: "How they open content" },
      { key: "{cta_style}", desc: "How they phrase CTAs" },
      { key: "{content_rules}", desc: "Client content rules" },
    ],
  },
  {
    title: "SEO & content",
    items: [
      { key: "{primary_keyword}", desc: "Main keyword" },
      { key: "{lsi_keywords}", desc: "Related keywords" },
      { key: "{paa_questions}", desc: "People Also Ask questions" },
      { key: "{word_count}", desc: "Target word count" },
      { key: "{structure}", desc: "Outline from getStructureForType() or template" },
      { key: "{client_memory}", desc: "Claims to avoid, preferences, and topics covered (injected by the assembler)" },
      { key: "{banned_words}", desc: "QA banned words list" },
      { key: "{intent}", desc: "Keyword / page intent" },
    ],
  },
  {
    title: "Social-specific",
    items: [
      { key: "{topic}", desc: "Post topic" },
      { key: "{key_insight}", desc: "Key insight (e.g. LinkedIn)" },
      { key: "{key_message}", desc: "Key message" },
      { key: "{key_point}", desc: "Key point (e.g. X/Twitter)" },
      { key: "{image_desc}", desc: "What the image shows" },
      { key: "{subreddit}", desc: "Subreddit name (no r/ prefix in value)" },
      { key: "{post_type}", desc: "Type of Reddit post" },
      { key: "{topic_and_info}", desc: "Topic and context" },
      { key: "{format}", desc: "Format (e.g. single tweet vs thread)" },
    ],
  },
  {
    title: "Page-specific",
    items: [
      { key: "{page_type}", desc: "Webpage type label" },
      { key: "{page_sections}", desc: "Sections to include (webpage)" },
      {
        key: "{business_context}",
        desc: "Formatted business information from the client's Business Context settings (services, USPs, stats, testimonials, etc.). Auto-populated from client record.",
      },
      {
        key: "{page_brief}",
        desc: "Page-specific information provided by the writer in the generation form. Use for details unique to this particular page.",
      },
    ],
  },
  {
    title: "Generation",
    items: [
      { key: "{planning_output}", desc: "Step 1 Haiku plan output (blog two-step flow)" },
      { key: "{page_count}", desc: "Number of pages (bulk meta)" },
      { key: "{pages_array}", desc: "Pages payload for meta generation" },
      { key: "{subject_topic}", desc: "Email subject topic" },
      { key: "{sections}", desc: "Email sections to cover" },
      { key: "{cta_target}", desc: "Email CTA target" },
      { key: "{product_name}", desc: "Product name" },
      { key: "{features}", desc: "Product features" },
      { key: "{target_buyer}", desc: "Buyer persona" },
      { key: "{price_point}", desc: "Price positioning" },
    ],
  },
];

export function VariableReference() {
  return (
    <details className="rounded-xl border border-[var(--seo-border)] bg-slate-50/60 p-4 shadow-sm">
      <summary className="cursor-pointer text-sm font-semibold text-[var(--seo-ink)]">
        Available variables
      </summary>
      <div className="mt-4 space-y-5">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              {g.title}
            </Text>
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
              {g.items.map((row) => (
                <li key={row.key} className="flex flex-col gap-0.5 rounded-md bg-white/80 px-2 py-1.5">
                  <code className="font-mono text-xs text-[var(--seo-accent-dim)]">{row.key}</code>
                  <span className="text-xs text-[var(--seo-mute)]">{row.desc}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

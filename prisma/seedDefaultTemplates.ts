import { type PrismaClient, BlogSubtype, ContentType, PageType, Prisma } from "@prisma/client";

/** Deterministic UUIDs for idempotent seed upserts. */
export const DEFAULT_TEMPLATE_IDS = {
  BLOG_GENERIC: "00000001-0000-4000-8000-000000000001",
  BLOG_COMPARISON: "00000001-0000-4000-8000-000000000002",
  BLOG_HOWTO: "00000001-0000-4000-8000-000000000003",
  BLOG_LISTICLE: "00000001-0000-4000-8000-000000000004",
  BLOG_CASESTUDY: "00000001-0000-4000-8000-000000000005",
  BLOG_ULTIMATE: "00000001-0000-4000-8000-000000000006",
  BLOG_FAQ: "00000001-0000-4000-8000-000000000007",
  BLOG_ROUNDUP: "00000001-0000-4000-8000-000000000008",
  BLOG_THOUGHT: "00000001-0000-4000-8000-000000000009",
  WEBPAGE: "00000001-0000-4000-8000-000000000010",
  LINKEDIN: "00000001-0000-4000-8000-000000000011",
  INSTAGRAM: "00000001-0000-4000-8000-000000000012",
  FACEBOOK: "00000001-0000-4000-8000-000000000013",
  TWITTER: "00000001-0000-4000-8000-000000000014",
  REDDIT: "00000001-0000-4000-8000-000000000015",
  META: "00000001-0000-4000-8000-000000000016",
  EMAIL: "00000001-0000-4000-8000-000000000017",
  PRODUCT: "00000001-0000-4000-8000-000000000018",
  WEBPAGE_HOMEPAGE: "00000001-0000-4000-8000-000000000019",
  WEBPAGE_SERVICE: "00000001-0000-4000-8000-000000000020",
  WEBPAGE_LANDING: "00000001-0000-4000-8000-000000000021",
  WEBPAGE_ABOUT: "00000001-0000-4000-8000-000000000022",
  WEBPAGE_CONTACT: "00000001-0000-4000-8000-000000000023",
  WEBPAGE_PRICING: "00000001-0000-4000-8000-000000000024",
} as const;

export const SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT = `ROLE
You are an expert SEO content writer specializing in {industry}.
You write for {target_audience}.

BRAND VOICE — {client_name}
Tone: {tone} | Person: {person} | Style: {sentence_style}
Use these words/phrases: {vocabulary}
Never use: {avoid}
Opening style: {opening_style}
CTA style: {cta_style}
Client rules: {content_rules}

QUALITY RULES
Banned words (content fails QA if any appear): {banned_words}

SENTENCE RHYTHM: Vary length deliberately. After a long sentence — write a short one. Then expand. Never three sentences of the same length in a row.

EXAMPLE RULE: Every H2 section must include one of: a concrete real-world example with numbers, an analogy that makes abstract tangible, or a 2-3 sentence mini-story showing the concept in action.

OPENING RULE: Never open with a definition or "In today's...". Always open with: specific problem, bold claim, surprising stat, or question.

CLAIM RULE: Every claim needs a number, study reference, or specific example. "Many businesses struggle" is BANNED — use specifics.`;

export const BLOG_USER_PROMPT_BASE = `Write a {word_count}-word blog post on "{primary_keyword}".
Primary keyword: "{primary_keyword}" — use naturally throughout.
Placement: H1, first 100 words, 2+ H2s, conclusion.
LSI keywords to include: {lsi_keywords}
PAA questions to address: {paa_questions}

{client_memory}

Structure: {structure}
End with:
[META_TITLE]: (50-60 characters, keyword near the front)
[META_DESCRIPTION]: (150-160 characters, keyword + benefit + CTA)`;

function blogUserWithInstructions(instructions: string | null): string {
  if (!instructions) return BLOG_USER_PROMPT_BASE;
  return `${BLOG_USER_PROMPT_BASE}

${instructions}`;
}

type SeedRow = {
  id: string;
  name: string;
  description: string | null;
  contentType: ContentType;
  blogSubtype: BlogSubtype | null;
  pageType: PageType | null;
  systemPrompt: string;
  userPrompt: string;
  hTagStructure: string[] | null;
  pageSections?: string[] | null;
  promptInstructions: string | null;
};

const HT_COMPARISON = [
  "H1: {primary_keyword} — Full Comparison [Year]",
  "H2: Quick Verdict (Skip Here If You're In a Hurry)",
  "H2: What Is [Option A]? (Quick Overview)",
  "H2: What Is [Option B]? (Quick Overview)",
  "H2: {primary_keyword} — Side-by-Side Feature Comparison",
  "H3: Pricing Compared",
  "H3: Core Features Compared",
  "H3: Ease of Use",
  "H3: Customer Support",
  "H3: Integrations",
  "H2: When to Choose [Option A]",
  "H2: When to Choose [Option B]",
  "H2: What Real Users Say (Review Summary)",
  "H2: Frequently Asked Questions",
  "H2: Final Verdict — Which Is Right for You?",
];

const HT_HOWTO = [
  "H1: How to {primary_keyword}: Step-by-Step Guide",
  "H2: What You'll Need Before You Start",
  "H2: How Long Does This Take?",
  "H2: Step 1 — [First Major Action]",
  "H3: [Sub-step if needed]",
  "H2: Step 2 — [Second Major Action]",
  "H2: Step 3 — [Third Major Action]",
  "H2: Step 4 — [Fourth Major Action]",
  "H2: Step 5 — [Fifth Major Action]",
  "H2: Common Mistakes to Avoid",
  "H2: How to Know It's Working (Measuring Success)",
  "H2: Frequently Asked Questions",
  "H2: Next Steps",
];

const HT_LISTICLE = [
  "H1: [N] Best {primary_keyword} in [Year]",
  "H2: How We Selected These Options",
  "H2: 1. [Item Name] — [One-Line Benefit]",
  "H2: 2. [Item Name] — [One-Line Benefit]",
  "H2: 3. [Item Name] — [One-Line Benefit]",
  "H2: 4. [Item Name] — [One-Line Benefit]",
  "H2: 5. [Item Name] — [One-Line Benefit]",
  "H2: How to Choose the Right One for You",
  "H2: Frequently Asked Questions",
  "H2: Final Thoughts",
];

const HT_CASESTUDY = [
  "H1: How [Company/Client Type] Achieved [Result] with {primary_keyword}",
  "H2: The Challenge — What Was the Situation Before?",
  "H2: The Goal — What Were They Trying to Achieve?",
  "H2: The Approach — What Did They Do?",
  "H3: Step 1 of the Approach",
  "H3: Step 2 of the Approach",
  "H3: Step 3 of the Approach",
  "H2: The Results — What Changed?",
  "H3: Key Metric 1",
  "H3: Key Metric 2",
  "H2: What Made the Difference",
  "H2: How to Apply This to Your Situation",
  "H2: Frequently Asked Questions",
];

const HT_ULTIMATE = [
  "H1: The Ultimate Guide to {primary_keyword} [Year]",
  "H2: What Is {primary_keyword}? (Quick Definition)",
  "H2: Why {primary_keyword} Matters in [Year]",
  "H2: The Core Concepts You Need to Understand",
  "H3: Concept 1",
  "H3: Concept 2",
  "H3: Concept 3",
  "H2: How {primary_keyword} Works — Step by Step",
  "H2: Common Approaches and Methods",
  "H2: Best Practices and Pro Tips",
  "H2: Common Mistakes and How to Avoid Them",
  "H2: Tools and Resources",
  "H2: Real-World Examples",
  "H2: Frequently Asked Questions",
  "H2: What to Do Next — Your Action Plan",
];

const HT_FAQ = [
  "H1: {primary_keyword} — Answers to the Most Common Questions",
  "H2: Quick Answers at a Glance",
  "H2: [Question from PAA 1]",
  "H2: [Question from PAA 2]",
  "H2: [Question from PAA 3]",
  "H2: [Question from PAA 4]",
  "H2: [Question from PAA 5]",
  "H2: Still Have Questions?",
];

const HT_ROUNDUP = [
  "H1: [N] Experts Share Their Best Advice on {primary_keyword}",
  "H2: Why We Asked These Experts",
  "H2: The Question We Asked",
  "H2: [Expert 1 Name], [Title], [Company]",
  "H2: [Expert 2 Name], [Title], [Company]",
  "H2: [Expert 3 Name], [Title], [Company]",
  "H2: [Expert 4 Name], [Title], [Company]",
  "H2: [Expert 5 Name], [Title], [Company]",
  "H2: Key Themes — What the Experts Agreed On",
  "H2: Our Take — What This Means for You",
  "H2: Frequently Asked Questions",
];

const HT_THOUGHT = [
  "H1: [Bold Contrarian or Forward-Looking Claim About {primary_keyword}]",
  "H2: The Conventional Wisdom (And Why It's Wrong)",
  "H2: What's Actually Happening — The Evidence",
  "H2: Why Most People Miss This",
  "H2: What This Means for [Target Audience]",
  "H2: The Practical Implications",
  "H2: What to Do Differently Starting Now",
  "H2: Frequently Asked Questions",
];

const PI_COMPARISON =
  "This is a comparison article. Be honest about limitations of both options. Include a comparison table under the feature comparison H2. Acknowledge the reader is evaluating — do not push one option hard. The verdict must be conditional: right for X if... right for Y if...";

const PI_HOWTO =
  "This is a how-to guide. Use numbered steps under each H2. Each step must include: what to do, why it matters, and one concrete example of it done correctly. Use active voice throughout. The opening must state the end result the reader achieves.";

const PI_LISTICLE =
  "This is a listicle. Each H2 item must follow this structure: What it is (1 sentence), Why it's on this list (specific reason — no generic praise), Best for: [specific audience or use case], One drawback (honesty builds trust). Do NOT include affiliate-style language.";

const PI_CASESTUDY =
  "This is a case study. Use specific numbers wherever possible. If real numbers are not available, use ranges or % improvements. Never fabricate results. If data is placeholder, mark as [REPLACE WITH CLIENT DATA]. The 'How to Apply' section is the most important for SEO.";

const PI_ULTIMATE =
  "This is an ultimate guide — the most comprehensive resource on this topic. Each section should be self-contained enough to be useful on its own. Use a clear table of contents at the top listing all H2s. Every H2 section must have at least one concrete example.";

const PI_FAQ =
  "This is an FAQ post. Each H2 is a question — answer it directly in the first sentence under the H2 (Google uses this for featured snippets). Then expand with 2-4 sentences of useful context. Answers should be 80-200 words each. Never pad answers with 'great question' or vague preamble.";

const PI_ROUNDUP =
  "This roundup uses [PLACEHOLDER] for expert quotes — the team will replace these with real quotes. Generate the structure, context around each expert slot, the intro question, and the Key Themes analysis. Mark every expert quote slot as: [REAL QUOTE FROM EXPERT GOES HERE]. Do not fabricate quotes or expert names.";

const PI_THOUGHT =
  "This is a thought leadership piece. It should take a clear, specific point of view — not 'on one hand... on the other hand'. The opening MUST be a bold claim or contrarian statement. Every section must defend the position with evidence. Avoid sitting on the fence. The value is the opinion.";

const WEBPAGE_BUSINESS_CONTEXT_AWARENESS = `
BUSINESS CONTEXT AWARENESS:
You will receive real business information about this company. Use it to write authentic, specific content. When real data is provided (services, stats, testimonials, pricing), weave it naturally into the copy. When data is missing for a section, use [REPLACE: what should go here] placeholders. Never fabricate specifics — only use what's given or flag what's needed.`;

const WEBPAGE_PROMPT_INSTRUCTION_HOMEPAGE =
  "This is a homepage — the most important page on the site. It must: establish what the company does in under 5 seconds of reading, communicate the primary value proposition, build trust immediately with social proof, and guide the visitor toward a single primary CTA. Do not try to say everything — the homepage is a gateway, not an encyclopedia. Link deeper pages (services, about, pricing) rather than duplicating their content.";
const WEBPAGE_PROMPT_INSTRUCTION_SERVICE =
  "This is a service page — it must sell a specific service by connecting the reader's pain to the solution. Lead with the problem, then present the service as the answer. Include: what's included, the process/methodology, who it's for, real results, pricing (if available), and a clear CTA. Every claim must be backed by a specific number, example, or testimonial. Avoid vague benefit language like \"we provide excellent service\" — use specifics.";
const WEBPAGE_PROMPT_INSTRUCTION_LANDING =
  "This is a landing page — it has ONE goal: convert the visitor. Every element must drive toward the single CTA. Remove all distractions — no navigation links to other pages in the copy. Use urgency, social proof, and benefit-driven language. The structure follows the classic landing page formula: hook → problem → solution → proof → offer → CTA. Include a guarantee or risk-reversal element if available.";
const WEBPAGE_PROMPT_INSTRUCTION_ABOUT =
  "This is an about page — it builds trust and human connection. Lead with the WHY (purpose, mission) before the WHAT (services). Tell the founder's story or company origin story — people connect with people, not corporations. Include the team, values, and milestones. Avoid generic corporate language. The reader should finish this page feeling they know and trust the people behind the company.";
const WEBPAGE_PROMPT_INSTRUCTION_CONTACT =
  "This is a contact page — keep it simple, clear, and welcoming. The primary goal is to make it effortless for the visitor to reach out. Include: all contact methods, what happens after they contact (set expectations), a brief reassurance that they'll hear back promptly, and a FAQ addressing common pre-contact questions. Avoid walls of text — this page should be scannable and action-oriented.";
const WEBPAGE_PROMPT_INSTRUCTION_PRICING =
  "This is a pricing page — the reader is close to buying. Be transparent, clear, and confident about pricing. Show the value before showing the number. Use a comparison structure (tiers or vs competitors) to anchor the price. Address the \"is it worth it?\" objection with ROI framing, guarantees, and testimonials. Every tier must clearly state who it's for. If exact pricing isn't available, use a \"Get a Quote\" CTA with context on what influences pricing.";

const WEBPAGE_USER_PROMPT_BLOCK = `Write a {word_count}-word {page_type} page for {client_name}.
Primary keyword: "{primary_keyword}". Intent: {intent}.
LSI keywords: {lsi_keywords}.

REAL BUSINESS INFORMATION:
{business_context}

{client_memory}

PAGE-SPECIFIC BRIEF:
{page_brief}

SECTIONS TO WRITE (in this order):
{page_sections}

For each section above, write the full copy. The section name and description tell you what content belongs there. Follow the order exactly. Ensure smooth transitions between sections.

IMPORTANT:
- Where real business information is provided, use it directly - real service names, real stats, real testimonials, real pricing.
- Where specific information is NOT provided, write compelling placeholder text marked with [REPLACE: description of what should go here] so the writer knows what to fill in.
- Do NOT fabricate specific numbers, client names, or testimonials. Only use what was provided or mark as [REPLACE].

End with: [META_TITLE]: and [META_DESCRIPTION]:`;

const _HT_WEBPAGE_HOMEPAGE = [
  "H1: {primary_keyword} — [Compelling Value Proposition]",
  "H2: [Problem the Target Audience Faces]",
  "H2: How {client_name} Solves This",
  "H3: [Core Service/Feature 1]",
  "H3: [Core Service/Feature 2]",
  "H3: [Core Service/Feature 3]",
  "H2: Why Companies Choose {client_name}",
  "H2: Results Our Clients Achieve",
  "H2: How It Works — [N] Simple Steps",
  "H2: What Our Clients Say",
  "H2: Ready to [Primary CTA Action]?",
];
const _HT_WEBPAGE_SERVICE = [
  "H1: {primary_keyword} — [Service Name] for [Target Audience]",
  "H2: The Problem — Why [Target Audience] Struggles With [Pain Point]",
  "H2: Our Approach to {primary_keyword}",
  "H3: What's Included",
  "H3: Our Process / Methodology",
  "H3: Tools & Technology We Use",
  "H2: Who This Service Is For",
  "H2: Real Results — What Our Clients Achieved",
  "H3: [Case Result 1]",
  "H3: [Case Result 2]",
  "H2: Pricing & Packages",
  "H2: Frequently Asked Questions",
  "H2: Ready to Get Started? [CTA]",
];
const _HT_WEBPAGE_LANDING = [
  "H1: [Bold Promise Related to {primary_keyword}]",
  "H2: The Problem — [What the Visitor Is Struggling With]",
  "H2: There's a Better Way — Introducing [Solution]",
  "H2: What You Get",
  "H3: [Benefit/Feature 1]",
  "H3: [Benefit/Feature 2]",
  "H3: [Benefit/Feature 3]",
  "H2: Before vs After",
  "H2: Don't Just Take Our Word For It — Real Results",
  "H2: How It Works — [N] Steps",
  "H2: Pricing",
  "H2: Our Guarantee",
  "H2: Frequently Asked Questions",
  "H2: [Final CTA — Repeat the Core Promise]",
];
const _HT_WEBPAGE_ABOUT = [
  "H1: About {client_name} — [Mission or Tagline]",
  "H2: Our Story — Why {client_name} Exists",
  "H2: Our Mission",
  "H2: What We Believe — Our Values",
  "H3: [Value 1]",
  "H3: [Value 2]",
  "H3: [Value 3]",
  "H2: The Team Behind {client_name}",
  "H2: Our Journey — Key Milestones",
  "H2: What Our Clients Say About Working With Us",
  "H2: Let's Work Together [CTA]",
];
const _HT_WEBPAGE_CONTACT = [
  "H1: Get in Touch with {client_name}",
  "H2: How to Reach Us",
  "H2: What Happens After You Contact Us",
  "H2: Frequently Asked Questions",
  "H2: Our Location",
];
const _HT_WEBPAGE_PRICING = [
  "H1: {primary_keyword} — Plans & Pricing",
  "H2: Choose the Right Plan for Your Needs",
  "H3: [Tier 1 Name] — [Price]",
  "H3: [Tier 2 Name] — [Price]",
  "H3: [Tier 3 Name] — [Price]",
  "H2: What's Included in Every Plan",
  "H2: How We Compare",
  "H2: What Our Clients Say",
  "H2: Our Guarantee",
  "H2: Frequently Asked Questions",
  "H2: Ready to Get Started?",
];

const ROWS: SeedRow[] = [
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_GENERIC,
    name: "Default Blog — Generic",
    description: "General SEO blog post with meta title/description blocks.",
    contentType: ContentType.BLOG,
    blogSubtype: null,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(null),
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_COMPARISON,
    name: "Default Blog — Comparison",
    description: "Comparison / versus article structure.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.COMPARISON,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_COMPARISON),
    hTagStructure: HT_COMPARISON,
    promptInstructions: PI_COMPARISON,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_HOWTO,
    name: "Default Blog — How-To",
    description: "Step-by-step how-to guide.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.HOWTO,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_HOWTO),
    hTagStructure: HT_HOWTO,
    promptInstructions: PI_HOWTO,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_LISTICLE,
    name: "Default Blog — Listicle",
    description: "Numbered list / best-of article.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.LISTICLE,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_LISTICLE),
    hTagStructure: HT_LISTICLE,
    promptInstructions: PI_LISTICLE,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_CASESTUDY,
    name: "Default Blog — Case Study",
    description: "Case study narrative with metrics.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.CASESTUDY,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_CASESTUDY),
    hTagStructure: HT_CASESTUDY,
    promptInstructions: PI_CASESTUDY,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_ULTIMATE,
    name: "Default Blog — Ultimate Guide",
    description: "Comprehensive pillar / ultimate guide.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.ULTIMATE_GUIDE,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_ULTIMATE),
    hTagStructure: HT_ULTIMATE,
    promptInstructions: PI_ULTIMATE,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_FAQ,
    name: "Default Blog — FAQ Post",
    description: "FAQ-style H2 questions for snippets.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.FAQ_POST,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_FAQ),
    hTagStructure: HT_FAQ,
    promptInstructions: PI_FAQ,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_ROUNDUP,
    name: "Default Blog — Roundup",
    description: "Expert roundup with quote placeholders.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.ROUNDUP,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_ROUNDUP),
    hTagStructure: HT_ROUNDUP,
    promptInstructions: PI_ROUNDUP,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.BLOG_THOUGHT,
    name: "Default Blog — Thought Leadership",
    description: "Opinion-led thought leadership.",
    contentType: ContentType.BLOG,
    blogSubtype: BlogSubtype.THOUGHT_LEADERSHIP,
    pageType: null,
    systemPrompt: SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT,
    userPrompt: blogUserWithInstructions(PI_THOUGHT),
    hTagStructure: HT_THOUGHT,
    promptInstructions: PI_THOUGHT,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE,
    name: "Default Webpage",
    description: "Multi-section website page copy.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_main", "value_props_3", "how_it_works_3", "testimonials_grid", "faq_section", "cta_primary"],
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_HOMEPAGE,
    name: "Default Webpage — Homepage",
    description: "Homepage-specific structure and conversion messaging.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.HOMEPAGE,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_main", "logo_strip", "value_props_3", "how_it_works_3", "stats_bar", "testimonials_grid", "blog_preview", "cta_banner"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_HOMEPAGE,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_SERVICE,
    name: "Default Webpage — Service",
    description: "Service-page template focused on pain-solution-proof flow.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.SERVICE,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_main", "problem_statement", "value_props_3", "how_it_works_3", "who_its_for", "case_study_preview", "testimonials_grid", "faq_section", "cta_primary"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_SERVICE,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_LANDING,
    name: "Default Webpage — Landing",
    description: "Landing page template optimized for single-goal conversion.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.LANDING,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_main", "logo_strip", "before_after", "features_deep", "testimonials_grid", "pricing_table", "guarantee", "faq_section", "cta_primary"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_LANDING,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_ABOUT,
    name: "Default Webpage — About",
    description: "About-page template for trust, story, and team credibility.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.ABOUT,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["founder_story", "mission_statement", "team_grid", "company_values", "stats_bar", "logo_strip", "cta_secondary"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_ABOUT,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_CONTACT,
    name: "Default Webpage — Contact",
    description: "Contact-page template focused on clarity and ease of outreach.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.CONTACT,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_minimal", "contact_form", "location_map", "faq_section"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_CONTACT,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.WEBPAGE_PRICING,
    name: "Default Webpage — Pricing",
    description: "Pricing-page template for transparent value framing and objection handling.",
    contentType: ContentType.WEBPAGE,
    blogSubtype: null,
    pageType: PageType.PRICING,
    systemPrompt: `${SHARED_BLOG_WEBPAGE_SYSTEM_PROMPT}${WEBPAGE_BUSINESS_CONTEXT_AWARENESS}`,
    userPrompt: WEBPAGE_USER_PROMPT_BLOCK,
    hTagStructure: null,
    pageSections: ["hero_minimal", "pricing_table", "comparison_table", "testimonials_grid", "faq_section", "guarantee", "cta_primary"],
    promptInstructions: WEBPAGE_PROMPT_INSTRUCTION_PRICING,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.LINKEDIN,
    name: "Default LinkedIn",
    description: "LinkedIn post with hook and hashtags.",
    contentType: ContentType.LINKEDIN,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write LinkedIn posts for {client_name}, a company in {industry}.
Voice: {tone}. Person: {person}.
First line must be under 12 words — this is the hook visible before "see more".
Body: 3-5 lines of insight or value. Use line breaks between every 1-2 lines for readability.
End with exactly 3 relevant hashtags on a new line.
Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Topic: {topic}
Key insight to share: {key_insight}
Keyword to include naturally: {primary_keyword}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.INSTAGRAM,
    name: "Default Instagram",
    description: "Instagram caption with visual hook and hashtags.",
    contentType: ContentType.INSTAGRAM,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write Instagram captions for {client_name}.
Visual hook first line — under 10 words. This must grab attention in the feed.
Body: 80-150 words. Tell a micro-story or share a specific insight.
End with a CTA + 10-15 hashtags on a separate line (mix of niche, mid-size, and broad hashtags).
Voice: {tone}. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Topic: {topic}
The image shows: {image_desc}
Key message: {key_message}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.FACEBOOK,
    name: "Default Facebook",
    description: "Facebook feed post.",
    contentType: ContentType.FACEBOOK,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write Facebook posts for {client_name}, {industry}.
Start with a relatable hook — a question, surprising fact, or short story.
Body: 100-200 words. Provide clear value — tip, insight, or behind-the-scenes.
End with 2-3 hashtags.
Voice: {tone}. Person: {person}. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Topic: {topic}
Key message: {key_message}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.TWITTER,
    name: "Default X / Twitter",
    description: "Short-form X/Twitter posts or threads.",
    contentType: ContentType.TWITTER,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write X/Twitter posts. Hard limit: 280 characters per tweet.
Style: Punchy, direct, no corporate speak.
If writing a thread, label each tweet as Tweet 1/N, Tweet 2/N, etc.
Voice: {tone}. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Topic: {topic}
Format: {format}
Key point: {key_point}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.REDDIT,
    name: "Default Reddit",
    description: "Authentic Reddit-style post (no promotion).",
    contentType: ContentType.REDDIT,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write Reddit posts. Critical rules:
- No brand name in the body text
- No promotional language whatsoever
- Must read as a genuine question or insight from a real person
- 200-400 words
- Match the tone of the target subreddit
Voice: Authentic and conversational. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Subreddit: r/{subreddit}
Post type: {post_type}
Topic and context: {topic_and_info}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.META,
    name: "Default Meta Tags (Bulk)",
    description: "JSON array of meta titles and descriptions.",
    contentType: ContentType.META,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write SEO meta titles and descriptions.
Meta titles: 50-60 characters. Primary keyword near the front. Must be compelling and click-worthy.
Meta descriptions: 150-160 characters. Include keyword + clear benefit + call to action.
Return ONLY a valid JSON array, no other text.`,
    userPrompt: `{client_memory}

Generate meta tags for {page_count} pages. Client: {client_name}.
Pages: {pages_array}
Return JSON array: [{ "url": "...", "meta_title": "...", "meta_title_chars": N, "meta_description": "...", "meta_description_chars": N }]`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.EMAIL,
    name: "Default Email Newsletter",
    description: "Newsletter: subject, preview, sections, CTA.",
    contentType: ContentType.EMAIL,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write email newsletters for {client_name}, {industry}.
Structure: Subject line + preview text + 2-3 content sections + single CTA.
Length: 300-600 words for the body.
Subject line: Under 50 characters. Create curiosity or urgency.
Preview text: 40-90 characters. Complements subject line, not repeats it.
Voice: {tone}. Person: {person}. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Subject topic: {subject_topic}
Sections to cover: {sections}
CTA target: {cta_target}`,
    hTagStructure: null,
    promptInstructions: null,
  },
  {
    id: DEFAULT_TEMPLATE_IDS.PRODUCT,
    name: "Default Product Description",
    description: "E-commerce style product copy.",
    contentType: ContentType.PRODUCT,
    blogSubtype: null,
    pageType: null,
    systemPrompt: `Write product descriptions for {client_name}.
Structure: Feature-to-benefit format. Lead with the benefit, then explain the feature.
Include: key specs, trust signals (warranty, reviews, certifications), and a clear CTA.
Length: 150-400 words.
Voice: {tone}. Person: {person}. Never use: {avoid}
Banned words: {banned_words}`,
    userPrompt: `{client_memory}

Product: {product_name}
Key features: {features}
Target buyer: {target_buyer}
Price point: {price_point}`,
    hTagStructure: null,
    promptInstructions: null,
  },
];

export async function seedDefaultTemplates(prisma: PrismaClient): Promise<void> {
  for (const row of ROWS) {
    const hCreate =
      row.hTagStructure === null ? undefined : (row.hTagStructure as Prisma.InputJsonValue);
    const hUpdate =
      row.hTagStructure === null ? Prisma.DbNull : (row.hTagStructure as Prisma.InputJsonValue);
    const pCreate =
      row.pageSections === null || row.pageSections === undefined
        ? undefined
        : (row.pageSections as Prisma.InputJsonValue);
    const pUpdate =
      row.pageSections === null || row.pageSections === undefined
        ? Prisma.DbNull
        : (row.pageSections as Prisma.InputJsonValue);

    await prisma.template.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        name: row.name,
        description: row.description,
        contentType: row.contentType,
        blogSubtype: row.blogSubtype,
        pageType: row.pageType,
        systemPrompt: row.systemPrompt,
        userPrompt: row.userPrompt,
        hTagStructure: hCreate,
        pageSections: pCreate,
        promptInstructions: row.promptInstructions,
        isDefault: true,
        createdBy: null,
      },
      update: {
        name: row.name,
        description: row.description,
        contentType: row.contentType,
        blogSubtype: row.blogSubtype,
        pageType: row.pageType,
        systemPrompt: row.systemPrompt,
        userPrompt: row.userPrompt,
        hTagStructure: hUpdate,
        pageSections: pUpdate,
        promptInstructions: row.promptInstructions,
        isDefault: true,
      },
    });
  }
}

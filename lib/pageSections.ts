import type { PageType } from "@prisma/client";

export type PageSectionMeta = {
  key: string;
  description: string;
  bestFor?: string;
};

export type PageSectionCategory = {
  id: string;
  title: string;
  keys: string[];
};

export const PAGE_SECTIONS: Record<string, PageSectionMeta> = {
  hero_main: { key: "hero_main", description: "Main hero: H1 headline + subheadline + primary CTA button", bestFor: "Most pages" },
  hero_video: { key: "hero_video", description: "Hero with video background or inline explainer video", bestFor: "SaaS/product demos" },
  hero_minimal: { key: "hero_minimal", description: "Clean, text-only hero. No image.", bestFor: "Contact/pricing pages" },
  hero_split: { key: "hero_split", description: "Split hero with copy on one side and media/form on the other", bestFor: "Service and landing pages" },
  hero_search: { key: "hero_search", description: "Hero with search input for directory/help center flows", bestFor: "Resource hubs" },
  logo_strip: { key: "logo_strip", description: "Client/partner logos — trusted-by strip", bestFor: "Early trust building" },
  testimonials_grid: { key: "testimonials_grid", description: "3-6 testimonials in grid layout", bestFor: "Proof-heavy pages" },
  testimonials_slider: { key: "testimonials_slider", description: "Rotating testimonial carousel", bestFor: "Long-form pages" },
  case_study_preview: { key: "case_study_preview", description: "2-3 mini case studies with outcomes", bestFor: "Service pages" },
  stats_bar: { key: "stats_bar", description: "3-5 key numbers (clients, years, outcomes)", bestFor: "Homepage/about pages" },
  awards_badges: { key: "awards_badges", description: "Awards, certifications, and recognitions row", bestFor: "Authority signals" },
  media_mentions: { key: "media_mentions", description: "As featured in / press logos and links", bestFor: "Brand authority" },
  star_ratings: { key: "star_ratings", description: "Average rating and review volume highlights", bestFor: "Local/services" },
  review_feed: { key: "review_feed", description: "Live or curated review snippets feed", bestFor: "Local businesses" },
  client_count: { key: "client_count", description: "Prominent total clients/customers served metric", bestFor: "Scale credibility" },
  value_props_3: { key: "value_props_3", description: "Three columns: icon + heading + 2-sentence benefit", bestFor: "Top-level messaging" },
  value_props_6: { key: "value_props_6", description: "Six compact value propositions", bestFor: "Feature-rich offers" },
  features_list: { key: "features_list", description: "Bulleted or icon-led list of features", bestFor: "Product summaries" },
  features_deep: { key: "features_deep", description: "Each feature with visual + headline + paragraph", bestFor: "Product/service detail" },
  benefits_split: { key: "benefits_split", description: "Two-column benefits by audience/use case", bestFor: "Multi-audience pages" },
  before_after: { key: "before_after", description: "Two-column contrast: Before vs After", bestFor: "Transformation offers" },
  comparison_table: { key: "comparison_table", description: "Us vs competitor vs alternative comparison", bestFor: "Decision-stage visitors" },
  usp_callout: { key: "usp_callout", description: "Single standout differentiator section", bestFor: "Landing pages" },
  how_it_works_3: { key: "how_it_works_3", description: "3-step numbered process", bestFor: "Simple service journeys" },
  how_it_works_5: { key: "how_it_works_5", description: "5-step process with more detail", bestFor: "Complex onboarding" },
  timeline: { key: "timeline", description: "Chronological timeline of process or milestones", bestFor: "Project engagements" },
  process_visual: { key: "process_visual", description: "Diagram-style process walkthrough", bestFor: "Technical services" },
  onboarding_steps: { key: "onboarding_steps", description: "What happens right after signup/contact", bestFor: "SaaS and agencies" },
  who_its_for: { key: "who_its_for", description: "3-4 ideal customer/audience profiles", bestFor: "Qualification pages" },
  industries_served: { key: "industries_served", description: "Industry-specific expertise list", bestFor: "B2B services" },
  use_cases: { key: "use_cases", description: "Practical use-case cards or scenarios", bestFor: "Product/service adoption" },
  persona_tabs: { key: "persona_tabs", description: "Tabbed messaging for different personas", bestFor: "Multiple buyer types" },
  problem_statement: { key: "problem_statement", description: "Direct statement of the visitor's problem", bestFor: "Pain-aware visitors" },
  not_for_section: { key: "not_for_section", description: "Who this offer is not for", bestFor: "Pre-qualifying leads" },
  pricing_table: { key: "pricing_table", description: "2-4 pricing tiers in columns", bestFor: "Pricing/landing pages" },
  pricing_simple: { key: "pricing_simple", description: "Single price or starting-from pricing", bestFor: "Simple offers" },
  pricing_cta: { key: "pricing_cta", description: "Pricing-focused CTA block", bestFor: "Bottom-of-funnel" },
  guarantee: { key: "guarantee", description: "Money-back or satisfaction guarantee", bestFor: "Reducing purchase risk" },
  roi_calculator: { key: "roi_calculator", description: "ROI explanation/calculator prompt section", bestFor: "Commercial pages" },
  payment_options: { key: "payment_options", description: "Payment plans and accepted methods", bestFor: "Pricing clarity" },
  cta_primary: { key: "cta_primary", description: "Main conversion block: headline + CTA button", bestFor: "Primary action" },
  cta_secondary: { key: "cta_secondary", description: "Mid-page softer CTA", bestFor: "Low-friction engagement" },
  cta_banner: { key: "cta_banner", description: "Full-width banner CTA", bestFor: "Scroll breakpoints" },
  cta_sticky: { key: "cta_sticky", description: "Persistent sticky CTA strip", bestFor: "Long pages" },
  cta_exit: { key: "cta_exit", description: "Exit-intent style final CTA message", bestFor: "Last-chance conversions" },
  newsletter_signup: { key: "newsletter_signup", description: "Email capture with value proposition", bestFor: "Audience building" },
  lead_magnet: { key: "lead_magnet", description: "Free asset/guide offer block", bestFor: "Lead generation" },
  book_call: { key: "book_call", description: "Book a free call section", bestFor: "Consultative sales" },
  free_trial: { key: "free_trial", description: "Free trial CTA and framing", bestFor: "SaaS offers" },
  contact_form: { key: "contact_form", description: "Standard contact form section", bestFor: "Contact pages" },
  quote_form: { key: "quote_form", description: "Request-a-quote form section", bestFor: "Service inquiries" },
  founder_story: { key: "founder_story", description: "Founder backstory", bestFor: "About pages" },
  team_grid: { key: "team_grid", description: "Team photos + names + titles", bestFor: "Trust and credibility" },
  team_single: { key: "team_single", description: "Single featured expert/team member", bestFor: "Founder-led brands" },
  company_values: { key: "company_values", description: "3-5 values with descriptions", bestFor: "Culture pages" },
  company_history: { key: "company_history", description: "Company timeline/history narrative", bestFor: "About pages" },
  mission_statement: { key: "mission_statement", description: "Mission/purpose statement section", bestFor: "About/homepage" },
  culture_section: { key: "culture_section", description: "Inside look at team culture", bestFor: "Recruiting and brand trust" },
  blog_preview: { key: "blog_preview", description: "Latest blog post preview cards", bestFor: "Homepage resources" },
  resource_grid: { key: "resource_grid", description: "Guides/checklists/resources grid", bestFor: "Content hubs" },
  faq_section: { key: "faq_section", description: "Accordion FAQ with common objections", bestFor: "Most conversion pages" },
  glossary_snippet: { key: "glossary_snippet", description: "Key term definitions preview", bestFor: "Education-first pages" },
  video_embed: { key: "video_embed", description: "Explainer/demo video embed", bestFor: "Product/service walkthrough" },
  podcast_embed: { key: "podcast_embed", description: "Embedded podcast episode section", bestFor: "Thought leadership" },
  location_map: { key: "location_map", description: "Map embed with address details", bestFor: "Local/contact pages" },
  service_areas: { key: "service_areas", description: "Cities/regions served list", bestFor: "Local SEO pages" },
  local_stats: { key: "local_stats", description: "Location-specific stats or coverage numbers", bestFor: "Local trust" },
  location_pages_cta: { key: "location_pages_cta", description: "CTA to browse location-specific pages", bestFor: "Multi-location sites" },
  integrations: { key: "integrations", description: "Tools/platforms integration logos", bestFor: "SaaS ecosystem fit" },
  tech_stack: { key: "tech_stack", description: "Technologies and stack details", bestFor: "Technical buyers" },
  partner_logos: { key: "partner_logos", description: "Strategic partner and vendor logos", bestFor: "Enterprise trust" },
  security_trust: { key: "security_trust", description: "Security/compliance trust signals", bestFor: "Risk-sensitive industries" },
  accessibility: { key: "accessibility", description: "Accessibility commitments and support", bestFor: "Public and enterprise orgs" },
  language_options: { key: "language_options", description: "Supported languages/locales section", bestFor: "Global audiences" },
  app_download: { key: "app_download", description: "App store download CTA section", bestFor: "Mobile products" },
  product_demo: { key: "product_demo", description: "Request/watch demo section", bestFor: "B2B software" },
  comparison_vs: { key: "comparison_vs", description: "Dedicated versus-competitor comparison block", bestFor: "Switcher audiences" },
  refund_policy: { key: "refund_policy", description: "Refund and cancellation policy summary", bestFor: "Pricing and checkout pages" },
};

export const DEFAULT_PAGE_SECTIONS: Record<PageType, string[]> = {
  HOMEPAGE: [
    "hero_main",
    "logo_strip",
    "value_props_3",
    "how_it_works_3",
    "stats_bar",
    "testimonials_grid",
    "blog_preview",
    "cta_banner",
  ],
  SERVICE: [
    "hero_main",
    "problem_statement",
    "value_props_3",
    "how_it_works_3",
    "who_its_for",
    "case_study_preview",
    "testimonials_grid",
    "faq_section",
    "cta_primary",
  ],
  LANDING: [
    "hero_main",
    "logo_strip",
    "before_after",
    "features_deep",
    "testimonials_grid",
    "pricing_table",
    "guarantee",
    "faq_section",
    "cta_primary",
  ],
  ABOUT: [
    "founder_story",
    "mission_statement",
    "team_grid",
    "company_values",
    "stats_bar",
    "logo_strip",
    "cta_secondary",
  ],
  CONTACT: ["hero_minimal", "contact_form", "location_map", "faq_section"],
  PRICING: [
    "hero_minimal",
    "pricing_table",
    "comparison_table",
    "testimonials_grid",
    "faq_section",
    "guarantee",
    "cta_primary",
  ],
};

export const PAGE_SECTION_CATEGORIES: PageSectionCategory[] = [
  { id: "A", title: "A - Hero & Opening", keys: ["hero_main", "hero_video", "hero_minimal", "hero_split", "hero_search"] },
  {
    id: "B",
    title: "B - Trust & Social Proof",
    keys: [
      "logo_strip",
      "testimonials_grid",
      "testimonials_slider",
      "case_study_preview",
      "stats_bar",
      "awards_badges",
      "media_mentions",
      "star_ratings",
      "review_feed",
      "client_count",
    ],
  },
  {
    id: "C",
    title: "C - Value & Features",
    keys: [
      "value_props_3",
      "value_props_6",
      "features_list",
      "features_deep",
      "benefits_split",
      "before_after",
      "comparison_table",
      "usp_callout",
    ],
  },
  { id: "D", title: "D - Process & How-It-Works", keys: ["how_it_works_3", "how_it_works_5", "timeline", "process_visual", "onboarding_steps"] },
  {
    id: "E",
    title: "E - Audience & Industry",
    keys: ["who_its_for", "industries_served", "use_cases", "persona_tabs", "problem_statement", "not_for_section"],
  },
  {
    id: "F",
    title: "F - Pricing & Commercial",
    keys: ["pricing_table", "pricing_simple", "pricing_cta", "guarantee", "roi_calculator", "payment_options"],
  },
  {
    id: "G",
    title: "G - CTA & Conversion",
    keys: [
      "cta_primary",
      "cta_secondary",
      "cta_banner",
      "cta_sticky",
      "cta_exit",
      "newsletter_signup",
      "lead_magnet",
      "book_call",
      "free_trial",
      "contact_form",
      "quote_form",
    ],
  },
  {
    id: "H",
    title: "H - About & Team",
    keys: ["founder_story", "team_grid", "team_single", "company_values", "company_history", "mission_statement", "culture_section"],
  },
  {
    id: "I",
    title: "I - Content & Resources",
    keys: ["blog_preview", "resource_grid", "faq_section", "glossary_snippet", "video_embed", "podcast_embed"],
  },
  { id: "J", title: "J - Location & Local", keys: ["location_map", "service_areas", "local_stats", "location_pages_cta"] },
  {
    id: "K",
    title: "K - Speciality",
    keys: [
      "integrations",
      "tech_stack",
      "partner_logos",
      "security_trust",
      "accessibility",
      "language_options",
      "app_download",
      "product_demo",
      "comparison_vs",
      "refund_policy",
    ],
  },
];

export function formatPageSectionsList(keys: string[]): string {
  return keys
    .map((k) => {
      const desc = PAGE_SECTIONS[k]?.description ?? k;
      return `- ${k}: ${desc}`;
    })
    .join("\n");
}

export function formatPageSectionsForPrompt(keys: string[]): string {
  return keys
    .map((k, i) => `${i + 1}. ${k} — ${PAGE_SECTIONS[k]?.description ?? k}`)
    .join("\n");
}

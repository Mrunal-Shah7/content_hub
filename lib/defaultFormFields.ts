import type { BlogSubtype, ContentType, PageType } from "@prisma/client";
import type { FormFieldDefinition } from "@/types";

const BLOG_BASE: FormFieldDefinition[] = [
  {
    key: "primary_keyword",
    label: "Primary Keyword",
    type: "text",
    required: true,
    placeholder: "Enter target keyword",
  },
  {
    key: "lsi_keywords",
    label: "LSI Keywords",
    type: "tags",
    required: false,
    placeholder: "Add semantic keywords",
  },
  {
    key: "paa_questions",
    label: "People Also Ask Questions",
    type: "tags",
    required: false,
    placeholder: "Add PAA questions",
  },
  {
    key: "word_count_target",
    label: "Target Word Count",
    type: "number",
    required: false,
    defaultValue: 2000,
    placeholder: "2000",
  },
];

export function getDefaultFormFields(
  contentType: ContentType,
  blogSubtype?: BlogSubtype | null,
  pageType?: PageType | null,
): FormFieldDefinition[] {
  void pageType;
  switch (contentType) {
    case "BLOG": {
      const base = [...BLOG_BASE];
      if (blogSubtype === "LISTICLE") {
        base.push(
          {
            key: "list_count",
            label: "Number of Items",
            type: "number",
            required: false,
            defaultValue: 10,
            placeholder: "10",
          },
          {
            key: "featured_product",
            label: "Featured Product (optional)",
            type: "text",
            required: false,
            placeholder: "Product to highlight",
          },
        );
      }
      if (blogSubtype === "COMPARISON") {
        base.push(
          {
            key: "option_a",
            label: "Option A",
            type: "text",
            required: false,
            placeholder: "First option being compared",
          },
          {
            key: "option_b",
            label: "Option B",
            type: "text",
            required: false,
            placeholder: "Second option being compared",
          },
        );
      }
      return base;
    }
    case "WEBPAGE":
      return [
        {
          key: "primary_keyword",
          label: "Primary Keyword",
          type: "text",
          required: true,
          placeholder: "Enter target keyword",
        },
        {
          key: "word_count_target",
          label: "Target Word Count",
          type: "number",
          required: false,
          defaultValue: 1000,
          placeholder: "1000",
        },
        {
          key: "lsi_keywords",
          label: "LSI Keywords",
          type: "tags",
          required: false,
          placeholder: "Add semantic keywords",
        },
        {
          key: "page_brief",
          label: "Page-Specific Brief",
          type: "textarea",
          required: false,
          placeholder:
            "Provide specific information for THIS page. For a service page: describe the service in detail, include real results, pricing, process. For an about page: founder story, company history, team details. For pricing: exact tier breakdowns, features per tier. The more detail you provide, the more specific and accurate the generated content will be.",
        },
      ];
    case "LINKEDIN":
      return [
        {
          key: "topic",
          label: "Topic",
          type: "text",
          required: true,
          placeholder: "What is this post about?",
        },
        {
          key: "key_insight",
          label: "Key Insight",
          type: "textarea",
          required: true,
          placeholder: "The main insight or value to share",
        },
        {
          key: "primary_keyword",
          label: "Keyword",
          type: "text",
          required: true,
          placeholder: "Keyword to include naturally",
        },
      ];
    case "INSTAGRAM":
      return [
        { key: "topic", label: "Topic", type: "text", required: true, placeholder: "Post topic" },
        {
          key: "image_desc",
          label: "Image Description",
          type: "textarea",
          required: true,
          placeholder: "What does the image show?",
        },
        {
          key: "key_message",
          label: "Key Message",
          type: "textarea",
          required: true,
          placeholder: "Core message for the caption",
        },
      ];
    case "FACEBOOK":
      return [
        { key: "topic", label: "Topic", type: "text", required: true, placeholder: "Post topic" },
        {
          key: "key_message",
          label: "Key Message",
          type: "textarea",
          required: true,
          placeholder: "Main message or value to share",
        },
      ];
    case "TWITTER":
      return [
        { key: "topic", label: "Topic", type: "text", required: true, placeholder: "Tweet topic" },
        {
          key: "format",
          label: "Format",
          type: "select",
          required: true,
          defaultValue: "single",
          options: ["single", "thread"],
        },
        {
          key: "key_point",
          label: "Key Point",
          type: "textarea",
          required: true,
          placeholder: "The main point to make",
        },
      ];
    case "REDDIT":
      return [
        {
          key: "subreddit",
          label: "Target Subreddit",
          type: "text",
          required: true,
          placeholder: "e.g., smallbusiness",
        },
        {
          key: "post_type",
          label: "Post Type",
          type: "select",
          required: true,
          defaultValue: "insight",
          options: ["question", "insight", "howto"],
        },
        {
          key: "topic_and_info",
          label: "Topic & Context",
          type: "textarea",
          required: true,
          placeholder: "Topic details and background info",
        },
      ];
    case "EMAIL":
      return [
        {
          key: "subject_topic",
          label: "Subject Topic",
          type: "text",
          required: true,
          placeholder: "What is this newsletter about?",
        },
        {
          key: "sections",
          label: "Sections to Cover",
          type: "tags",
          required: false,
          placeholder: "Add section topics (e.g., 'Industry news', 'Tips', 'Product update')",
        },
        {
          key: "cta_target",
          label: "CTA Target",
          type: "text",
          required: false,
          placeholder: "URL or action (e.g., 'Book a free consultation')",
        },
        {
          key: "tone_override",
          label: "Tone Override",
          type: "select",
          required: false,
          defaultValue: "brand default",
          options: ["brand default", "urgent", "casual", "formal", "educational"],
        },
      ];
    case "PRODUCT":
      return [
        {
          key: "product_name",
          label: "Product Name",
          type: "text",
          required: true,
          placeholder: "Name of the product",
        },
        {
          key: "features",
          label: "Key Features",
          type: "tags",
          required: false,
          placeholder: "Add features (e.g., '256GB SSD', 'Real-time sync', '24/7 support')",
        },
        {
          key: "target_buyer",
          label: "Target Buyer",
          type: "text",
          required: false,
          placeholder: "Who is this product for?",
        },
        {
          key: "price_point",
          label: "Price Point",
          type: "text",
          required: false,
          placeholder: "e.g., $49/month, $299 one-time",
        },
        {
          key: "product_category",
          label: "Product Category",
          type: "select",
          required: false,
          options: ["SaaS", "Physical Product", "Digital Download", "Service", "Course", "Subscription"],
        },
        {
          key: "trust_signals",
          label: "Trust Signals",
          type: "tags",
          required: false,
          placeholder: "Add trust signals (e.g., '30-day money-back guarantee')",
        },
      ];
    case "META":
      return [
        {
          key: "pages_json",
          label: "Pages (JSON)",
          type: "textarea",
          required: true,
          placeholder: '[{ "url": "/about", "page_type": "about", "primary_keyword": "about us" }]',
        },
      ];
    default:
      return [];
  }
}

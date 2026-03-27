import { BlogSubtype } from "@prisma/client";

const YEAR = new Date().getFullYear().toString();

export type StructureBrief = {
  primaryKeyword?: string;
  paaQuestions?: string[];
  hTagOutline?: string[] | null;
  listCount?: number;
};

function kw(brief: StructureBrief): string {
  return brief.primaryKeyword?.trim() || "{primary_keyword}";
}

/** Default H-tag outline for a blog subtype, with optional overrides from the content brief. */
export function getStructureForType(
  subtype: string | null,
  brief: StructureBrief,
): string[] {
  if (brief.hTagOutline && Array.isArray(brief.hTagOutline) && brief.hTagOutline.length > 0) {
    return brief.hTagOutline.map((line) => interpolateLine(line, brief));
  }

  const k = kw(brief);
  const n = brief.listCount ?? 10;

  switch (subtype as BlogSubtype | null) {
    case BlogSubtype.COMPARISON:
      return [
        `H1: ${k} — Full Comparison [${YEAR}]`,
        "H2: Quick Verdict",
        "H2: What Is [Option A]?",
        "H2: What Is [Option B]?",
        "H2: Side-by-Side Feature Comparison",
        "H3: Pricing",
        "H3: Core Features",
        "H3: Ease of Use",
        "H3: Support",
        "H3: Integrations",
        "H2: When to Choose [Option A]",
        "H2: When to Choose [Option B]",
        "H2: What Real Users Say",
        "H2: FAQs",
        "H2: Final Verdict",
      ];
    case BlogSubtype.HOWTO:
      return [
        `H1: How to ${k}: Step-by-Step Guide`,
        "H2: What You'll Need",
        "H2: How Long Does This Take?",
        "H2: Step 1 — [Action]",
        "H2: Step 2 — [Action]",
        "H2: Step 3 — [Action]",
        "H2: Step 4 — [Action]",
        "H2: Step 5 — [Action]",
        "H2: Common Mistakes to Avoid",
        "H2: Measuring Success",
        "H2: FAQs",
        "H2: Next Steps",
      ];
    case BlogSubtype.LISTICLE: {
      const items: string[] = [
        `H1: [${n}] Best ${k} in [${YEAR}]`,
        "H2: How We Selected These",
      ];
      for (let i = 1; i <= n; i++) {
        items.push(`H2: ${i}. [Item] — [Benefit]`);
      }
      items.push("H2: How to Choose", "H2: FAQs", "H2: Final Thoughts");
      return items;
    }
    case BlogSubtype.CASESTUDY:
      return [
        `H1: How [Company] Achieved [Result] with ${k}`,
        "H2: The Challenge",
        "H2: The Goal",
        "H2: The Approach",
        "H3: Step 1",
        "H3: Step 2",
        "H3: Step 3",
        "H2: The Results",
        "H3: Key Metric 1",
        "H3: Key Metric 2",
        "H2: What Made the Difference",
        "H2: How to Apply This",
        "H2: FAQs",
      ];
    case BlogSubtype.ULTIMATE_GUIDE:
      return [
        `H1: The Ultimate Guide to ${k} [${YEAR}]`,
        `H2: What Is ${k}?`,
        `H2: Why It Matters in [${YEAR}]`,
        "H2: Core Concepts",
        "H3: Concept 1",
        "H3: Concept 2",
        "H3: Concept 3",
        "H2: How It Works",
        "H2: Common Approaches",
        "H2: Best Practices",
        "H2: Common Mistakes",
        "H2: Tools and Resources",
        "H2: Real-World Examples",
        "H2: FAQs",
        "H2: Action Plan",
      ];
    case BlogSubtype.FAQ_POST: {
      const paa = (brief.paaQuestions ?? []).filter(Boolean).slice(0, 12);
      const questions = paa.length ? paa.map((q) => `H2: ${q}`) : ["H2: [Question 1]", "H2: [Question 2]", "H2: [Question 3]"];
      return [`H1: ${k} — Common Questions Answered`, "H2: Quick Answers", ...questions, "H2: Still Have Questions?"];
    }
    case BlogSubtype.ROUNDUP:
      return [
        `H1: [N] Experts on ${k}`,
        "H2: Why We Asked These Experts",
        "H2: The Question We Asked",
        "H2: [Expert 1]",
        "H2: [Expert 2]",
        "H2: [Expert 3]",
        "H2: [Expert 4]",
        "H2: [Expert 5]",
        "H2: Key Themes",
        "H2: Our Take",
        "H2: FAQs",
      ];
    case BlogSubtype.THOUGHT_LEADERSHIP:
      return [
        `H1: [Bold Claim About ${k}]`,
        "H2: The Conventional Wisdom (And Why It's Wrong)",
        "H2: What's Actually Happening",
        "H2: Why Most People Miss This",
        "H2: What This Means for [Audience]",
        "H2: Practical Implications",
        "H2: What to Do Differently",
        "H2: FAQs",
      ];
    default:
      return [
        `H1: ${k}`,
        "H2: Introduction",
        "H2: [Key Topic 1]",
        "H2: [Key Topic 2]",
        "H2: [Key Topic 3]",
        "H2: FAQs",
        "H2: Conclusion",
      ];
  }
}

function interpolateLine(line: string, brief: StructureBrief): string {
  const k = kw(brief);
  return line.replace(/\{primary_keyword\}/gi, k);
}

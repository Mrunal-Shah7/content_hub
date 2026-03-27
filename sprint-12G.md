# Sprint 12G — Rich Content Block Structure for Blog Templates

## Sprint Goal

Replace the heading-only structure system for blog templates with a rich content block system. Blog structures are no longer just a list of H1/H2/H3 tags — they are a full content skeleton built from 10 block types: Headings (H1, H2, H3), Paragraphs, Images (with alt text), CTAs, Lists (bullet and numbered), Tables, FAQs, Internal Links, and Meta Title & Description. Each block has a type-specific description field where the writer specifies exactly what that block should contain. All 9 default blog templates are rebuilt with a mix of these blocks to produce richer, more structured content. The structure editor in Step 4 of the generation form is updated to support adding, removing, reordering, and annotating all block types. The prompt assembler formats the block structure into explicit instructions that Claude follows precisely.

By the end of this sprint, writers build full content skeletons (not just heading outlines), Claude generates content with tables, lists, images, CTAs, and FAQs exactly where specified, and the default templates produce publication-ready blog structures out of the box.

---

## Existing System Context

This project is an internal SEO Content Automation Platform built with:

- **Framework**: Next.js 16 (App Router), TypeScript
- **UI**: HeroUI (primary), shadcn/ui (fallback only), Tailwind CSS
- **Database**: Local PostgreSQL with Prisma ORM
- **Auth**: Session-based with iron-session. Roles: ADMIN (full access), WRITER (assigned clients only)
- **AI**: `@anthropic-ai/sdk`. Models: `claude-sonnet-4-6`, `claude-haiku-4-5-20251001`

**What already exists from Sprints 1–12F:**
- Blog templates with `hTagStructure` (JSON) — currently stores annotated heading arrays
- Annotated H-tag editor in Step 4 of generation form with per-heading notes
- Template model stores `hTagStructure` as JSON
- `lib/promptAssembler.ts` formats `{structure}` from heading annotations
- `lib/blogStructure.ts` has `getStructureForType()` returning structures for each subtype
- 9 default blog templates seeded (1 generic + 8 subtypes)
- WEBPAGE templates use page sections (separate system, unaffected by this sprint)

**What this sprint changes:**
- `hTagStructure` JSON format changes from annotated headings to `ContentBlock[]` (richer structure)
- The structure editor becomes a block editor supporting 10 block types
- All 9 blog templates are re-seeded with mixed block structures
- `getStructureForType()` returns `ContentBlock[]`
- Prompt assembler formats blocks into explicit Claude instructions

---

## Task 1: Define Content Block Types

Define the `ContentBlock` type system in `types/index.ts`.

```typescript
type BlockType = 
  | 'heading'
  | 'paragraph'
  | 'image'
  | 'cta'
  | 'list'
  | 'table'
  | 'faq'
  | 'internal_links'
  | 'meta'

interface ContentBlock {
  id: string
  type: BlockType
  headingLevel?: 'H1' | 'H2' | 'H3'
  headingText?: string
  description: string
  altText?: string
  listType?: 'bullet' | 'numbered'
  note?: string
}
```

**Block type purposes and writer inputs:**

| Block Type | Icon | What the Writer Provides |
|---|---|---|
| heading | 📑 | Heading level (H1/H2/H3) + heading text + optional note |
| paragraph | 📝 | Description of what this paragraph should cover |
| image | 🖼️ | Description of the image + alt text |
| cta | 🔗 | Action text, target URL/action, value proposition |
| list | 📋 | Bullet or numbered + description of items |
| table | 📊 | Column names, row descriptions, formatting notes |
| faq | ❓ | Number of questions, topic focus, or specific questions |
| internal_links | 🔗 | Which pages to link to and where in the content |
| meta | 🏷️ | Instructions for meta title and description (always last) |

---

## Task 2: Update Blog Structure Module

Rewrite `lib/blogStructure.ts` to return `ContentBlock[]` for all blog subtypes.

**Updated function signature:**
```typescript
function getStructureForType(subtype: string | null, brief: { 
  primaryKeyword?: string, 
  paaQuestions?: string[], 
  hTagOutline?: ContentBlock[] | null, 
  listCount?: number 
}): ContentBlock[]
```

**Logic:**
1. If `brief.hTagOutline` is a non-empty `ContentBlock[]` array, return it directly
2. Otherwise, return the default block structure for the subtype
3. If subtype is null or unrecognized, return the generic blog structure

### Default Block Structures

**Generic Blog (no subtype):**
```json
[
  { "type": "heading", "headingLevel": "H1", "headingText": "{primary_keyword}", "description": "" },
  { "type": "paragraph", "description": "Opening — hook the reader with a specific problem, surprising stat, or bold claim related to {primary_keyword}. Set up what the reader will learn." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Introduction", "description": "" },
  { "type": "paragraph", "description": "Context-setting paragraph — why this topic matters now. Include a specific stat or trend." },
  { "type": "heading", "headingLevel": "H2", "headingText": "[Key Topic 1]", "description": "" },
  { "type": "paragraph", "description": "Main explanation of the first key topic. Include a real-world example." },
  { "type": "image", "description": "Relevant visual for key topic 1", "altText": "{primary_keyword} — [topic 1 visual]" },
  { "type": "heading", "headingLevel": "H2", "headingText": "[Key Topic 2]", "description": "" },
  { "type": "paragraph", "description": "Main explanation of the second key topic." },
  { "type": "list", "listType": "bullet", "description": "Key points or takeaways for topic 2 — 4-5 items" },
  { "type": "heading", "headingLevel": "H2", "headingText": "[Key Topic 3]", "description": "" },
  { "type": "paragraph", "description": "Main explanation of the third key topic." },
  { "type": "internal_links", "description": "Link to 2-3 related blog posts or service pages naturally." },
  { "type": "faq", "description": "5 FAQs about {primary_keyword}. Answer each in 2-3 sentences." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Conclusion", "description": "" },
  { "type": "paragraph", "description": "Summarize key takeaways. Restate the main value." },
  { "type": "cta", "description": "Primary CTA relevant to the topic. Clear action + benefit." },
  { "type": "meta", "description": "Meta title: 50-60 chars, {primary_keyword} first. Meta description: 150-160 chars, keyword + benefit + CTA." }
]
```

**Comparison Blog (COMPARISON):**
```json
[
  { "type": "heading", "headingLevel": "H1", "headingText": "{primary_keyword} — Full Comparison [Year]", "description": "" },
  { "type": "paragraph", "description": "Opening — acknowledge the reader is evaluating options. State what this comparison covers and the quick verdict." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Quick Verdict", "description": "" },
  { "type": "paragraph", "description": "Upfront recommendation — 'Choose A if... Choose B if...' Keep under 100 words." },
  { "type": "heading", "headingLevel": "H2", "headingText": "What Is [Option A]?", "description": "" },
  { "type": "paragraph", "description": "Brief overview of Option A — what it is, who it is for, key strength. 100-150 words." },
  { "type": "heading", "headingLevel": "H2", "headingText": "What Is [Option B]?", "description": "" },
  { "type": "paragraph", "description": "Brief overview of Option B — same structure. 100-150 words." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Side-by-Side Feature Comparison", "description": "" },
  { "type": "table", "description": "Comparison table. Columns: Feature, [Option A], [Option B], Winner. Rows: Pricing, Core features, Ease of use, Customer support, Integrations, Scalability. Bold the winner in each row." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Pricing Compared", "description": "" },
  { "type": "paragraph", "description": "Detailed pricing breakdown for both options." },
  { "type": "table", "description": "Pricing table. Columns: Plan/Tier, [Option A] Price, [Option B] Price. Include all tiers." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Core Features Compared", "description": "" },
  { "type": "paragraph", "description": "Deep dive into most important features." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Ease of Use", "description": "" },
  { "type": "paragraph", "description": "Compare user experience, learning curve, interface quality." },
  { "type": "heading", "headingLevel": "H2", "headingText": "When to Choose [Option A]", "description": "" },
  { "type": "list", "listType": "bullet", "description": "4-5 specific scenarios where Option A is better. Be concrete." },
  { "type": "heading", "headingLevel": "H2", "headingText": "When to Choose [Option B]", "description": "" },
  { "type": "list", "listType": "bullet", "description": "4-5 specific scenarios where Option B is better." },
  { "type": "heading", "headingLevel": "H2", "headingText": "What Real Users Say", "description": "" },
  { "type": "paragraph", "description": "Summary of user reviews and sentiment for both." },
  { "type": "image", "description": "User rating comparison visual", "altText": "{primary_keyword} user ratings comparison" },
  { "type": "faq", "description": "6-8 FAQs about choosing between the two — pricing, migration, switching questions." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Final Verdict", "description": "" },
  { "type": "paragraph", "description": "Conditional recommendation — honest, not salesy." },
  { "type": "cta", "description": "CTA — 'Try [Winner] free' or 'Get a personalized recommendation'." },
  { "type": "internal_links", "description": "Link to detailed review pages for each option and related comparisons." },
  { "type": "meta", "description": "Meta title: 50-60 chars, include both option names. Meta description: 150-160 chars, key differentiator." }
]
```

**How-To Guide (HOWTO):**
```json
[
  { "type": "heading", "headingLevel": "H1", "headingText": "How to {primary_keyword}: Step-by-Step Guide", "description": "" },
  { "type": "paragraph", "description": "Opening — state the end result the reader achieves. Include time estimate and difficulty level." },
  { "type": "heading", "headingLevel": "H2", "headingText": "What You'll Need Before Starting", "description": "" },
  { "type": "list", "listType": "bullet", "description": "Prerequisites — tools, accounts, knowledge, or resources needed." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Step 1 — [First Action]", "description": "" },
  { "type": "paragraph", "description": "What to do, why it matters, one concrete example done correctly." },
  { "type": "image", "description": "Screenshot or visual showing Step 1", "altText": "{primary_keyword} step 1" },
  { "type": "heading", "headingLevel": "H2", "headingText": "Step 2 — [Second Action]", "description": "" },
  { "type": "paragraph", "description": "What to do, why it matters, one concrete example." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Step 3 — [Third Action]", "description": "" },
  { "type": "paragraph", "description": "What to do, why it matters." },
  { "type": "list", "listType": "numbered", "description": "Sub-steps if this action is complex — 3-5 sub-steps." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Step 4 — [Fourth Action]", "description": "" },
  { "type": "paragraph", "description": "What to do, why it matters." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Step 5 — [Fifth Action]", "description": "" },
  { "type": "paragraph", "description": "What to do, why it matters." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Common Mistakes to Avoid", "description": "" },
  { "type": "list", "listType": "numbered", "description": "5 common mistakes with what to do instead for each." },
  { "type": "heading", "headingLevel": "H2", "headingText": "How to Know It's Working", "description": "" },
  { "type": "table", "description": "Success metrics table. Columns: Metric, Target, Timeline, How to Measure. 3-5 rows." },
  { "type": "faq", "description": "5 FAQs beginners ask about {primary_keyword}." },
  { "type": "heading", "headingLevel": "H2", "headingText": "Next Steps", "description": "" },
  { "type": "paragraph", "description": "What to do after completing these steps. Link to advanced guides." },
  { "type": "cta", "description": "CTA offering help, a tool, or service related to {primary_keyword}." },
  { "type": "internal_links", "description": "Link to related how-to guides and resources." },
  { "type": "meta", "description": "Meta title: 50-60 chars, start with 'How to'. Meta description: 150-160 chars, promise outcome + step count." }
]
```

**Listicle (LISTICLE):**
```json
[
  { "type": "heading", "headingLevel": "H1", "headingText": "[N] Best {primary_keyword} in [Year]", "description": "" },
  { "type": "paragraph", "description": "Opening — what this list covers, how items were selected, who it is for." },
  { "type": "heading", "headingLevel": "H2", "headingText": "How We Selected These Options", "description": "" },
  { "type": "paragraph", "description": "Selection methodology and criteria. Builds credibility." },
  { "type": "table", "description": "Quick overview table. Columns: Item Name, Best For, Price, Rating. One row per list item — scannable summary before detailed sections." },
  { "type": "heading", "headingLevel": "H2", "headingText": "1. [Item Name] — [One-Line Benefit]", "description": "" },
  { "type": "paragraph", "description": "What it is (1 sentence). Why on this list (specific reason). Best for: [audience]. One drawback." },
  { "type": "image", "description": "Screenshot or product image of item 1", "altText": "[Item 1] — {primary_keyword}" },
  { "type": "heading", "headingLevel": "H2", "headingText": "2. [Item Name] — [One-Line Benefit]", "description": "" },
  { "type": "paragraph", "description": "Same structure as item 1." },
  { "type": "heading", "headingLevel": "H2", "headingText": "3. [Item Name] — [One-Line Benefit]", "description": "" },
  { "type": "paragraph", "description": "Same structure." },
  { "type": "heading", "headingLevel": "H2", "headingText": "4. [Item Name] — [One-Line Benefit]", "description": "" },
  { "type": "paragraph", "description": "Same structure." },
  { "type": "heading", "headingLevel": "H2", "headingText": "5. [Item Name] — [One-Line Benefit]", "description": "" },
  { "type": "paragraph", "description": "Same structure." },
  { "type": "heading", "headingLevel": "H2", "headingText": "How to Choose the Right One", "description": "" },
  { "type": "paragraph", "description": "Decision framework based on needs, budget, use case." },
  { "type": "list", "listType": "bullet", "description": "Quick decision guide — 'Choose X if you need...', one per item." },
  { "type": "faq", "description": "5 FAQs about choosing {primary_keyword} — pricing, alternatives, getting started." },
  { "type": "cta", "description": "CTA related to the top pick or comparison tool." },
  { "type": "internal_links", "description": "Link to detailed reviews and related comparisons." },
  { "type": "meta", "description": "Meta title: 50-60 chars, include number and year. Meta description: 150-160 chars, mention top 2-3 items." }
]
```

**Case Study (CASESTUDY):**
```json
[
  { "type": "heading", "headingLevel": "H1", "headingText": "How [Company] Achieved [Result] with {primary_keyword}", "description": "" },
  { "type": "paragraph", "description": "Opening — headline result in one sentence. Set up the transformation." },
  { "type": "table", "description": "Results snapshot. Columns: Metric, Before, After, Improvement. 3-4 key metrics upfront." },
  { "type": "heading", "headingLevel": "H2", "headingText": "The Challenge", "description": "" },
  { "type": "paragraph", "description": "Situation before — specific pain points with numbers." },
  { "type": "heading", "headingLevel": "H2", "headingText": "The Goal", "description": "" },
  { "type": "paragraph", "description": "Specific measurable objectives." },
  { "type": "heading", "headingLevel": "H2", "headingText": "The Approach", "description": "" },
  { "type": "paragraph", "description": "Strategy overview." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Phase 1 — [First Phase]", "description": "" },
  { "type": "paragraph", "description": "What was done, tools used, timeline." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Phase 2 — [Second Phase]", "description": "" },
  { "type": "paragraph", "description": "What was done." },
  { "type": "heading", "headingLevel": "H3", "headingText": "Phase 3 — [Third Phase]", "description": "" },
  { "type": "paragraph", "description": "What was done." },
  { "type": "image", "description": "Process timeline or diagram", "altText": "{primary_keyword} case study approach" },
  { "type": "heading", "headingLevel": "H2", "headingText": "The Results", "description": "" },
  { "type": "paragraph", "description": "Detailed results with specific numbers. Use real data or [REPLACE WITH CLIENT DATA]." },
  { "type": "table", "description": "Detailed results. Columns: Metric, Target, Achieved, Timeline. 4-6 rows." },
  { "type": "heading", "headingLevel": "H2", "headingText": "What Made the Difference", "description": "" },
  { "type": "list", "listType": "numbered", "description": "3-5 key success factors other companies can learn from." },
  { "type": "heading", "headingLevel": "H2", "headingText": "How to Apply This", "description": "" },
  { "type": "list", "listType": "numbered", "description": "3-5 specific actions the reader can take." },
  { "type": "faq", "description": "5 FAQs — cost, timeline, results expectations." },
  { "type": "cta", "description": "'Get similar results' or 'Book a strategy call'." },
  { "type": "internal_links", "description": "Link to the service page and other case studies." },
  { "type": "meta", "description": "Meta title: 50-60 chars, include the result number. Meta description: 150-160 chars, lead with result." }
]
```

**For the remaining 4 subtypes** (ULTIMATE_GUIDE, FAQ_POST, ROUNDUP, THOUGHT_LEADERSHIP): Follow the same pattern. Each should include block types appropriate to its purpose:

- **ULTIMATE_GUIDE**: Paragraphs after every heading, tables for tool/method comparisons, bullet lists for tips and best practices, multiple images for diagrams, comprehensive FAQ (8-10 questions), multiple internal link blocks throughout, CTA for a downloadable resource.
- **FAQ_POST**: Summary table at top (question + one-line answer for each), each H2 is a question followed by a paragraph block for the answer, internal links woven throughout, simple CTA at end.
- **ROUNDUP**: Expert slots as H2s with paragraph blocks for context, a bullet list for key themes, image for an infographic-style summary, CTA for the reader's own input.
- **THOUGHT_LEADERSHIP**: Heavy on paragraphs with evidence, a data table supporting the argument, a bullet list of practical implications, a strong opinionated CTA, no FAQ (thought leadership pieces don't typically have FAQs — replace with a "Counter-Arguments" section).

---

## Task 3: Update Template Seed Data

Update `prisma/seed.ts` to replace `hTagStructure` on all 9 blog templates with `ContentBlock[]` arrays.

The field name stays `hTagStructure` in the database — only the JSON content format changes. Add backward compatibility in code:

```typescript
function isLegacyStructure(structure: any): boolean {
  return Array.isArray(structure) && structure.length > 0 && typeof structure[0] === 'string';
}

function convertLegacyStructure(strings: string[]): ContentBlock[] {
  return strings.map(str => {
    const match = str.match(/^(H[1-3]):\s*(.*)/);
    if (match) {
      return { id: generateId(), type: 'heading', headingLevel: match[1], headingText: match[2], description: '' };
    }
    return { id: generateId(), type: 'paragraph', description: str };
  });
}
```

Also update blog template user prompts — replace "Structure: {structure}" with:
```
CONTENT STRUCTURE — Follow this skeleton exactly. Each block specifies what type of content to produce:

{structure}
```

Add structure instructions to the blog system prompt:
```
STRUCTURE RULES:
Follow the content structure EXACTLY. For each block type:
- [PARAGRAPH]: Write the described paragraph
- [TABLE]: Create an HTML table with specified columns and rows
- [IMAGE]: Insert <img src="[IMAGE_PLACEHOLDER]" alt="specified alt text" />
- [BULLET LIST]: Create a bullet list with described items
- [NUMBERED LIST]: Create a numbered list with described items
- [FAQ SECTION]: Write H3 questions with paragraph answers
- [CTA]: Write a call-to-action section as specified
- [INTERNAL LINKS]: Incorporate specified links naturally into surrounding text
- [META TITLE & DESCRIPTION]: Output as [META_TITLE]: and [META_DESCRIPTION]: at the very end
```

Run `npx prisma db seed`.

---

## Task 4: Update Prompt Assembler

Update `lib/promptAssembler.ts` with a `formatBlockStructure()` function.

```typescript
function formatBlockStructure(blocks: ContentBlock[]): string {
  return blocks.map(block => {
    const noteStr = block.note ? `\n   → NOTE: ${block.note}` : '';
    switch (block.type) {
      case 'heading':
        return `${block.headingLevel}: ${block.headingText}${block.description ? `\n   → NOTE: ${block.description}` : ''}${noteStr}`;
      case 'paragraph':
        return `[PARAGRAPH]: ${block.description}${noteStr}`;
      case 'image':
        return `[IMAGE]: ${block.description}${block.altText ? `\n   Alt text: "${block.altText}"` : ''}${noteStr}`;
      case 'cta':
        return `[CTA]: ${block.description}${noteStr}`;
      case 'list':
        return `[${block.listType === 'numbered' ? 'NUMBERED LIST' : 'BULLET LIST'}]: ${block.description}${noteStr}`;
      case 'table':
        return `[TABLE]: ${block.description}${noteStr}`;
      case 'faq':
        return `[FAQ SECTION]: ${block.description}${noteStr}`;
      case 'internal_links':
        return `[INTERNAL LINKS]: ${block.description}${noteStr}`;
      case 'meta':
        return `[META TITLE & DESCRIPTION]: ${block.description}`;
      default:
        return `[${block.type.toUpperCase()}]: ${block.description}`;
    }
  }).join('\n\n');
}
```

Update the `{structure}` variable resolution for BLOG type to use this formatter.

---

## Task 5: Block Structure Editor Component

Create `components/content/BlockStructureEditor.tsx`.

### Block Card Design

Each block rendered as a card:
```
┌──────────────────────────────────────────────────────────────┐
│ ↕  📊 TABLE                                          ✏️  🗑️ │
│                                                              │
│ Comparison table. Columns: Feature, HubSpot, Salesforce,    │
│ Winner. Rows: Pipeline, Reporting, Integrations...          │
│                                                              │
│ 📝 Note: Bold the winner in each row                        │
└──────────────────────────────────────────────────────────────┘
```

**Per block:** drag handle, type icon + label badge, editable description, annotation toggle + note, delete button. Heading blocks additionally show level selector + heading text input. Image blocks show alt text input. List blocks show bullet/numbered toggle.

### Add Block Control

A row of icon buttons below the list:
```
+ Add:  [H2]  [H3]  [¶ Para]  [📊 Table]  [📋 List]  [🖼️ Image]  [🔗 CTA]  [❓ FAQ]  [🔗 Links]
```

Clicking adds a block at the bottom with focus on description field. Meta block is auto-appended and cannot be removed.

### Visual Hierarchy

H3 blocks and non-heading blocks indent under the preceding H2 to show grouping. This is visual only — data is a flat array.

---

## Task 6: Update Template Editor

For BLOG templates: replace old H-tag editor with BlockStructureEditor. For WEBPAGE: keep page sections editor (unchanged). For other types: no structure editor.

When creating a new BLOG template with a subtype, pre-populate blocks from `getStructureForType()`.

---

## Task 7: Update Generation Form Step 4

For BLOG content in Step 4: show BlockStructureEditor loaded with the selected template's blocks. Writer can add/remove/reorder/annotate blocks inline for this generation. Template switching replaces the blocks. "Reset to Template Default" restores originals.

Effective blocks pass to prompt assembler and store on content piece's `hTagOutline`.

---

## Task 8: Update Content Outline in Step 5

Show a visual block summary with icons:
```
Content Structure (14 blocks):
  📑 H1: Best CRM Software 2026 — Full Comparison
  📝 Opening paragraph
  📑 H2: Quick Verdict (note: Keep under 100 words)
  📝 Recommendation paragraph
  📑 H2: Side-by-Side Feature Comparison
  📊 Comparison table (Feature, HubSpot, Salesforce, Winner)
  📑 H2: When to Choose HubSpot
  📋 Bullet list — 4-5 scenarios
  🖼️ Image — User ratings comparison
  ❓ FAQ — 6-8 questions
  🔗 CTA — Get personalized recommendation
  🔗 Internal links — review pages
  🏷️ Meta title & description
```

---

## Task 9: Backward Compatibility

Handle the old string-based format gracefully:
- On load: detect old format → convert to ContentBlock[] on the fly
- On save: always save as ContentBlock[]
- Existing client template variants with old format convert automatically when opened in the editor

---

## File Structure

```
types/
└── index.ts                          # UPDATE — add ContentBlock, BlockType

lib/
├── blogStructure.ts                  # REWRITE — return ContentBlock[] for all subtypes
├── promptAssembler.ts                # UPDATE — formatBlockStructure()

prisma/
└── seed.ts                           # UPDATE — all 9 blog templates with ContentBlock[]

app/(dashboard)/content/generate/
└── page.tsx                          # UPDATE — Step 4 uses BlockStructureEditor

components/content/
├── BlockStructureEditor.tsx          # NEW — full block editor
├── BlockCard.tsx                     # NEW — individual block card
├── AddBlockControl.tsx               # NEW — add block button row
├── ContentOutline.tsx                # UPDATE — block summary with icons
└── AnnotatedHTagEditor.tsx           # DEPRECATED

components/templates/
└── TemplateEditor.tsx                # UPDATE — BlockStructureEditor for BLOG
```

---

## Validation Checks

1. **Templates seeded with rich blocks**: All 9 blog templates have ContentBlock[] with mixed types (headings, paragraphs, tables, images, lists, FAQs, CTAs, internal links, meta).

2. **Comparison template has tables**: The Comparison template includes 2 table blocks (feature comparison + pricing comparison).

3. **Block editor renders**: Edit a blog template — the block editor shows cards with type icons, descriptions, and controls. Not the old heading-only list.

4. **Add every block type**: Click each add button. Each creates the correct block type with appropriate fields.

5. **Type-specific fields**: Image blocks show alt text input. List blocks show bullet/numbered toggle. Heading blocks show level selector.

6. **Reorder and delete**: Move a table block from position 5 to 3. Delete a paragraph block. Meta block at end cannot be deleted.

7. **Annotations work**: Add a note on a table block: "Bold the winner column." The note appears below the description.

8. **Step 4 shows block editor**: Generate BLOG → COMPARISON. Step 4 shows the full block structure from the template.

9. **Template switching**: Switch from Comparison to How-To template. Block list completely changes.

10. **Inline editing**: Add a new table block to the structure. Generate content — the output includes a table in that position.

11. **Claude follows block structure**: Generated Comparison blog contains actual HTML `<table>` elements where table blocks were specified, bullet lists where list blocks were, image placeholders where image blocks were, FAQ sections where FAQ blocks were.

12. **Prompt shows block instructions**: Admin prompt preview shows `[TABLE]: Comparison table. Columns...` format, not just heading strings.

13. **Outline shows block summary**: Writer's Step 5 outline shows icons and block descriptions in a readable summary.

14. **Backward compatibility**: Old client template variants with string-based hTagStructure load correctly in the block editor (auto-converted to heading blocks).

15. **WEBPAGE unaffected**: WEBPAGE templates still use the page sections editor, not the block editor.

16. **Case Study has results table**: The Case Study template includes a "Results snapshot" table block at the top and a "Detailed results" table block in the results section.

17. **All subtypes have diverse blocks**: Check each subtype template — none is heading-only. Each has at least: paragraphs, 1 table, 1 list, 1 image, 1 FAQ, 1 CTA, 1 internal links, and 1 meta block.

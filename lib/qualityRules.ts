/** Comma-separated banned words string for `{banned_words}` substitution (single line). */
export const BANNED_WORDS = `delve, leverage, game-changer, unleash, robust, seamless, revolutionise, transformative, holistic, paradigm shift, synergy, cutting-edge, groundbreaking, "it is worth noting", "in today's fast-paced world", "in today's digital landscape", "best-in-class", "world-class", "state-of-the-art"`;

/** Full quality rules block for prompts and documentation. */
export const QUALITY_RULES = `QUALITY RULES — MANDATORY FOR ALL CONTENT:

BANNED WORDS (content fails QA if any appear):
delve, leverage, game-changer, unleash, robust, seamless, revolutionise,
transformative, holistic, paradigm shift, synergy, cutting-edge,
groundbreaking, "it is worth noting", "in today's fast-paced world",
"in today's digital landscape", "best-in-class", "world-class", "state-of-the-art"

SENTENCE RHYTHM: Vary length deliberately.
After a long sentence — write a short one. Then expand.
Never three sentences of the same length in a row.

EXAMPLE RULE: Every H2 section must include one of:
- concrete real-world example (with numbers/specifics)
- analogy that makes abstract tangible
- 2-3 sentence mini-story showing concept in action

OPENING RULE: Never open with definition or "In today's..."
Always open with: specific problem | bold claim | surprising stat | question

CLAIM RULE: Every claim needs a number, study reference, or specific example.
"Many businesses struggle" = BANNED. Use specifics.

FORMATTING RULE: Do not use horizontal dividers/rules (---, ***, ___, or <hr>) unless the user explicitly asks for one.`; 

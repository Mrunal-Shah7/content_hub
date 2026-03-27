import { ContentType } from "@prisma/client";

const SONNET = "claude-sonnet-4-6";
const HAIKU = "claude-haiku-4-5-20251001";

/**
 * Picks Claude model by content type, word count, and optional purpose override.
 */
export function getModelForContent(
  type: ContentType,
  wordCountTarget?: number,
  purpose?: string,
): string {
  if (purpose === "blog_planning") {
    return HAIKU;
  }
  if (purpose === "brand_voice_extraction" || purpose === "content_refresh" || purpose === "qa_autofix") {
    return SONNET;
  }

  if (type === ContentType.WEBPAGE) {
    return SONNET;
  }

  if (type === ContentType.BLOG) {
    const wc = wordCountTarget ?? 0;
    return wc >= 2000 ? SONNET : HAIKU;
  }

  if (
    type === ContentType.LINKEDIN ||
    type === ContentType.INSTAGRAM ||
    type === ContentType.FACEBOOK ||
    type === ContentType.TWITTER ||
    type === ContentType.REDDIT ||
    type === ContentType.META ||
    type === ContentType.EMAIL ||
    type === ContentType.PRODUCT
  ) {
    return HAIKU;
  }

  return HAIKU;
}

export function getMaxTokensDefault(type: ContentType): number {
  switch (type) {
    case ContentType.BLOG:
      return 4096;
    case ContentType.WEBPAGE:
      return 3000;
    case ContentType.LINKEDIN:
      return 1024;
    case ContentType.INSTAGRAM:
    case ContentType.FACEBOOK:
    case ContentType.TWITTER:
      return 512;
    case ContentType.REDDIT:
      return 1024;
    case ContentType.META:
    case ContentType.EMAIL:
      return 2048;
    case ContentType.PRODUCT:
      return 1024;
    default:
      return 2048;
  }
}

export { SONNET, HAIKU };

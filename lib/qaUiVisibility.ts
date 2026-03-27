import { ContentType } from "@prisma/client";

/** Client-safe flags for which QA rows to show (mirrors lib/qaValidator QAProfile). */
export function getQAUiVisibility(contentType: ContentType) {
  switch (contentType) {
    case ContentType.BLOG:
    case ContentType.WEBPAGE:
      return {
        wordCount: true,
        keywordH1: true,
        keywordFirst100: true,
        keywordDensity: true,
        metaTitle: true,
        metaDescription: true,
        banned: true,
        vague: true,
        opening: true,
        structure: true,
      };
    case ContentType.LINKEDIN:
    case ContentType.INSTAGRAM:
    case ContentType.FACEBOOK:
    case ContentType.TWITTER:
    case ContentType.REDDIT:
      return {
        wordCount: true,
        keywordH1: false,
        keywordFirst100: true,
        keywordDensity: true,
        metaTitle: false,
        metaDescription: false,
        banned: true,
        vague: true,
        opening: true,
        structure: false,
      };
    case ContentType.META:
      return {
        wordCount: false,
        keywordH1: false,
        keywordFirst100: false,
        keywordDensity: false,
        metaTitle: true,
        metaDescription: true,
        banned: true,
        vague: false,
        opening: false,
        structure: false,
      };
    case ContentType.EMAIL:
      return {
        wordCount: true,
        keywordH1: false,
        keywordFirst100: true,
        keywordDensity: true,
        metaTitle: false,
        metaDescription: false,
        banned: true,
        vague: true,
        opening: true,
        structure: false,
      };
    case ContentType.PRODUCT:
      return {
        wordCount: true,
        keywordH1: false,
        keywordFirst100: true,
        keywordDensity: true,
        metaTitle: false,
        metaDescription: false,
        banned: true,
        vague: true,
        opening: false,
        structure: false,
      };
    default:
      return getQAUiVisibility(ContentType.BLOG);
  }
}

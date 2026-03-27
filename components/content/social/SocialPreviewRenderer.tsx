"use client";

import type { ContentType } from "@prisma/client";
import { FacebookPreview } from "@/components/content/social/FacebookPreview";
import { InstagramPreview } from "@/components/content/social/InstagramPreview";
import { LinkedInPreview } from "@/components/content/social/LinkedInPreview";
import { RedditPreview } from "@/components/content/social/RedditPreview";
import { TwitterPreview } from "@/components/content/social/TwitterPreview";
import { plainTextFromHtmlLike } from "@/components/content/social/previewUtils";

type Props = {
  contentType: ContentType;
  clientName: string;
  industry?: string | null;
  content: string;
  subreddit?: string | null;
};

export function SocialPreviewRenderer({ contentType, clientName, industry, content, subreddit }: Props) {
  const text = plainTextFromHtmlLike(content || "");
  if (contentType === "LINKEDIN") return <LinkedInPreview clientName={clientName} industry={industry} text={text} />;
  if (contentType === "INSTAGRAM") return <InstagramPreview clientName={clientName} text={text} />;
  if (contentType === "FACEBOOK") return <FacebookPreview clientName={clientName} text={text} />;
  if (contentType === "TWITTER") return <TwitterPreview clientName={clientName} text={text} />;
  if (contentType === "REDDIT") return <RedditPreview clientName={clientName} text={text} subreddit={subreddit} />;
  return null;
}

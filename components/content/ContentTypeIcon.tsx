"use client";

import type { ContentType } from "@prisma/client";

type Props = {
  type: ContentType;
  className?: string;
};

const ICON_BY_TYPE: Record<ContentType, string> = {
  BLOG: "📝",
  WEBPAGE: "🌐",
  LINKEDIN: "💼",
  INSTAGRAM: "📸",
  FACEBOOK: "📘",
  TWITTER: "🐦",
  REDDIT: "👽",
  META: "🏷️",
  EMAIL: "✉️",
  PRODUCT: "🛍️",
};

export function ContentTypeIcon({ type, className }: Props) {
  return (
    <span className={className} aria-hidden>
      {ICON_BY_TYPE[type]}
    </span>
  );
}

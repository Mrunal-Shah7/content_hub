"use client";

import type { ContentType } from "@prisma/client";
import { ContentTypeIcon } from "@/components/content/ContentTypeIcon";
import { ModelBadge } from "@/components/content/ModelBadge";

type CardItem = {
  type: ContentType;
  title: string;
  desc: string;
  model: string;
  group: "Long-form" | "Social" | "Utility";
};

const ITEMS: CardItem[] = [
  { type: "BLOG", title: "Blog", desc: "Long-form SEO articles with 8 subtypes.", model: "sonnet", group: "Long-form" },
  { type: "WEBPAGE", title: "Webpage", desc: "Website page copy with structured sections.", model: "sonnet", group: "Long-form" },
  { type: "LINKEDIN", title: "LinkedIn", desc: "Professional posts with hook and insight.", model: "haiku", group: "Social" },
  { type: "INSTAGRAM", title: "Instagram", desc: "Visual-first captions with hashtag flow.", model: "haiku", group: "Social" },
  { type: "FACEBOOK", title: "Facebook", desc: "Engaging value-first feed posts.", model: "haiku", group: "Social" },
  { type: "TWITTER", title: "Twitter/X", desc: "Punchy tweets and concise threads.", model: "haiku", group: "Social" },
  { type: "REDDIT", title: "Reddit", desc: "Authentic subreddit-native writing.", model: "haiku", group: "Social" },
  { type: "META", title: "Meta Tags", desc: "Bulk title + description generation.", model: "haiku", group: "Utility" },
  { type: "EMAIL", title: "Email Newsletter", desc: "Subject + preview + sectioned body.", model: "haiku", group: "Utility" },
  { type: "PRODUCT", title: "Product Description", desc: "Feature-to-benefit conversion copy.", model: "haiku", group: "Utility" },
];

type Props = {
  onPick: (type: ContentType) => void;
  onMetaShortcut: () => void;
  onSocialQuick: (type: ContentType) => void;
};

export function ContentTypeCards({ onPick, onMetaShortcut, onSocialQuick }: Props) {
  const groups: Array<CardItem["group"]> = ["Long-form", "Social", "Utility"];
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group} className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.12em] text-[var(--seo-mute)] uppercase">{group}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ITEMS.filter((i) => i.group === group).map((item) => {
              const isSocial =
                item.type === "LINKEDIN" ||
                item.type === "INSTAGRAM" ||
                item.type === "FACEBOOK" ||
                item.type === "TWITTER" ||
                item.type === "REDDIT";
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => (item.type === "META" ? onMetaShortcut() : onPick(item.type))}
                  className="group rounded-xl border border-[var(--seo-border)] bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--seo-accent)]/40 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ContentTypeIcon type={item.type} className="text-lg" />
                      <p className="font-semibold text-[var(--seo-ink)]">{item.title}</p>
                    </div>
                    <ModelBadge model={item.model} />
                  </div>
                  <p className="mt-2 text-sm text-[var(--seo-mute)]">{item.desc}</p>
                  {isSocial ? (
                    <span
                      role="button"
                      tabIndex={0}
                      className="mt-3 inline-block text-xs font-semibold text-[var(--seo-accent-dim)] hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSocialQuick(item.type);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          onSocialQuick(item.type);
                        }
                      }}
                    >
                      Quick Generate →
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

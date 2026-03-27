"use client";

import type { BlogSubtype, ContentType, PageType, Template } from "@prisma/client";
import { Button, Card, Chip, Text } from "@heroui/react";

export type ClientTemplateListRow = {
  id: string;
  name: string;
  pageSections?: unknown;
  parentTemplate: {
    id: string;
    name: string;
    contentType: ContentType;
    blogSubtype: BlogSubtype | null;
    pageType: PageType | null;
  };
};

function contentTypeChipClass(ct: ContentType): string {
  const map: Partial<Record<ContentType, string>> = {
    BLOG: "border-emerald-200 bg-emerald-50 text-emerald-900",
    WEBPAGE: "border-sky-200 bg-sky-50 text-sky-900",
    LINKEDIN: "border-blue-200 bg-blue-50 text-blue-900",
    INSTAGRAM: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-900",
    FACEBOOK: "border-indigo-200 bg-indigo-50 text-indigo-900",
    TWITTER: "border-slate-200 bg-slate-100 text-slate-900",
    REDDIT: "border-orange-200 bg-orange-50 text-orange-900",
    META: "border-violet-200 bg-violet-50 text-violet-900",
    EMAIL: "border-amber-200 bg-amber-50 text-amber-900",
    PRODUCT: "border-teal-200 bg-teal-50 text-teal-900",
  };
  return map[ct] ?? "border-[var(--seo-border)] bg-slate-50 text-[var(--seo-ink)]";
}

function formatSubtype(
  ct: ContentType,
  blog: BlogSubtype | null | undefined,
  page: PageType | null | undefined,
): string | null {
  if (ct === "BLOG") {
    if (!blog) return "Generic";
    return blog.replace(/_/g, " ");
  }
  if (ct === "WEBPAGE" && page) return page.replace(/_/g, " ");
  if (ct === "WEBPAGE" && !page) return "Generic";
  return null;
}

function sectionCount(value: unknown): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((x) => typeof x === "string" && x.trim() !== "").length;
}

export function GlobalTemplateList({
  templates,
  onEdit,
  onDelete,
  onCreateVariant,
}: {
  templates: Template[];
  onEdit: (id: string) => void;
  onDelete: (t: Template) => void;
  onCreateVariant: (t: Template) => void;
}) {
  if (templates.length === 0) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
        <Text className="text-[var(--seo-mute)]">No templates match the current filters.</Text>
      </Card>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {templates.map((t) => {
        const sub = formatSubtype(t.contentType, t.blogSubtype, t.pageType);
        const webpageSectionCount = t.contentType === "WEBPAGE" ? sectionCount((t as Template & { pageSections?: unknown }).pageSections) : 0;
        return (
          <li key={t.id}>
            <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
              <Card.Content className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="seo-display font-semibold text-[var(--seo-ink)]">{t.name}</span>
                    {t.isDefault ? (
                      <Chip size="sm" className="border border-amber-200 bg-amber-50 text-amber-900">
                        Default
                      </Chip>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Chip size="sm" className={contentTypeChipClass(t.contentType)}>
                      {t.contentType.replace(/_/g, " ")}
                    </Chip>
                    {sub ? (
                      <Chip size="sm" variant="secondary" className="border border-[var(--seo-border)]">
                        {sub}
                      </Chip>
                    ) : null}
                    {t.contentType === "WEBPAGE" ? (
                      <Chip size="sm" variant="secondary" className="border border-[var(--seo-border)]">
                        {webpageSectionCount} sections
                      </Chip>
                    ) : null}
                  </div>
                  {t.description ? (
                    <Text className="line-clamp-2 text-sm text-[var(--seo-mute)]">{t.description}</Text>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-stretch">
                  <Button size="sm" variant="secondary" onPress={() => onEdit(t.id)}>
                    View / Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="border border-[var(--seo-accent)]/40 text-[var(--seo-accent-dim)]"
                    onPress={() => onCreateVariant(t)}
                  >
                    Create client variant
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="text-red-600"
                    isDisabled={t.isDefault}
                    onPress={() => onDelete(t)}
                  >
                    Delete
                  </Button>
                </div>
              </Card.Content>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

export function ClientTemplateList({
  rows,
  onEdit,
  onDelete,
}: {
  rows: ClientTemplateListRow[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
        <Text className="text-[var(--seo-mute)]">No client template variants for this workspace yet.</Text>
      </Card>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => {
        const p = r.parentTemplate;
        const sub = formatSubtype(p.contentType, p.blogSubtype, p.pageType);
        const webpageSectionCount = p.contentType === "WEBPAGE" ? sectionCount((r as ClientTemplateListRow & { pageSections?: unknown }).pageSections) : 0;
        return (
          <li key={r.id}>
            <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
              <Card.Content className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <span className="seo-display font-semibold text-[var(--seo-ink)]">{r.name}</span>
                  <Text className="text-sm text-[var(--seo-mute)]">
                    Based on: <span className="font-medium text-[var(--seo-ink)]">{p.name}</span>
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    <Chip size="sm" className={contentTypeChipClass(p.contentType)}>
                      {p.contentType.replace(/_/g, " ")}
                    </Chip>
                    {sub ? (
                      <Chip size="sm" variant="secondary" className="border border-[var(--seo-border)]">
                        {sub}
                      </Chip>
                    ) : null}
                    {p.contentType === "WEBPAGE" ? (
                      <Chip size="sm" variant="secondary" className="border border-[var(--seo-border)]">
                        {webpageSectionCount} sections
                      </Chip>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                  <Button size="sm" variant="secondary" onPress={() => onEdit(r.id)}>
                    View / Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="text-red-600"
                    onPress={() => onDelete(r.id)}
                  >
                    Delete
                  </Button>
                </div>
              </Card.Content>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

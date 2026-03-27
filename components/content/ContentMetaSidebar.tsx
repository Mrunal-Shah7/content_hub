"use client";

import { useEffect, useState } from "react";
import { Button, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { TokenUsageCard } from "@/components/content/TokenUsageCard";

type TokenRow = {
  purpose: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number | null;
};

export type ContentInfoSectionProps = {
  primaryKeyword: string | null;
  wordCountTarget: number | null | undefined;
  editorWordCount: number;
  modelUsed: string | null;
  templateLabel: string | null;
  createdAt: string;
  updatedAt: string;
};

export function ContentInfoSection({
  primaryKeyword,
  wordCountTarget,
  editorWordCount,
  modelUsed,
  templateLabel,
  createdAt,
  updatedAt,
}: ContentInfoSectionProps) {
  return (
    <div className="space-y-2 border-t border-[var(--seo-border)] px-4 py-3 text-sm text-[var(--seo-mute)] first:border-t-0 first:pt-0">
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Primary keyword:</span> {primaryKeyword ?? "—"}
      </div>
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Word count:</span> {editorWordCount} actual
        {wordCountTarget != null ? ` · ${wordCountTarget} target` : ""}
      </div>
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Model:</span> {modelUsed ?? "—"}
      </div>
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Template:</span> {templateLabel ?? "—"}
      </div>
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Created:</span> {new Date(createdAt).toLocaleString()}
      </div>
      <div>
        <span className="font-medium text-[var(--seo-ink)]">Updated:</span> {new Date(updatedAt).toLocaleString()}
      </div>
    </div>
  );
}

export type MetaTagsSectionProps = {
  clientId: string;
  pieceId: string;
  metaTitle: string | null;
  metaDescription: string | null;
  onMetaSaved: () => void;
};

export function MetaTagsSection({ clientId, pieceId, metaTitle, metaDescription, onMetaSaved }: MetaTagsSectionProps) {
  const [mt, setMt] = useState(metaTitle ?? "");
  const [md, setMd] = useState(metaDescription ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMt(metaTitle ?? "");
    setMd(metaDescription ?? "");
  }, [metaTitle, metaDescription]);

  const saveMeta = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${pieceId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metaTitle: mt || null, metaDescription: md || null }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Save failed");
      }
      toast.success("Meta saved.");
      onMetaSaved();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-[var(--seo-border)] px-4 py-3 first:border-t-0 first:pt-0">
      <div>
        <Text className="mb-1 text-xs font-medium text-[var(--seo-mute)]">Meta title ({mt.length} chars)</Text>
        <input
          className="w-full rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
          value={mt}
          onChange={(e) => setMt(e.target.value)}
        />
      </div>
      <div>
        <Text className="mb-1 text-xs font-medium text-[var(--seo-mute)]">Meta description ({md.length} chars)</Text>
        <textarea
          className="min-h-[5rem] w-full rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
          value={md}
          onChange={(e) => setMd(e.target.value)}
        />
      </div>
      <Button size="sm" className="font-semibold" onPress={() => void saveMeta()} isPending={saving}>
        Save meta
      </Button>
    </div>
  );
}

export type TokenUsageSidebarSectionProps = {
  tokenTotals: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costEstimate: number;
    logCount: number;
  } | null;
  tokenBreakdown: TokenRow[] | null;
  modelUsed: string | null;
};

export function TokenUsageSidebarSection({
  tokenTotals,
  tokenBreakdown,
  modelUsed,
}: TokenUsageSidebarSectionProps) {
  if (!tokenTotals || tokenTotals.logCount <= 0) return null;
  return (
    <div className="border-t border-[var(--seo-border)] p-2 first:border-t-0">
      <TokenUsageCard
        inputTokens={tokenTotals.inputTokens}
        outputTokens={tokenTotals.outputTokens}
        totalTokens={tokenTotals.totalTokens}
        costEstimate={tokenTotals.costEstimate}
        model={
          tokenBreakdown?.length === 1
            ? tokenBreakdown[0].model
            : tokenBreakdown && tokenBreakdown.length > 1
              ? "Multiple models"
              : (modelUsed ?? "—")
        }
        breakdown={tokenBreakdown ?? undefined}
      />
    </div>
  );
}

type Props = {
  clientId: string;
  pieceId: string;
  primaryKeyword: string | null;
  wordCountTarget: number | null | undefined;
  editorWordCount: number;
  modelUsed: string | null;
  templateLabel: string | null;
  createdAt: string;
  updatedAt: string;
  metaTitle: string | null;
  metaDescription: string | null;
  tokenTotals: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costEstimate: number;
    logCount: number;
  } | null;
  tokenBreakdown: TokenRow[] | null;
  onMetaSaved: () => void;
};

/** Legacy stacked sidebar (accordion layout lives on the content editor page). */
export function ContentMetaSidebar({
  clientId,
  pieceId,
  primaryKeyword,
  wordCountTarget,
  editorWordCount,
  modelUsed,
  templateLabel,
  createdAt,
  updatedAt,
  metaTitle,
  metaDescription,
  tokenTotals,
  tokenBreakdown,
  onMetaSaved,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <details open className="group rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-[var(--seo-ink)] marker:hidden [&::-webkit-details-marker]:hidden">
          Content info <span className="text-xs font-normal text-[var(--seo-mute)]">(click to collapse)</span>
        </summary>
        <ContentInfoSection
          primaryKeyword={primaryKeyword}
          wordCountTarget={wordCountTarget}
          editorWordCount={editorWordCount}
          modelUsed={modelUsed}
          templateLabel={templateLabel}
          createdAt={createdAt}
          updatedAt={updatedAt}
        />
      </details>

      <details open className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-[var(--seo-ink)] marker:hidden [&::-webkit-details-marker]:hidden">
          Meta tags
        </summary>
        <MetaTagsSection
          clientId={clientId}
          pieceId={pieceId}
          metaTitle={metaTitle}
          metaDescription={metaDescription}
          onMetaSaved={onMetaSaved}
        />
      </details>

      {tokenTotals && tokenTotals.logCount > 0 ? (
        <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
          <div className="border-b border-[var(--seo-border)] px-4 py-2">
            <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Token usage</Text>
          </div>
          <TokenUsageSidebarSection tokenTotals={tokenTotals} tokenBreakdown={tokenBreakdown} modelUsed={modelUsed} />
        </div>
      ) : null}
    </div>
  );
}

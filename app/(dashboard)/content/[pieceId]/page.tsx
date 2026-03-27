"use client";

import type { JSONContent } from "@tiptap/core";
import type { ContentStatus, ContentType } from "@prisma/client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { differenceInMonths } from "date-fns";
import { Accordion, Button, Card, Tabs, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import {
  ContentInfoSection,
  MetaTagsSection,
  TokenUsageSidebarSection,
} from "@/components/content/ContentMetaSidebar";
import { QAResultsPanel } from "@/components/content/QAResultsPanel";
import { ChangeRequestPanel } from "@/components/content/ChangeRequestPanel";
import { MemoryIndicator } from "@/components/content/MemoryIndicator";
import { TipTapEditor, type TipTapEditorHandle } from "@/components/content/TipTapEditor";
import { VersionHistory } from "@/components/content/VersionHistory";
import { ModelBadge } from "@/components/content/ModelBadge";
import { EmailPreview } from "@/components/content/email/EmailPreview";
import { ProductPreview } from "@/components/content/product/ProductPreview";
import { RefreshedBadge } from "@/components/content/refresh/RefreshedBadge";
import { StaleBadge } from "@/components/content/refresh/StaleBadge";
import { SocialPreviewRenderer } from "@/components/content/social/SocialPreviewRenderer";
import { useClientContext } from "@/components/providers/ClientProvider";
import { allowedNextStatuses } from "@/lib/contentStatus";

type TokenUsageTotals = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  logCount: number;
};

type TokenUsageBreakdownRow = {
  purpose: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  maxTokensSent: number;
  costEstimate: number | null;
  createdAt: string;
};

type ChangeRequestRow = {
  id: string;
  request: string;
  sectionEdited: string | null;
  status: "PENDING" | "APPLIED" | "REJECTED";
  createdAt: string;
};

type Piece = {
  id: string;
  title: string;
  type: ContentType;
  blogSubtype: string | null;
  pageType: string | null;
  status: ContentStatus;
  primaryKeyword: string | null;
  contentHtml: string | null;
  contentJson: unknown | null;
  metaTitle: string | null;
  metaDescription: string | null;
  modelUsed: string | null;
  maxTokensSent: number | null;
  systemPromptUsed: string | null;
  promptUsed: string | null;
  wordCountTarget: number | null;
  qaPassed: boolean | null;
  isRefresh?: boolean;
  publishedUrl?: string | null;
  qaNotes: unknown;
  createdAt: string;
  updatedAt: string;
  template: { id: string; name: string } | null;
  clientTemplate: { id: string; name: string } | null;
  formFieldValues?: Record<string, unknown> | null;
  tokenUsageTotals: TokenUsageTotals | null;
  tokenUsageBreakdown: TokenUsageBreakdownRow[] | null;
  changeRequests?: ChangeRequestRow[];
};

function statusBadgeClass(s: ContentStatus) {
  const map: Record<ContentStatus, string> = {
    PLANNED: "bg-slate-200 text-slate-800",
    GENERATING: "bg-blue-100 text-blue-900",
    DRAFT: "bg-amber-100 text-amber-950",
    IN_REVIEW: "bg-violet-100 text-violet-900",
    APPROVED: "bg-emerald-100 text-emerald-900",
    PUBLISHED: "bg-teal-200 text-teal-950",
  };
  return map[s] ?? "bg-slate-100 text-slate-700";
}

function statusSelectLabel(s: ContentStatus) {
  return s.replace(/_/g, " ");
}

export default function ContentPiecePage() {
  const params = useParams();
  const router = useRouter();
  const pieceId = typeof params.pieceId === "string" ? params.pieceId : "";
  const { activeClientId, activeClient, clients, setActiveClientId } = useClientContext();
  const [piece, setPiece] = useState<Piece | null>(null);
  const [pieceClientId, setPieceClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [titleDraft, setTitleDraft] = useState("");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [editorWords, setEditorWords] = useState(0);
  const [editorHtmlPreview, setEditorHtmlPreview] = useState("");
  const [editorTab, setEditorTab] = useState("editor");
  const [nextStatusDraft, setNextStatusDraft] = useState<"" | ContentStatus>("");
  const [statusPending, setStatusPending] = useState(false);
  const editorRef = useRef<TipTapEditorHandle>(null);

  const load = useCallback(async () => {
    if (!activeClientId || !pieceId) {
      setPiece(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const candidateClientIds = [activeClientId, ...clients.map((c) => c.id).filter((id) => id !== activeClientId)];
      let resolvedPiece: Piece | null = null;
      let resolvedClientId: string | null = null;

      for (const clientId of candidateClientIds) {
        const res = await fetch(`/api/clients/${clientId}/content/${pieceId}`, {
          credentials: "include",
        });
        if (!res.ok) {
          continue;
        }
        const data = (await res.json()) as Piece;
        resolvedPiece = {
          ...data,
          tokenUsageTotals: data.tokenUsageTotals ?? null,
          tokenUsageBreakdown: data.tokenUsageBreakdown ?? null,
        };
        resolvedClientId = clientId;
        break;
      }

      setPiece(resolvedPiece);
      setPieceClientId(resolvedClientId);
      setTitleDraft(resolvedPiece?.title ?? "");
      setEditorHtmlPreview(resolvedPiece?.contentHtml ?? "");
      if (resolvedClientId && resolvedClientId !== activeClientId) {
        setActiveClientId(resolvedClientId);
      }
    } finally {
      setLoading(false);
    }
  }, [activeClientId, clients, pieceId, setActiveClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const ensureSaved = useCallback(async () => {
    const ed = editorRef.current;
    if (!ed) return false;
    if (!ed.isDirty()) return true;
    return ed.save();
  }, []);

  const changeStatus = async (status: ContentStatus) => {
    const clientIdForPiece = pieceClientId ?? activeClientId;
    if (!clientIdForPiece || !piece) return;
    if (statusPending) return;
    if (piece.status === status) return;
    setStatusPending(true);
    const res = await fetch(`/api/clients/${clientIdForPiece}/content/${piece.id}/status`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      toast.danger((j as { error?: string }).error ?? "Status update failed");
      setStatusPending(false);
      return;
    }
    toast.success("Status updated.");
    setNextStatusDraft("");
    try {
      await load();
    } finally {
      setStatusPending(false);
    }
  };

  const saveTitle = async () => {
    const clientIdForPiece = pieceClientId ?? activeClientId;
    if (!clientIdForPiece || !piece || !titleDraft.trim()) return;
    if (titleDraft.trim() === piece.title) return;
    const res = await fetch(`/api/clients/${clientIdForPiece}/content/${piece.id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: titleDraft.trim() }),
    });
    if (!res.ok) {
      toast.danger("Could not save title.");
      return;
    }
    toast.success("Title saved.");
    void load();
  };

  const jsonContent = piece?.contentJson != null && typeof piece.contentJson === "object"
    ? (piece.contentJson as JSONContent)
    : null;

  const templateLabel =
    piece?.clientTemplate?.name && piece?.template?.name
      ? `${piece.clientTemplate.name} (${piece.template.name})`
      : piece?.clientTemplate?.name ?? piece?.template?.name ?? null;

  const isEmptyBody =
    piece &&
    !piece.contentHtml?.trim() &&
    (piece.contentJson == null || (typeof piece.contentJson === "object" && JSON.stringify(piece.contentJson) === JSON.stringify({ type: "doc", content: [] })));
  const isSocialType =
    piece &&
    (piece.type === "LINKEDIN" ||
      piece.type === "INSTAGRAM" ||
      piece.type === "FACEBOOK" ||
      piece.type === "TWITTER" ||
      piece.type === "REDDIT");
  const isEmail = piece?.type === "EMAIL";
  const isProduct = piece?.type === "PRODUCT";

  if (!activeClientId && !pieceClientId) {
    return <Text className="p-8 text-[var(--seo-mute)]">Select a client to view this content.</Text>;
  }

  if (loading) {
    return <Text className="p-8 text-[var(--seo-mute)]">Loading…</Text>;
  }

  if (!piece) {
    return (
      <div className="p-8">
        <Text className="text-lg font-medium text-[var(--seo-ink)]">Content piece not found</Text>
        <Text className="mt-2 text-sm text-[var(--seo-mute)]">This URL may be invalid or the piece was deleted.</Text>
        <Link href="/content" className="mt-6 inline-block text-sm text-[var(--seo-accent-dim)] hover:underline">
          ← Back to content list
        </Link>
      </div>
    );
  }

  const staleMonths = Math.max(0, differenceInMonths(new Date(), new Date(piece.updatedAt)));
  const isStale = staleMonths >= 12;
  const canRefresh = piece.status === "PUBLISHED" || piece.status === "APPROVED";

  const clientIdForPiece = pieceClientId ?? activeClientId;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-16 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <Link href="/content" className="text-sm text-[var(--seo-accent-dim)] hover:underline">
            ← Content list
          </Link>
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <input
              className="seo-display min-w-[12rem] flex-1 border-b-2 border-transparent bg-transparent text-2xl font-semibold tracking-tight text-[var(--seo-ink)] outline-none focus:border-[var(--seo-accent)]"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => void saveTitle()}
            />
          </div>
          <Text className="mt-2 flex items-center gap-2 text-sm text-[var(--seo-mute)]">
            <span className="font-medium text-[var(--seo-ink)]">{piece.type.replace(/_/g, " ")}</span>
            <ModelBadge model={piece.modelUsed} />
            {isStale ? <StaleBadge months={staleMonths} /> : null}
            {piece.isRefresh ? <RefreshedBadge label={`REFRESHED ${new Date(piece.updatedAt).toLocaleDateString()}`} /> : null}
            {piece.blogSubtype ? ` · ${piece.blogSubtype.replace(/_/g, " ")}` : ""}
            {piece.pageType ? ` · ${piece.pageType}` : ""}
          </Text>
        </div>

        {isStale ? (
          <Card className="border border-amber-200 bg-amber-50/70 p-3">
            <Text className="text-sm text-amber-900">
              This content was last updated {new Date(piece.updatedAt).toLocaleDateString()} ({staleMonths} months ago). Consider refreshing it.
            </Text>
            {canRefresh ? (
              <div className="mt-2">
                <Button size="sm" className="bg-amber-600 text-white" onPress={() => router.push(`/content/${piece.id}/refresh`)}>
                  Start Refresh
                </Button>
              </div>
            ) : null}
          </Card>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Text className="text-xs font-medium uppercase text-[var(--seo-mute)]">Status</Text>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusBadgeClass(piece.status)}`}
          >
            {statusSelectLabel(piece.status)}
          </span>
          {allowedNextStatuses(piece.status).length > 0 ? (
            <>
              <select
                className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                value={nextStatusDraft}
                disabled={statusPending}
                onChange={(e) => {
                  const v = e.target.value as ContentStatus;
                  if (!v) return;
                  setNextStatusDraft(v);
                  void changeStatus(v);
                }}
              >
                <option value="" disabled>
                  Move to…
                </option>
                {allowedNextStatuses(piece.status).map((s) => (
                  <option key={s} value={s}>
                    {statusSelectLabel(s)}
                    {piece.status === "DRAFT" && s === "IN_REVIEW" ? " (QA pass or override)" : ""}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <Text className="text-xs text-[var(--seo-mute)]">
              {piece.status === "PLANNED" || piece.status === "GENERATING"
                ? "Generation updates this automatically."
                : "No manual moves from here."}
            </Text>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onPress={() => {
              const ed = editorRef.current;
              if (!ed) return;
              const isMostlyPlainText =
                piece.type === "LINKEDIN" ||
                piece.type === "INSTAGRAM" ||
                piece.type === "FACEBOOK" ||
                piece.type === "TWITTER" ||
                piece.type === "REDDIT" ||
                piece.type === "EMAIL" ||
                piece.type === "PRODUCT";
              if (isMostlyPlainText) ed.copyPlainText();
              else ed.copyMarkdown();
            }}
          >
            Copy
          </Button>
          <Button
            variant="secondary"
            onPress={async () => {
              try {
                if (!clientIdForPiece) throw new Error("No client selected");
                const res = await fetch(`/api/clients/${clientIdForPiece}/content/${piece.id}/export/docx`, {
                  credentials: "include",
                });
                if (!res.ok) {
                  const j = await res.json().catch(() => ({}));
                  throw new Error((j as { error?: string }).error ?? "Export failed");
                }
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                const name = (piece.title || "content").trim() || "content";
                a.download = `${name}.docx`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              } catch (e) {
                toast.danger(e instanceof Error ? e.message : "Could not export DOCX");
              }
            }}
          >
            Download .docx
          </Button>
          <Button variant="secondary" onPress={() => setVersionsOpen(true)}>
            Version history
          </Button>
          {canRefresh ? (
            <Button variant="secondary" onPress={() => router.push(`/content/${piece.id}/refresh`)}>
              Refresh Content
            </Button>
          ) : null}
          {piece.isRefresh ? (
            <Button
              variant="secondary"
              onPress={async () => {
                const res = await fetch(`/api/clients/${activeClientId}/content/${piece.id}/flag-refresh`, {
                  method: "PUT",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ flag: false }),
                });
                if (res.ok) void load();
              }}
            >
              Unflag Refresh
            </Button>
          ) : canRefresh ? (
            <Button
              variant="secondary"
              onPress={async () => {
                const res = await fetch(`/api/clients/${activeClientId}/content/${piece.id}/flag-refresh`, {
                  method: "PUT",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ flag: true, publishedUrl: piece.publishedUrl ?? null }),
                });
                if (res.ok) void load();
              }}
            >
              Flag for Refresh
            </Button>
          ) : null}
          <Button variant="secondary" onPress={() => router.push(`/content/generate?regenerate=${piece.id}`)}>
            Regenerate
          </Button>
        </div>

        {isEmptyBody ? (
          <Card className="border border-dashed border-[var(--seo-border)] bg-amber-50/40 p-4">
            <Text className="text-sm text-[var(--seo-ink)]">
              No body content yet. Write in the editor below or use <strong>Regenerate</strong> to generate with AI.
            </Text>
          </Card>
        ) : null}

        {isSocialType || isEmail || isProduct ? (
          <Tabs variant="secondary" selectedKey={editorTab} onSelectionChange={(k) => setEditorTab(String(k))}>
            <Tabs.ListContainer className="border-b border-[var(--seo-border)]">
              <Tabs.List aria-label="Editor preview tabs">
                <Tabs.Tab
                  id="editor"
                  className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
                >
                  Editor
                </Tabs.Tab>
                <Tabs.Tab
                  id="preview"
                  className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
                >
                  Preview
                </Tabs.Tab>
                {isEmail ? (
                  <Tabs.Tab
                    id="email-preview"
                    className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
                  >
                    Email Preview
                  </Tabs.Tab>
                ) : null}
                {isProduct ? (
                  <Tabs.Tab
                    id="product-preview"
                    className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
                  >
                    Product Preview
                  </Tabs.Tab>
                ) : null}
              </Tabs.List>
            </Tabs.ListContainer>
            <Tabs.Panel id="editor" className="mt-4 outline-none">
              <TipTapEditor
                ref={editorRef}
                content={jsonContent}
                contentHtmlFallback={piece.contentHtml}
                contentPieceId={piece.id}
                clientId={activeClientId}
                contentType={piece.type}
                editable={piece.status !== "GENERATING"}
                onStatsChange={(s) => setEditorWords(s.words)}
                onChange={(_, html) => setEditorHtmlPreview(html)}
                onSave={() => void load()}
              />
            </Tabs.Panel>
            <Tabs.Panel id="preview" className="mt-4 outline-none">
              {isSocialType ? (
                <SocialPreviewRenderer
                  contentType={piece.type}
                  clientName={activeClient?.name ?? "Client"}
                  content={editorHtmlPreview || piece.contentHtml || ""}
                  subreddit={piece.type === "REDDIT" && piece.promptUsed ? "community" : undefined}
                />
              ) : (
                <Text className="text-sm text-[var(--seo-mute)]">Use the content-specific preview tab.</Text>
              )}
            </Tabs.Panel>
            {isEmail ? (
              <Tabs.Panel id="email-preview" className="mt-4 outline-none">
                <EmailPreview
                  clientName={activeClient?.name ?? "Client"}
                  subject={piece.metaTitle ?? "Subject line"}
                  previewText={piece.metaDescription ?? "Preview text"}
                  body={(editorHtmlPreview || piece.contentHtml || "").replace(/<[^>]+>/g, "\n")}
                />
              </Tabs.Panel>
            ) : null}
            {isProduct ? (
              <Tabs.Panel id="product-preview" className="mt-4 outline-none">
                <ProductPreview
                  productName={(piece.title || "").replace(/^Product:\s*/i, "") || "Product"}
                  pricePoint={typeof piece.formFieldValues?.price_point === "string" ? piece.formFieldValues.price_point : ""}
                  content={(editorHtmlPreview || piece.contentHtml || "").replace(/<[^>]+>/g, "\n")}
                />
              </Tabs.Panel>
            ) : null}
          </Tabs>
        ) : (
          <TipTapEditor
            ref={editorRef}
            content={jsonContent}
            contentHtmlFallback={piece.contentHtml}
            contentPieceId={piece.id}
            clientId={clientIdForPiece ?? activeClientId ?? ""}
            contentType={piece.type}
            editable={piece.status !== "GENERATING"}
            onStatsChange={(s) => setEditorWords(s.words)}
            onSave={() => void load()}
          />
        )}

        {piece.systemPromptUsed ? (
          <details className="rounded-xl border border-[var(--seo-border)] bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-[var(--seo-ink)]">System prompt used</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap">
              {piece.systemPromptUsed}
            </pre>
          </details>
        ) : null}

        {piece.promptUsed ? (
          <details className="rounded-xl border border-[var(--seo-border)] bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-[var(--seo-ink)]">User prompt used</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap">
              {piece.promptUsed}
            </pre>
          </details>
        ) : null}
      </div>

      <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-[22rem]">
        <Accordion.Root
          key={piece.id}
          className="overflow-hidden rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm"
          defaultExpandedKeys={
            new Set(piece.qaPassed === false ? ["info", "qa", "meta"] : ["info", "qa"])
          }
        >
          <Accordion.Item id="info" className="border-b border-[var(--seo-border)]">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--seo-ink)]">
                Content info
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="px-0 pb-3">
                <ContentInfoSection
                  primaryKeyword={piece.primaryKeyword}
                  wordCountTarget={piece.wordCountTarget}
                  editorWordCount={editorWords}
                  modelUsed={piece.modelUsed}
                  templateLabel={templateLabel}
                  createdAt={piece.createdAt}
                  updatedAt={piece.updatedAt}
                />
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item id="qa" className="border-b border-[var(--seo-border)]">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--seo-ink)]">
                QA results
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="px-4 pb-4">
                <QAResultsPanel
                  qaNotes={piece.qaNotes}
                  qaPassed={piece.qaPassed}
                  contentPieceId={piece.id}
                  clientId={clientIdForPiece ?? activeClientId ?? ""}
                  contentType={piece.type}
                  primaryKeyword={piece.primaryKeyword}
                  wordCountTarget={piece.wordCountTarget}
                  ensureSaved={ensureSaved}
                  onRefresh={() => void load()}
                />
                <MemoryIndicator
                  clientId={clientIdForPiece ?? activeClientId ?? ""}
                  pieceId={piece.id}
                  status={piece.status}
                  changeRequestCount={piece.changeRequests?.length ?? 0}
                />
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item id="changes" className="border-b border-[var(--seo-border)]">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--seo-ink)]">
                Request AI changes
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="px-4 pb-4">
                {piece.contentHtml?.trim() && piece.status !== "GENERATING" ? (
                  <ChangeRequestPanel
                    clientId={clientIdForPiece ?? activeClientId ?? ""}
                    pieceId={piece.id}
                    editorRef={editorRef}
                    changeRequests={piece.changeRequests ?? []}
                    tokenUsageBreakdown={piece.tokenUsageBreakdown ?? []}
                    onUpdated={load}
                  />
                ) : (
                  <Text className="text-sm text-[var(--seo-mute)]">Generate content first to request changes.</Text>
                )}
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item id="meta" className="border-b border-[var(--seo-border)]">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--seo-ink)]">
                Meta tags
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="px-0 pb-3">
                <MetaTagsSection
                  clientId={clientIdForPiece ?? activeClientId ?? ""}
                  pieceId={piece.id}
                  metaTitle={piece.metaTitle}
                  metaDescription={piece.metaDescription}
                  onMetaSaved={() => void load()}
                />
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item id="tokens">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--seo-ink)]">
                Token usage
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="px-0 pb-2">
                {piece.tokenUsageTotals && piece.tokenUsageTotals.logCount > 0 ? (
                  <TokenUsageSidebarSection
                    tokenTotals={piece.tokenUsageTotals}
                    tokenBreakdown={piece.tokenUsageBreakdown}
                    modelUsed={piece.modelUsed}
                  />
                ) : (
                  <Text className="px-4 pb-4 text-sm text-[var(--seo-mute)]">No token logs for this piece yet.</Text>
                )}
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      </aside>

      <VersionHistory
        clientId={clientIdForPiece ?? activeClientId ?? ""}
        contentPieceId={piece.id}
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        onRestored={() => void load()}
      />
    </div>
  );
}

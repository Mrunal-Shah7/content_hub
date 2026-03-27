"use client";

import type { ContentType } from "@prisma/client";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { Button, Modal, Text } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { Check, Loader2, X } from "lucide-react";
import { getQAUiVisibility } from "@/lib/qaUiVisibility";
import type { QAStoredNotes, QAResult } from "@/types";

function parseQAStored(raw: unknown): QAStoredNotes | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.word_count !== "number") return null;
  return raw as QAStoredNotes;
}

function Row({
  ok,
  label,
  detail,
  warnOnly,
}: {
  ok: boolean;
  label: string;
  detail: ReactNode;
  warnOnly?: boolean;
}) {
  const tone = warnOnly ? "amber" : ok ? "emerald" : "red";
  const ring =
    tone === "amber"
      ? "border-amber-200/90 bg-amber-50/50"
      : ok
        ? "border-emerald-200/80 bg-emerald-50/35"
        : "border-red-200/80 bg-red-50/40";
  return (
    <div className={`flex gap-3 rounded-lg border px-3 py-2.5 text-sm ${ring}`}>
      <span className="mt-0.5 shrink-0" aria-hidden>
        {ok ? (
          <Check className="size-4 text-emerald-700" strokeWidth={2.5} />
        ) : (
          <X className={`size-4 ${warnOnly ? "text-amber-700" : "text-red-700"}`} strokeWidth={2.5} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-[var(--seo-ink)]">{label}</div>
        <div className="mt-0.5 text-[var(--seo-mute)]">{detail}</div>
      </div>
    </div>
  );
}

type Props = {
  qaNotes: unknown;
  qaPassed: boolean | null;
  contentPieceId: string;
  clientId: string;
  contentType: ContentType;
  primaryKeyword: string | null;
  wordCountTarget: number | null;
  ensureSaved: () => Promise<boolean>;
  onRefresh: () => void;
};

export function QAResultsPanel({
  qaNotes: qaNotesRaw,
  qaPassed,
  contentPieceId,
  clientId,
  contentType,
  primaryKeyword,
  wordCountTarget,
  ensureSaved,
  onRefresh,
}: Props) {
  const [running, setRunning] = useState(false);
  const [fixLoading, setFixLoading] = useState(false);
  const [fixPromptLoading, setFixPromptLoading] = useState(false);
  const [fixSystemPrompt, setFixSystemPrompt] = useState<string | null>(null);
  const [fixUserPrompt, setFixUserPrompt] = useState<string | null>(null);
  const overrideModal = useOverlayState();
  const fixPreviewModal = useOverlayState();
  const [overrideReason, setOverrideReason] = useState("");
  const [overridePending, setOverridePending] = useState(false);

  const stored = parseQAStored(qaNotesRaw);
  const qa = stored as QAResult | null;
  const vis = getQAUiVisibility(contentType);

  const headerLabel =
    qaPassed === true && stored?.overridden
      ? "PASSED (overridden)"
      : qaPassed === true
        ? "PASSED"
        : qaPassed === false
          ? "FAILED"
          : "NOT RUN";

  const headerClass =
    qaPassed === true
      ? stored?.overridden
        ? "bg-amber-100 text-amber-950 ring-amber-300/60"
        : "bg-emerald-100 text-emerald-950 ring-emerald-300/60"
      : qaPassed === false
        ? "bg-red-100 text-red-950 ring-red-300/60"
        : "bg-slate-200 text-slate-800 ring-slate-400/40";

  const runQA = useCallback(async () => {
    setRunning(true);
    try {
      if (!(await ensureSaved())) {
        toast.danger("Save your changes before running QA.");
        return;
      }
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/qa`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.danger((j as { error?: string }).error ?? "QA failed");
        return;
      }
      toast.success("QA updated.");
      onRefresh();
    } catch {
      toast.danger("QA request failed.");
    } finally {
      setRunning(false);
    }
  }, [clientId, contentPieceId, ensureSaved, onRefresh]);

  const openFixPreview = useCallback(async () => {
    try {
      if (!(await ensureSaved())) {
        toast.danger("Save your changes before running auto-fix.");
        return;
      }
      setFixPromptLoading(true);
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/qa/fix`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.danger((j as { error?: string }).error ?? "Could not load fix prompts");
        return;
      }
      const payload = j as { systemPrompt?: string; userPrompt?: string };
      setFixSystemPrompt(payload.systemPrompt ?? "");
      setFixUserPrompt(payload.userPrompt ?? "");
      fixPreviewModal.open();
    } catch {
      toast.danger("Could not load fix prompts.");
    } finally {
      setFixPromptLoading(false);
    }
  }, [clientId, contentPieceId, ensureSaved, fixPreviewModal]);

  const runFixWithAI = useCallback(async () => {
    try {
      setFixLoading(true);
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/qa/fix`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.danger((j as { error?: string }).error ?? "Auto-fix failed");
        return;
      }
      const nextQa = (j as { qa?: QAResult }).qa;
      toast.success(
        nextQa?.overall_pass
          ? "Content revised — QA passed. Review in the editor."
          : "Content revised — QA re-ran; some issues may remain.",
      );
      fixPreviewModal.close();
      onRefresh();
    } catch {
      toast.danger("Auto-fix request failed.");
    } finally {
      setFixLoading(false);
    }
  }, [clientId, contentPieceId, fixPreviewModal, onRefresh]);

  const submitOverride = async () => {
    setOverridePending(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/qa/override`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ override: true, reason: overrideReason.trim() || undefined }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.danger((j as { error?: string }).error ?? "Override failed");
        return;
      }
      toast.success("QA overridden — sent for review.");
      overrideModal.close();
      setOverrideReason("");
      onRefresh();
    } catch {
      toast.danger("Override request failed.");
    } finally {
      setOverridePending(false);
    }
  };

  const keyword = primaryKeyword?.trim() || "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Text className="text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">QA results</Text>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${headerClass}`}
        >
          {headerLabel}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {qaPassed === false ? (
          <>
            <Button
              size="sm"
              className="bg-violet-600 font-semibold text-white"
              onPress={() => void openFixPreview()}
              isDisabled={running || fixLoading || fixPromptLoading || !qa || qa.overall_pass}
              isPending={fixPromptLoading}
            >
              {fixPromptLoading ? (
                <>
                  <Loader2 className="mr-1 size-4 animate-spin" aria-hidden />
                  Preparing…
                </>
              ) : (
                "Fix with AI"
              )}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="border border-amber-400/60 bg-amber-50 font-semibold text-amber-950"
              onPress={() => overrideModal.open()}
              isDisabled={running || fixLoading}
            >
              Override QA
            </Button>
            <Button
              size="sm"
              className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              onPress={() => void runQA()}
              isDisabled={running || fixLoading}
            >
              {running ? (
                <>
                  <Loader2 className="mr-1 size-4 animate-spin" aria-hidden />
                  Running…
                </>
              ) : (
                "Re-run QA"
              )}
            </Button>
          </>
        ) : qaPassed === true ? (
          <Button
            size="sm"
            className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
            onPress={() => void runQA()}
            isDisabled={running || fixLoading}
          >
            {running ? (
              <>
                <Loader2 className="mr-1 size-4 animate-spin" aria-hidden />
                Running QA checks…
              </>
            ) : (
              "Re-run QA"
            )}
          </Button>
        ) : null}
      </div>

      {qaPassed === null && !stored ? (
        <div className="rounded-lg border border-dashed border-[var(--seo-border)] bg-slate-50/50 p-4">
          <Text className="text-sm text-[var(--seo-mute)]">
            No automated QA has run yet. Save the editor, then run a check on the saved body.
          </Text>
          <Button
            size="sm"
            className="mt-3 bg-slate-800 font-semibold text-white"
            onPress={() => void runQA()}
            isDisabled={running}
          >
            {running ? "Running…" : "Run QA check"}
          </Button>
        </div>
      ) : null}

      {qa ? (
        <div className="space-y-2">
          {vis.wordCount ? (
            <Row
              ok={qa.word_count_check}
              label="Word count"
              detail={
                qa.word_count_check ? (
                  <>
                    Word count: {qa.word_count}
                    {wordCountTarget != null ? ` (target: ${wordCountTarget}) ✓` : ""}
                  </>
                ) : (
                  <>
                    Word count: {qa.word_count}
                    {wordCountTarget != null
                      ? ` — target was ${wordCountTarget} (outside ±15% range)`
                      : " — target not set"}
                  </>
                )
              }
            />
          ) : null}

          {vis.keywordH1 ? (
            <Row
              ok={keyword ? qa.keyword_in_h1 : true}
              label="Keyword in H1"
              detail={
                keyword ? (
                  qa.keyword_in_h1 ? (
                    "Primary keyword found in H1 ✓"
                  ) : (
                    <>Primary keyword &apos;{keyword}&apos; NOT found in H1</>
                  )
                ) : (
                  "No primary keyword on this piece — skipped ✓"
                )
              }
            />
          ) : null}

          {vis.keywordFirst100 ? (
            <Row
              ok={keyword ? qa.keyword_in_first_100 : true}
              label="Keyword in first 100 words"
              detail={
                keyword
                  ? qa.keyword_in_first_100
                    ? "Keyword appears in the first 100 words ✓"
                    : "Keyword missing from first 100 words"
                  : "No primary keyword — skipped ✓"
              }
            />
          ) : null}

          {vis.keywordDensity ? (
            <div className="rounded-lg border border-slate-200/90 bg-white/80 px-3 py-2.5 text-sm text-[var(--seo-mute)]">
              <span className="font-semibold text-[var(--seo-ink)]">Keyword density</span>
              <span className="mx-2">·</span>
              {qa.keyword_density}%
            </div>
          ) : null}

          {vis.metaTitle ? (
            <Row
              ok={qa.meta_title_check}
              label="Meta title"
              detail={
                <>
                  {qa.meta_title_check
                    ? `Meta title: ${qa.meta_title_length} chars (50–60) ✓`
                    : `Meta title: ${qa.meta_title_length} chars — should be 50–60`}
                  {qa.meta_title ? (
                    <span className="mt-1 block rounded bg-slate-100/90 px-2 py-1 font-mono text-xs text-[var(--seo-ink)]">
                      {qa.meta_title}
                    </span>
                  ) : null}
                </>
              }
            />
          ) : null}

          {vis.metaDescription ? (
            <Row
              ok={qa.meta_description_check}
              label="Meta description"
              detail={
                <>
                  {qa.meta_description_check
                    ? `Meta description: ${qa.meta_description_length} chars (150–160) ✓`
                    : `Meta description: ${qa.meta_description_length} chars — should be 150–160`}
                  {qa.meta_description ? (
                    <span className="mt-1 block rounded bg-slate-100/90 px-2 py-1 text-xs text-[var(--seo-ink)]">
                      {qa.meta_description}
                    </span>
                  ) : null}
                </>
              }
            />
          ) : null}

          {vis.banned ? (
            <Row
              ok={qa.banned_words_found.length === 0}
              label="Banned words"
              detail={
                qa.banned_words_found.length === 0 ? (
                  "No banned words found ✓"
                ) : (
                  <span>
                    Banned words found:{" "}
                    {qa.banned_words_found.map((w) => (
                      <span
                        key={w}
                        className="mr-1 mt-1 inline-block rounded bg-red-200/80 px-2 py-0.5 text-xs font-medium text-red-950"
                      >
                        {w}
                      </span>
                    ))}
                  </span>
                )
              }
            />
          ) : null}

          {vis.banned && qa.banned_word_sentences.length > 0 ? (
            <details className="rounded-lg border border-red-200/70 bg-red-50/30 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium text-red-950">Sentences containing banned wording</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--seo-ink)]">
                {qa.banned_word_sentences.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          ) : null}

          {vis.vague ? (
            <Row
              ok={qa.vague_claims.length === 0}
              label="Vague claims"
              warnOnly={qa.vague_claims.length > 0}
              detail={
                qa.vague_claims.length === 0
                  ? "No vague claims detected ✓"
                  : "Vague claims detected — consider adding specifics or citations."
              }
            />
          ) : null}

          {vis.vague && qa.vague_claims.length > 0 ? (
            <details className="rounded-lg border border-amber-200/80 bg-amber-50/25 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium text-amber-950">Flagged sentences</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--seo-ink)]">
                {qa.vague_claims.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          ) : null}

          {vis.opening ? (
            <Row
              ok={qa.opening_check}
              label="Opening"
              detail={
                qa.opening_check
                  ? "Opening reads strong ✓"
                  : "Opening may be a definition or “In today’s…” — consider rewriting."
              }
            />
          ) : null}

          {vis.structure ? (
            <Row
              ok={qa.structure_check}
              label="Structure"
              detail={
                qa.structure_check
                  ? "H1 + at least 3 H2s + CTA present ✓"
                  : "Missing structural elements (H1, 3+ H2s, or CTA)."
              }
            />
          ) : null}
        </div>
      ) : null}

      {qa && !qa.overall_pass && qa.priority_fixes.length > 0 ? (
        <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-4 shadow-sm">
          <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Priority fixes</Text>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-[var(--seo-ink)]">
            {qa.priority_fixes.map((fix, i) => (
              <li key={i}>{fix}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {qa?.notes ? (
        <div className="rounded-lg border border-slate-200 bg-white/70 p-3 text-sm text-[var(--seo-mute)]">
          <span className="font-semibold text-[var(--seo-ink)]">Auditor notes · </span>
          {qa.notes}
        </div>
      ) : null}

      {stored?.override_reason ? (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 text-sm text-amber-950">
          <span className="font-semibold">Override reason · </span>
          {stored.override_reason}
        </div>
      ) : null}

      <Modal.Root state={overrideModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="md">
            <Modal.Dialog aria-label="Override QA">
              <Modal.Header className="flex flex-col gap-1">
                <Modal.Heading>Override QA failure?</Modal.Heading>
                <Text className="text-sm text-[var(--seo-mute)]">
                  Use when you accept the flagged issues. The piece moves to In review.
                </Text>
              </Modal.Header>
              <Modal.Body>
                <label className="text-xs font-medium text-[var(--seo-mute)]">Reason (optional)</label>
                <textarea
                  className="mt-1 min-h-[6rem] w-full rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Client wants a shorter intro despite word count."
                />
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button variant="secondary" type="button" onPress={() => overrideModal.close()}>
                  Cancel
                </Button>
                <Button
                  className="bg-amber-600 font-semibold text-white"
                  onPress={() => void submitOverride()}
                  isPending={overridePending}
                >
                  Confirm override
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={fixPreviewModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Review fix prompts">
              <Modal.Header className="flex flex-col gap-1">
                <Modal.Heading>Review prompts before AI fix</Modal.Heading>
                <Text className="text-sm text-[var(--seo-mute)]">
                  These prompts will be sent to Claude when you confirm.
                </Text>
              </Modal.Header>
              <Modal.Body className="space-y-3">
                <div>
                  <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">System prompt</Text>
                  <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap">
                    {fixSystemPrompt ?? ""}
                  </pre>
                </div>
                <div>
                  <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">User prompt</Text>
                  <pre className="mt-1 max-h-56 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap">
                    {fixUserPrompt ?? ""}
                  </pre>
                </div>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button variant="secondary" onPress={() => fixPreviewModal.close()} isDisabled={fixLoading}>
                  Cancel
                </Button>
                <Button
                  className={fixLoading ? "bg-slate-300 font-semibold text-slate-600" : "bg-violet-600 font-semibold text-white"}
                  onPress={() => void runFixWithAI()}
                  isDisabled={fixLoading}
                >
                  {fixLoading ? (
                    <>
                      <Loader2 className="mr-1 size-4 animate-spin" aria-hidden />
                      Running fix…
                    </>
                  ) : (
                    "Confirm & run fix"
                  )}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

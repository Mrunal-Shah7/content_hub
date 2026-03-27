"use client";

import type { ChangeRequestStatus } from "@prisma/client";
import { Accordion, Button, Input, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { useCallback, useState } from "react";
import { applySectionEdit } from "@/lib/sectionEdit";
import { highlightChangedBlocksForEditor } from "@/lib/htmlDiff";
import type { TipTapEditorHandle } from "@/components/content/TipTapEditor";

type CrRow = {
  id: string;
  request: string;
  sectionEdited: string | null;
  status: ChangeRequestStatus;
  createdAt: string;
};

type Props = {
  clientId: string;
  pieceId: string;
  editorRef: React.RefObject<TipTapEditorHandle | null>;
  changeRequests: CrRow[];
  tokenUsageBreakdown: Array<{
    purpose: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    maxTokensSent: number;
    costEstimate: number | null;
    createdAt: string;
  }>;
  onUpdated: () => void | Promise<void>;
};

function matchEditUsage(
  crCreatedAt: string,
  breakdown: Props["tokenUsageBreakdown"],
): Props["tokenUsageBreakdown"][number] | null {
  const t = new Date(crCreatedAt).getTime();
  if (!Number.isFinite(t)) return null;
  const candidates = breakdown
    .filter((b) => b.purpose === "content_edit")
    .map((b) => ({ row: b, dt: new Date(b.createdAt).getTime() - t }))
    .filter((x) => Number.isFinite(x.dt) && x.dt >= -30_000 && x.dt <= 10 * 60_000); // -30s .. +10m
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => Math.abs(a.dt) - Math.abs(b.dt));
  return candidates[0]!.row;
}

export function ChangeRequestPanel({
  clientId,
  pieceId,
  editorRef,
  changeRequests,
  tokenUsageBreakdown,
  onUpdated,
}: Props) {
  const [request, setRequest] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  const [lastUndoId, setLastUndoId] = useState<string | null>(null);

  const applyChange = useCallback(async () => {
    const ed = editorRef.current;
    if (!ed || !request.trim()) {
      toast.danger("Enter a change request.");
      return;
    }
    setLoading(true);
    setPendingSection(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${pieceId}/request-change`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: request.trim() }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        changeRequestId?: string;
        sectionEdited?: string;
        editedContent?: string;
        updatedHtml?: string;
        changeSummary?: string;
        usedSectionExtraction?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(j.error ?? "Request failed");
      }
      if (!j.editedContent || !j.changeRequestId || !j.sectionEdited) {
        throw new Error("Invalid response");
      }
      setPendingSection(j.sectionEdited);
      const fullHtml = ed.getHtml();
      const updatedHtml =
        typeof j.updatedHtml === "string" && j.updatedHtml.trim()
          ? j.updatedHtml
          : (() => {
              const result = applySectionEdit(fullHtml, j.sectionEdited!, j.editedContent!);
              if ("error" in result) return null;
              return result.html;
            })();
      if (!updatedHtml) {
        toast.warning("Could not surgically apply edit. The edited section was copied to clipboard.");
        void navigator.clipboard.writeText(j.editedContent);
        setRequest("");
        await onUpdated();
        return;
      }

      // Save the real content (unhighlighted), then re-render a highlighted view (not persisted).
      ed.setHtmlFromHtml(updatedHtml);
      const note = `AI edit: ${j.changeSummary ?? "Applied AI edit"}`;
      const saved = await ed.saveWithChangeNote(note);
      if (saved) {
        toast.success(`Applied: ${j.changeSummary ?? "AI edit"}`);
        setLastUndoId(j.changeRequestId);
      }
      setRequest("");
      await onUpdated();
      if (saved) {
        const { highlightedHtml, changedCount } = highlightChangedBlocksForEditor(fullHtml, updatedHtml, {
          color: "#FEF08A",
        });
        if (changedCount > 0) {
          ed.setHtmlFromHtml(highlightedHtml, { markSaved: true });
          // Auto-clear highlights after a short window.
          setTimeout(() => {
            try {
              ed.setHtmlFromHtml(updatedHtml, { markSaved: true });
            } catch {
              /* ignore */
            }
          }, 5000);
        }
      }
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Change request failed");
    } finally {
      setLoading(false);
      setPendingSection(null);
    }
  }, [clientId, pieceId, editorRef, request, onUpdated]);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--seo-border)] bg-slate-50/50 p-4">
      <Text className="text-sm font-semibold text-[var(--seo-ink)]">Request AI changes</Text>
      <Text className="text-xs text-[var(--seo-mute)]">
        Describe a change (e.g. &quot;Make the opening funnier&quot;). Only the relevant section is edited.
      </Text>
      <div className="flex flex-col gap-2">
        <Input
          className="w-full"
          placeholder="Describe the change you want (e.g. 'Add more stats to the results section')"
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          disabled={loading}
        />
        <Button
          className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
          type="button"
          onPress={() => void applyChange()}
          isPending={loading}
          isDisabled={!request.trim()}
        >
          Apply change
        </Button>
      </div>
      {loading ? (
        <Text className="text-xs text-[var(--seo-mute)]">
          {pendingSection ? `Applying change to: ${pendingSection}…` : "Working…"}
        </Text>
      ) : null}

      {lastUndoId ? (
        <Button
          size="sm"
          variant="secondary"
          type="button"
          onPress={async () => {
            try {
              const r = await fetch(
                `/api/clients/${clientId}/content/${pieceId}/change-requests/${lastUndoId}`,
                {
                  method: "PATCH",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status: "REJECTED" }),
                },
              );
              if (!r.ok) throw new Error();
              toast.success("Change request marked rejected. Restore the prior version from Version history if needed.");
              setLastUndoId(null);
              onUpdated();
            } catch {
              toast.danger("Could not update change request.");
            }
          }}
        >
          Undo last edit (mark rejected)
        </Button>
      ) : null}

      {changeRequests.length > 0 ? (
        <Accordion.Root>
          <Accordion.Item id="cr-hist" className="border-t border-[var(--seo-border)] pt-3">
            <Accordion.Heading>
              <Accordion.Trigger className="flex w-full items-center justify-between text-left text-sm font-medium text-[var(--seo-ink)]">
                Edit history ({changeRequests.length})
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="space-y-2 text-xs text-[var(--seo-mute)]">
                {changeRequests.map((cr) => (
                  <div key={cr.id} className="rounded border border-[var(--seo-border)] bg-white p-2">
                    <div className="font-medium text-[var(--seo-ink)]">{cr.request}</div>
                    <div>Section: {cr.sectionEdited ?? "—"}</div>
                    <div>
                      {new Date(cr.createdAt).toLocaleString()} · {cr.status}
                    </div>
                    {(() => {
                      const m = matchEditUsage(cr.createdAt, tokenUsageBreakdown);
                      if (!m) return null;
                      const cost = m.costEstimate ?? 0;
                      return (
                        <div className="mt-1 text-[11px] text-[var(--seo-mute)]">
                          Tokens: {m.totalTokens.toLocaleString()} (in: {m.inputTokens.toLocaleString()}, out:{" "}
                          {m.outputTokens.toLocaleString()}) · Cost: ~${cost.toFixed(4)}
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ) : null}
    </div>
  );
}

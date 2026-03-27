"use client";

import { formatDistanceToNow } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { Button, Modal, Text } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import type { JSONContent } from "@tiptap/core";
import { TipTapEditor } from "@/components/content/TipTapEditor";
import { highlightChangedBlocks } from "@/lib/htmlDiff";

export type VersionListItem = {
  id: string;
  versionNumber: number;
  promptUsed: string | null;
  editedBy: string | null;
  editedByName: string | null;
  changeNote: string | null;
  createdAt: string;
};

type Props = {
  clientId: string;
  contentPieceId: string;
  open: boolean;
  onClose: () => void;
  onRestored: () => void;
};

export function VersionHistory({ clientId, contentPieceId, open, onClose, onRestored }: Props) {
  const [items, setItems] = useState<VersionListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const previewModal = useOverlayState();
  const confirmModal = useOverlayState();
  const [previewJson, setPreviewJson] = useState<JSONContent | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState<string | null>(null);
  const [previewHighlightedHtml, setPreviewHighlightedHtml] = useState<string | null>(null);
  const [previewChangedCount, setPreviewChangedCount] = useState<number>(0);
  const [highlightMode, setHighlightMode] = useState(true);
  const [restoreTarget, setRestoreTarget] = useState<VersionListItem | null>(null);

  const load = useCallback(async () => {
    if (!clientId || !contentPieceId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/versions`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load versions");
      const data = (await res.json()) as VersionListItem[];
      setItems(data);
    } catch {
      toast.danger("Could not load version history.");
    } finally {
      setLoading(false);
    }
  }, [clientId, contentPieceId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const openPreview = async (versionId: string) => {
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}/versions/${versionId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Load failed");
      const v = (await res.json()) as { contentJson: unknown; contentHtml: string; promptUsed: string | null };
      setPreviewJson(v.contentJson as JSONContent);
      setPreviewHtml(v.contentHtml);
      setPreviewPrompt(v.promptUsed ?? null);

      // Best-effort highlighting: compare against the previous version if available.
      const row = items.find((it) => it.id === versionId) ?? null;
      const prevRow = row ? items.find((it) => it.versionNumber === row.versionNumber - 1) ?? null : null;
      let prevHtml = "";
      if (prevRow) {
        const prevRes = await fetch(
          `/api/clients/${clientId}/content/${contentPieceId}/versions/${prevRow.id}`,
          { credentials: "include" },
        );
        if (prevRes.ok) {
          const prev = (await prevRes.json()) as { contentHtml: string };
          prevHtml = prev.contentHtml ?? "";
        }
      }
      if (v.contentHtml) {
        const diff = highlightChangedBlocks(prevHtml, v.contentHtml);
        setPreviewHighlightedHtml(diff.highlightedHtml);
        setPreviewChangedCount(diff.changedCount);
      } else {
        setPreviewHighlightedHtml(null);
        setPreviewChangedCount(0);
      }

      previewModal.open();
    } catch {
      toast.danger("Could not load version.");
    }
  };

  const requestRestore = (row: VersionListItem) => {
    setRestoreTarget(row);
    confirmModal.open();
  };

  const doRestore = async () => {
    if (!restoreTarget) return;
    try {
      const res = await fetch(
        `/api/clients/${clientId}/content/${contentPieceId}/versions/${restoreTarget.id}/restore`,
        { method: "POST", credentials: "include" },
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Restore failed");
      }
      toast.success(`Restored from version ${restoreTarget.versionNumber}`);
      confirmModal.close();
      setRestoreTarget(null);
      onClose();
      onRestored();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Restore failed");
    }
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 flex justify-end bg-black/30" role="presentation" onClick={onClose}>
        <div
          className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--seo-border)] bg-[var(--seo-panel)] p-4 shadow-xl"
          role="dialog"
          aria-label="Version history"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <Text className="text-lg font-semibold text-[var(--seo-ink)]">Version history</Text>
            <Button size="sm" variant="secondary" onPress={onClose}>
              Close
            </Button>
          </div>
          {loading ? (
            <Text className="text-sm text-[var(--seo-mute)]">Loading…</Text>
          ) : items.length === 0 ? (
            <Text className="text-sm text-[var(--seo-mute)]">No versions yet.</Text>
          ) : (
            <ul className="space-y-3">
              {items.map((row) => (
                <li
                  key={row.id}
                  className="rounded-lg border border-[var(--seo-border)] bg-white p-3 text-sm shadow-sm"
                >
                  <div className="font-medium text-[var(--seo-ink)]">Version {row.versionNumber}</div>
                  <div className="mt-1 text-xs text-[var(--seo-mute)]">
                    {formatDistanceToNow(new Date(row.createdAt), { addSuffix: true })}
                    {" · "}
                    {new Date(row.createdAt).toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[var(--seo-mute)]">
                    {row.editedByName ?? row.editedBy ?? "Unknown"}
                  </div>
                  {row.changeNote ? (
                    <div className="mt-1 text-xs italic text-[var(--seo-ink)]">{row.changeNote}</div>
                  ) : null}
                  {row.promptUsed ? (
                    <div className="mt-1 line-clamp-2 text-xs text-[var(--seo-mute)]">
                      Prompt: {row.promptUsed}
                    </div>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onPress={() => void openPreview(row.id)}>
                      Preview
                    </Button>
                    <Button size="sm" className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => requestRestore(row)}>
                      Restore
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal.Root state={previewModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container
            placement="center"
            size="full"
            className="h-[85vh] w-[90vw] max-w-none"
          >
            <Modal.Dialog aria-label="Version preview">
              <Modal.Header>
                <Modal.Heading>Preview version</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="h-[calc(85vh-8rem)] overflow-y-auto">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm">
                  <span className="text-[var(--seo-mute)]">
                    {highlightMode
                      ? previewChangedCount > 0
                        ? `Highlighted changes: ${previewChangedCount}`
                        : "No changed blocks detected"
                      : "Highlighting off"}
                  </span>
                  <label className="flex items-center gap-2 text-xs text-[var(--seo-ink)]">
                    <input
                      type="checkbox"
                      checked={highlightMode}
                      onChange={(e) => setHighlightMode(e.target.checked)}
                    />
                    Highlight changes
                  </label>
                </div>
                {previewPrompt ? (
                  <details className="mb-3 rounded-lg border border-[var(--seo-border)] bg-slate-50 p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--seo-ink)]">Prompt used</summary>
                    <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-white p-2 text-xs whitespace-pre-wrap">
                      {previewPrompt}
                    </pre>
                  </details>
                ) : null}
                {highlightMode && previewHighlightedHtml ? (
                  <div
                    className="rounded-xl border border-[var(--seo-border)] bg-white p-4"
                    dangerouslySetInnerHTML={{ __html: previewHighlightedHtml }}
                  />
                ) : previewJson ? (
                  <TipTapEditor
                    content={previewJson}
                    contentHtmlFallback={previewHtml}
                    contentPieceId={contentPieceId}
                    clientId={clientId}
                    editable={false}
                  />
                ) : null}
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => previewModal.close()}>
                  Close preview
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={confirmModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Confirm restore">
              <Modal.Header>
                <Modal.Heading>Restore this version?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>
                  This will create a new version with the content from Version {restoreTarget?.versionNumber ?? ""}.
                </Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button variant="secondary" onPress={() => confirmModal.close()}>
                  Cancel
                </Button>
                <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void doRestore()}>
                  Restore
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { differenceInMonths } from "date-fns";
import { Button, Modal, Text } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { ContentList, type ContentListRow } from "@/components/content/ContentList";
import { useClientContext } from "@/components/providers/ClientProvider";

export default function ContentPage() {
  const { activeClientId } = useClientContext();
  const [rows, setRows] = useState<ContentListRow[]>([]);
  const [filter, setFilter] = useState<"ALL" | "SOCIAL" | "NEEDS_REFRESH">("ALL");
  const [loading, setLoading] = useState(true);
  const delModal = useOverlayState();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!activeClientId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/content?limit=50`, { credentials: "include" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: (ContentListRow & { assignedTo?: { name: string } | null })[];
      };
      setRows(
        data.items.map(({ assignedTo, ...rest }) => ({
          ...rest,
          assignedWriterName: assignedTo?.name ?? null,
        })),
      );
    } finally {
      setLoading(false);
    }
  }, [activeClientId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const confirmDelete = (id: string) => {
    setDeleteId(id);
    delModal.open();
  };

  const visibleRows =
    filter === "SOCIAL"
      ? rows.filter((r) =>
          r.type === "LINKEDIN" ||
          r.type === "INSTAGRAM" ||
          r.type === "FACEBOOK" ||
          r.type === "TWITTER" ||
          r.type === "REDDIT",
        )
      : filter === "NEEDS_REFRESH"
        ? rows.filter((r) => Boolean(r.isRefresh) || differenceInMonths(new Date(), new Date(r.updatedAt)) >= 12)
      : rows;

  const executeDelete = async () => {
    if (!activeClientId || !deleteId) return;
    const res = await fetch(`/api/clients/${activeClientId}/content/${deleteId}`, {
      method: "DELETE",
      credentials: "include",
    });
    delModal.close();
    setDeleteId(null);
    if (!res.ok) {
      toast.danger("Delete failed.");
      return;
    }
    toast.success("Deleted.");
    void refresh();
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="rounded-2xl border border-[var(--seo-border)] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Content</h1>
          <Text className="mt-1 text-[var(--seo-mute)]">Generated pieces for the active workspace.</Text>
          </div>
          {activeClientId ? (
            <Link
              href="/content/generate"
              className="inline-flex items-center justify-center rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)] shadow-sm transition hover:opacity-95"
            >
              Generate new content
            </Link>
          ) : null}
        </div>

        {activeClientId ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--seo-border)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${filter === "ALL" ? "border-[var(--seo-accent)] bg-[var(--seo-accent)] text-white" : "border-[var(--seo-border)] text-[var(--seo-mute)] hover:bg-slate-50"}`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter("SOCIAL")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${filter === "SOCIAL" ? "border-[var(--seo-accent)] bg-[var(--seo-accent)] text-white" : "border-[var(--seo-border)] text-[var(--seo-mute)] hover:bg-slate-50"}`}
              >
                Social
              </button>
              <button
                type="button"
                onClick={() => setFilter("NEEDS_REFRESH")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${filter === "NEEDS_REFRESH" ? "border-[var(--seo-accent)] bg-[var(--seo-accent)] text-white" : "border-[var(--seo-border)] text-[var(--seo-mute)] hover:bg-slate-50"}`}
              >
                Needs Refresh
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/content/social"
                className="inline-flex items-center justify-center rounded-lg border border-[var(--seo-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--seo-ink)] hover:bg-slate-50"
              >
                Social Hub
              </Link>
              <Link
                href="/content/meta"
                className="inline-flex items-center justify-center rounded-lg border border-[var(--seo-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--seo-ink)] hover:bg-slate-50"
              >
                Meta Generator
              </Link>
              <Link
                href="/content/refresh"
                className="inline-flex items-center justify-center rounded-lg border border-[var(--seo-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--seo-ink)] hover:bg-slate-50"
              >
                Refresh Queue
              </Link>
            </div>
          </div>
        ) : null}
      </div>

      {!activeClientId ? (
        <Text className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/60 p-8 text-center text-[var(--seo-mute)]">
          Select a client from the navbar to view and create content.
        </Text>
      ) : (
        <ContentList
          rows={visibleRows}
          loading={loading}
          onDelete={confirmDelete}
          onToggleRefresh={async (id, nextFlag) => {
            const res = await fetch(`/api/clients/${activeClientId}/content/${id}/flag-refresh`, {
              method: "PUT",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ flag: nextFlag }),
            });
            if (!res.ok) {
              toast.danger("Refresh flag update failed.");
              return;
            }
            toast.success(nextFlag ? "Flagged for refresh." : "Refresh flag removed.");
            void refresh();
          }}
        />
      )}

      <Modal.Root state={delModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Delete content">
              <Modal.Header>
                <Modal.Heading>Delete content piece?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>This cannot be undone.</Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onPress={() => delModal.close()}>
                  Cancel
                </Button>
                <Button className="bg-red-600 text-white" onPress={() => void executeDelete()}>
                  Delete
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

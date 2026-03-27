"use client";

import { useEffect, useState } from "react";
import type { KeywordIntent, KeywordPriority, KeywordStatus } from "@prisma/client";
import { Button, Input, Modal, Text } from "@heroui/react";
import { toast, useOverlayState } from "@heroui/react";
import type { KeywordRow } from "./types";

type Props = {
  clientId: string;
  keyword: KeywordRow | null;
  clusters: string[];
  onSaved: () => void;
  onClose: () => void;
};

export function EditKeywordModal({ clientId, keyword, clusters, onSaved, onClose }: Props) {
  const modal = useOverlayState();
  const [form, setForm] = useState({
    keyword: "",
    monthlyVolume: "",
    difficulty: "",
    intent: "" as KeywordIntent | "",
    cluster: "",
    priority: "MEDIUM" as KeywordPriority,
    status: "NEW" as KeywordStatus,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!keyword) return;
    setForm({
      keyword: keyword.keyword,
      monthlyVolume: keyword.monthlyVolume == null ? "" : String(keyword.monthlyVolume),
      difficulty: keyword.difficulty == null ? "" : String(keyword.difficulty),
      intent: keyword.intent ?? "",
      cluster: keyword.cluster ?? "",
      priority: keyword.priority,
      status: keyword.status,
    });
    modal.open();
    setError(null);
  }, [keyword]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    modal.close();
    setError(null);
    onClose();
  };

  const save = async () => {
    if (!keyword) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/keywords/${keyword.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: form.keyword.trim(),
          monthlyVolume: form.monthlyVolume.trim() ? Number(form.monthlyVolume) : null,
          difficulty: form.difficulty.trim() ? Number(form.difficulty) : null,
          intent: form.intent || null,
          cluster: form.cluster.trim() || null,
          priority: form.priority,
          status: form.status,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Update failed");
        return;
      }
      toast.success("Keyword updated.");
      close();
      onSaved();
    } catch {
      setError("Update failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal.Root state={modal}>
      <Modal.Backdrop isDismissable>
        <Modal.Container placement="center" size="lg">
          <Modal.Dialog aria-label="Edit keyword">
            <Modal.Header>
              <Modal.Heading>Edit Keyword</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium">Keyword</label>
                  <Input value={form.keyword} onChange={(e) => setForm((prev) => ({ ...prev, keyword: e.target.value }))} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Monthly Volume</label>
                  <Input type="number" value={form.monthlyVolume} onChange={(e) => setForm((prev) => ({ ...prev, monthlyVolume: e.target.value }))} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Difficulty</label>
                  <Input type="number" min={0} max={100} value={form.difficulty} onChange={(e) => setForm((prev) => ({ ...prev, difficulty: e.target.value }))} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Intent</label>
                  <select className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm" value={form.intent} onChange={(e) => setForm((prev) => ({ ...prev, intent: e.target.value as KeywordIntent | "" }))}>
                    <option value="">(none)</option>
                    <option value="INFORMATIONAL">INFORMATIONAL</option>
                    <option value="COMMERCIAL">COMMERCIAL</option>
                    <option value="TRANSACTIONAL">TRANSACTIONAL</option>
                    <option value="NAVIGATIONAL">NAVIGATIONAL</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Priority</label>
                  <select className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm" value={form.priority} onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value as KeywordPriority }))}>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Status</label>
                  <select className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm" value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as KeywordStatus }))}>
                    <option value="NEW">NEW</option>
                    <option value="ASSIGNED">ASSIGNED</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium">Cluster</label>
                  <Input value={form.cluster} onChange={(e) => setForm((prev) => ({ ...prev, cluster: e.target.value }))} list="keyword-cluster-edit-suggestions" />
                  <datalist id="keyword-cluster-edit-suggestions">
                    {clusters.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
              </div>
              {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button variant="secondary" onPress={close} isDisabled={submitting}>
                Cancel
              </Button>
              <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void save()} isPending={submitting}>
                Save
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
}

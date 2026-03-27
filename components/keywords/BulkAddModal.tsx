"use client";

import { useState } from "react";
import type { KeywordPriority } from "@prisma/client";
import { Button, Input, Modal, Text, TextArea } from "@heroui/react";
import { toast, useOverlayState } from "@heroui/react";

type Props = {
  clientId: string;
  clusters: string[];
  onCreated: () => void;
};

export function BulkAddModal({ clientId, clusters, onCreated }: Props) {
  const NEW_CLUSTER_OPTION = "__new__";
  const modal = useOverlayState();
  const [keywordsText, setKeywordsText] = useState("");
  const [priority, setPriority] = useState<KeywordPriority>("MEDIUM");
  const [clusterChoice, setClusterChoice] = useState("");
  const [newCluster, setNewCluster] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const lines = keywordsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setError("Enter at least one keyword.");
      return;
    }

    const resolvedCluster =
      clusterChoice === NEW_CLUSTER_OPTION ? newCluster.trim() : clusterChoice.trim();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        keywords: lines.map((line) => ({
          keyword: line,
          priority,
          cluster: resolvedCluster || null,
        })),
      };
      const res = await fetch(`/api/clients/${clientId}/keywords`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { created?: number; skipped?: number; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Bulk add failed");
        return;
      }
      toast.success(`Added ${data.created ?? 0} keywords. ${data.skipped ?? 0} duplicates skipped.`);
      modal.close();
      setKeywordsText("");
      setClusterChoice("");
      setNewCluster("");
      setPriority("MEDIUM");
      onCreated();
    } catch {
      setError("Bulk add failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button variant="secondary" onPress={() => modal.open()}>
        Bulk Add
      </Button>
      <Modal.Root state={modal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Bulk add keywords">
              <Modal.Header>
                <Modal.Heading>Bulk Add Keywords</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="px-6 pb-6">
                <label className="mb-1 block text-sm font-medium">Keywords</label>
                <TextArea
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  className="min-h-[10rem]"
                  placeholder="Enter one keyword per line"
                />
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Default Priority</label>
                    <select
                      className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as KeywordPriority)}
                    >
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Default Cluster</label>
                    <select
                      className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                      value={clusterChoice}
                      onChange={(e) => {
                        const value = e.target.value;
                        setClusterChoice(value);
                        if (value !== NEW_CLUSTER_OPTION) {
                          setNewCluster("");
                        }
                      }}
                    >
                      <option value="">(none)</option>
                      {clusters.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                      <option value={NEW_CLUSTER_OPTION}>+ Add new cluster</option>
                    </select>
                    {clusterChoice === NEW_CLUSTER_OPTION ? (
                      <div className="mt-2">
                        <Input
                          value={newCluster}
                          onChange={(e) => setNewCluster(e.target.value)}
                          placeholder="e.g., seo basics"
                          className="[&_input]:px-4 [&_input]:py-2.5"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
                {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2 px-6 pb-6">
                <Button variant="secondary" onPress={() => modal.close()} isDisabled={submitting}>
                  Cancel
                </Button>
                <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void submit()} isPending={submitting}>
                  Add Keywords
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
}

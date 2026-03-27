"use client";

import { useState } from "react";
import type { KeywordIntent, KeywordPriority } from "@prisma/client";
import { Button, Input, Modal, Text } from "@heroui/react";
import { toast, useOverlayState } from "@heroui/react";

type Props = {
  clientId: string;
  clusters: string[];
  onCreated: () => void;
};

export function AddKeywordModal({ clientId, clusters, onCreated }: Props) {
  const NEW_CLUSTER_OPTION = "__new__";
  const modal = useOverlayState();
  const [keyword, setKeyword] = useState("");
  const [monthlyVolume, setMonthlyVolume] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [intent, setIntent] = useState<KeywordIntent | "">("");
  const [clusterChoice, setClusterChoice] = useState("");
  const [newCluster, setNewCluster] = useState("");
  const [priority, setPriority] = useState<KeywordPriority>("MEDIUM");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setKeyword("");
    setMonthlyVolume("");
    setDifficulty("");
    setIntent("");
    setClusterChoice("");
    setNewCluster("");
    setPriority("MEDIUM");
    setError(null);
  };

  const submit = async () => {
    if (!keyword.trim()) {
      setError("Keyword is required.");
      return;
    }
    const resolvedCluster =
      clusterChoice === NEW_CLUSTER_OPTION ? newCluster.trim() : clusterChoice.trim();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/keywords`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keyword.trim(),
          monthlyVolume: monthlyVolume.trim() ? Number(monthlyVolume) : undefined,
          difficulty: difficulty.trim() ? Number(difficulty) : undefined,
          intent: intent || undefined,
          cluster: resolvedCluster || undefined,
          priority,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Failed to add keyword");
        return;
      }
      toast.success("Keyword added.");
      modal.close();
      reset();
      onCreated();
    } catch {
      setError("Failed to add keyword");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => modal.open()}>
        Add Keyword
      </Button>
      <Modal.Root state={modal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Add keyword">
              <Modal.Header>
                <Modal.Heading>Add Keyword</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="px-6 pb-6">
                <div className="grid gap-3 pb-2 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">Keyword *</label>
                    <Input
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="Enter keyword phrase"
                      className="[&_input]:px-4 [&_input]:py-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Monthly Volume</label>
                    <Input
                      value={monthlyVolume}
                      onChange={(e) => setMonthlyVolume(e.target.value)}
                      type="number"
                      placeholder="e.g., 5400"
                      className="[&_input]:px-4 [&_input]:py-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Difficulty</label>
                    <Input
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      type="number"
                      min={0}
                      max={100}
                      placeholder="0-100"
                      className="[&_input]:px-4 [&_input]:py-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Intent</label>
                    <select className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm" value={intent} onChange={(e) => setIntent(e.target.value as KeywordIntent | "")}>
                      <option value="">(none)</option>
                      <option value="INFORMATIONAL">INFORMATIONAL</option>
                      <option value="COMMERCIAL">COMMERCIAL</option>
                      <option value="TRANSACTIONAL">TRANSACTIONAL</option>
                      <option value="NAVIGATIONAL">NAVIGATIONAL</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Priority</label>
                    <select className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm" value={priority} onChange={(e) => setPriority(e.target.value as KeywordPriority)}>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">Cluster</label>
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
                          placeholder="e.g., content marketing"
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
                  Save
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Chip, Label, Switch, Text, TextArea } from "@heroui/react";
import { toast } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import type { MemoryCategory, MemorySource } from "@prisma/client";

type MemoryRow = {
  id: string;
  category: MemoryCategory;
  content: string;
  source: MemorySource;
  contentPieceId: string | null;
  contentPieceTitle: string | null;
  isActive: boolean;
  createdAt: string;
};

type Stats = {
  totalActive: number;
  byCategory: Record<MemoryCategory, number>;
};

export default function AdminMemoryPage() {
  const { activeClientId, activeClient } = useClientContext();
  const [tab, setTab] = useState<MemoryCategory>("CLAIMS_AND_STATS");
  const [rows, setRows] = useState<MemoryRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<MemoryCategory>("CONTENT_PREFERENCES");
  const [newContent, setNewContent] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/memory?limit=200`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load memory");
      const data = (await res.json()) as { memories: MemoryRow[]; stats: Stats };
      setRows(data.memories);
      setStats(data.stats);
    } catch {
      toast.danger("Could not load client memory.");
    } finally {
      setLoading(false);
    }
  }, [activeClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((m) => m.category === tab);

  const saveManual = async () => {
    if (!activeClientId || !newContent.trim()) return;
    try {
      const res = await fetch(`/api/clients/${activeClientId}/memory`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: newCategory, content: newContent.trim() }),
      });
      if (!res.ok) throw new Error();
      toast.success("Memory entry added.");
      setNewContent("");
      setModalOpen(false);
      void load();
    } catch {
      toast.danger("Could not add entry.");
    }
  };

  const updateRow = async (id: string, body: { content?: string; isActive?: boolean }) => {
    if (!activeClientId) return;
    try {
      const res = await fetch(`/api/clients/${activeClientId}/memory/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      void load();
    } catch {
      toast.danger("Update failed.");
    }
  };

  const deleteRow = async (id: string) => {
    if (!activeClientId || !confirm("Delete this memory entry permanently?")) return;
    try {
      const res = await fetch(`/api/clients/${activeClientId}/memory/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error();
      toast.success("Deleted.");
      void load();
    } catch {
      toast.danger("Delete failed.");
    }
  };

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] p-8">
        <Text className="text-[var(--seo-mute)]">Select a client in the navbar to manage memory.</Text>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <div>
        <h1 className="seo-display text-2xl font-semibold text-[var(--seo-ink)]">
          Client Memory — {activeClient?.name ?? "Client"}
        </h1>
        <Text className="mt-1 text-sm text-[var(--seo-mute)]">
          The system learns from approved content and writer preferences. Entries are used to improve future
          generation.
        </Text>
        <Button className="mt-4 bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]" onPress={() => setModalOpen(true)}>
          Add memory entry
        </Button>
      </div>

      {stats ? (
        <div className="flex flex-wrap gap-3 text-sm text-[var(--seo-ink)]">
          <span>Total active: {stats.totalActive}</span>
          <span className="text-[var(--seo-mute)]">|</span>
          <span>Claims: {stats.byCategory.CLAIMS_AND_STATS}</span>
          <span>Preferences: {stats.byCategory.CONTENT_PREFERENCES}</span>
          <span>Topics: {stats.byCategory.TOPICS_COVERED}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["CLAIMS_AND_STATS", "Claims & stats"],
            ["CONTENT_PREFERENCES", "Preferences"],
            ["TOPICS_COVERED", "Topics covered"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            className={tab === id ? "bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]" : ""}
            variant="secondary"
            onPress={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <Text className="text-sm text-[var(--seo-mute)]">Loading…</Text>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <Card key={m.id} className="border border-[var(--seo-border)] p-4">
              {editId === m.id ? (
                <div className="space-y-2">
                  <TextArea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[96px]" />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onPress={() => {
                        void updateRow(m.id, { content: editContent.trim() });
                        setEditId(null);
                      }}
                    >
                      Save
                    </Button>
                    <Button size="sm" variant="secondary" onPress={() => setEditId(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Text className="text-sm text-[var(--seo-ink)]">{m.content}</Text>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--seo-mute)]">
                    <Chip size="sm" variant="flat">
                      {m.source}
                    </Chip>
                    {m.contentPieceTitle ? (
                      <span>
                        From:{" "}
                        <Link href={`/content/${m.contentPieceId}`} className="text-[var(--seo-accent-dim)] hover:underline">
                          {m.contentPieceTitle}
                        </Link>
                      </span>
                    ) : (
                      <span>Manual</span>
                    )}
                    <span>{new Date(m.createdAt).toLocaleString()}</span>
                    <label className="flex items-center gap-1">
                      Active
                      <Switch
                        isSelected={m.isActive}
                        onValueChange={(v) => void updateRow(m.id, { isActive: v })}
                      />
                    </label>
                    <Button size="sm" variant="secondary" onPress={() => { setEditId(m.id); setEditContent(m.content); }}>
                      Edit
                    </Button>
                    <Button size="sm" variant="secondary" onPress={() => void deleteRow(m.id)}>
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))}
          {filtered.length === 0 ? (
            <Text className="text-sm text-[var(--seo-mute)]">No entries in this tab.</Text>
          ) : null}
        </div>
      )}

      {modalOpen ? (
        <Card className="fixed inset-x-4 bottom-8 z-50 max-w-lg border border-[var(--seo-border)] bg-white p-4 shadow-xl md:left-auto md:right-8">
          <Text className="mb-2 font-semibold">Add memory</Text>
          <Label className="mb-1 block">Category</Label>
          <select
            className="mb-3 w-full rounded border border-[var(--seo-border)] px-2 py-2 text-sm"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
          >
            <option value="CLAIMS_AND_STATS">Claims &amp; stats</option>
            <option value="CONTENT_PREFERENCES">Content preferences</option>
            <option value="TOPICS_COVERED">Topics covered</option>
          </select>
          <TextArea value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="Entry text" />
          <div className="mt-3 flex gap-2">
            <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void saveManual()}>
              Save
            </Button>
            <Button variant="secondary" onPress={() => setModalOpen(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

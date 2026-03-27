"use client";

import type { ContentType } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Modal, Tabs, Text } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { SocialContentCard } from "@/components/content/social/SocialContentCard";
import { SocialPreviewRenderer } from "@/components/content/social/SocialPreviewRenderer";
import { useClientContext } from "@/components/providers/ClientProvider";

const platforms: Array<{ key: string; type?: ContentType; label: string }> = [
  { key: "all", label: "All" },
  { key: "LINKEDIN", type: "LINKEDIN", label: "LinkedIn" },
  { key: "INSTAGRAM", type: "INSTAGRAM", label: "Instagram" },
  { key: "FACEBOOK", type: "FACEBOOK", label: "Facebook" },
  { key: "TWITTER", type: "TWITTER", label: "Twitter/X" },
  { key: "REDDIT", type: "REDDIT", label: "Reddit" },
];

type Row = {
  id: string;
  title: string;
  type: ContentType;
  status: string;
  qaPassed: boolean | null;
  assignedWriterName?: string | null;
  contentHtml?: string | null;
  updatedAt: string;
};

export default function SocialHubPage() {
  const router = useRouter();
  const { activeClientId, activeClient } = useClientContext();
  const [tab, setTab] = useState("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<Row | null>(null);
  const previewModal = useOverlayState();

  const fetchType = useCallback(async (type: ContentType) => {
    if (!activeClientId) return [] as Row[];
    const res = await fetch(`/api/clients/${activeClientId}/content?type=${type}&limit=100`, { credentials: "include" });
    if (!res.ok) return [] as Row[];
    const data = (await res.json()) as { items: Row[] };
    return data.items;
  }, [activeClientId]);

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const [li, ig, fb, tw, rd] = await Promise.all([
        fetchType("LINKEDIN"),
        fetchType("INSTAGRAM"),
        fetchType("FACEBOOK"),
        fetchType("TWITTER"),
        fetchType("REDDIT"),
      ]);
      setRows([...li, ...ig, ...fb, ...tw, ...rd].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)));
    } catch {
      toast.danger("Could not load social content.");
    } finally {
      setLoading(false);
    }
  }, [activeClientId, fetchType]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (tab === "all") return rows;
    return rows.filter((r) => r.type === tab);
  }, [rows, tab]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rows.length };
    for (const p of platforms) {
      if (!p.type) continue;
      map[p.key] = rows.filter((r) => r.type === p.type).length;
    }
    return map;
  }, [rows]);

  if (!activeClientId) {
    return <Text className="p-8 text-[var(--seo-mute)]">Select a client from the navbar to view social content.</Text>;
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            Social Content Hub — {activeClient?.name ?? "Workspace"}
          </h1>
          <Text className="text-sm text-[var(--seo-mute)]">Platform-focused social post management.</Text>
        </div>
        <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => router.push("/content/social/generate")}>
          Generate Social Post
        </Button>
      </div>

      <Tabs variant="secondary" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <Tabs.ListContainer className="border-b border-[var(--seo-border)]">
          <Tabs.List aria-label="Social platforms">
            {platforms.map((p) => (
              <Tabs.Tab
                key={p.key}
                id={p.key}
                className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
              >
                {p.label} ({counts[p.key] ?? 0})
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>

      {loading ? <Text className="text-sm text-[var(--seo-mute)]">Loading social content...</Text> : null}

      {!loading && filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--seo-border)] p-8 text-center text-[var(--seo-mute)]">
          No social posts yet. <Link href="/content/social/generate" className="text-[var(--seo-accent-dim)] hover:underline">Generate one now</Link>.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((row) => (
            <SocialContentCard
              key={row.id}
              row={row}
              onEdit={(id) => router.push(`/content/${id}`)}
              onPreview={(id) => {
                const target = rows.find((r) => r.id === id) ?? null;
                setPreviewTarget(target);
                previewModal.open();
              }}
              onDelete={async (id) => {
                const res = await fetch(`/api/clients/${activeClientId}/content/${id}`, { method: "DELETE", credentials: "include" });
                if (!res.ok) {
                  toast.danger("Delete failed");
                  return;
                }
                toast.success("Deleted");
                void load();
              }}
            />
          ))}
        </div>
      )}

      <Modal.Root state={previewModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Social preview">
              <Modal.Header><Modal.Heading>Post preview</Modal.Heading></Modal.Header>
              <Modal.Body>
                {previewTarget ? (
                  <SocialPreviewRenderer
                    contentType={previewTarget.type}
                    clientName={activeClient?.name ?? "Client"}
                    content={previewTarget.contentHtml ?? previewTarget.title}
                  />
                ) : null}
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => previewModal.close()}>Close</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

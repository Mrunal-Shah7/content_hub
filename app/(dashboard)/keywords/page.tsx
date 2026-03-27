"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Modal, Text, toast, useOverlayState } from "@heroui/react";
import { AddKeywordModal } from "@/components/keywords/AddKeywordModal";
import { BulkAddModal } from "@/components/keywords/BulkAddModal";
import { CsvImportModal } from "@/components/keywords/CsvImportModal";
import { EditKeywordModal } from "@/components/keywords/EditKeywordModal";
import { KeywordFilters } from "@/components/keywords/KeywordFilters";
import { KeywordStats } from "@/components/keywords/KeywordStats";
import { KeywordTable } from "@/components/keywords/KeywordTable";
import type { KeywordFiltersState, KeywordRow, KeywordSortBy, KeywordStatsShape } from "@/components/keywords/types";
import { useClientContext } from "@/components/providers/ClientProvider";

const INITIAL_FILTERS: KeywordFiltersState = {
  search: "",
  intent: "ALL",
  cluster: "",
  priority: "ALL",
  status: "ALL",
};

export default function KeywordsPage() {
  const router = useRouter();
  const { activeClient, activeClientId } = useClientContext();
  const [filters, setFilters] = useState<KeywordFiltersState>(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState<KeywordSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<KeywordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [clusters, setClusters] = useState<string[]>([]);
  const [stats, setStats] = useState<KeywordStatsShape>({
    total: 0,
    byPriority: { HIGH: 0, MEDIUM: 0, LOW: 0 },
    byStatus: { NEW: 0, ASSIGNED: 0, PUBLISHED: 0 },
  });
  const [editingKeyword, setEditingKeyword] = useState<KeywordRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KeywordRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteModal = useOverlayState();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const query = useMemo(() => {
    const sp = new URLSearchParams();
    if (debouncedSearch) sp.set("search", debouncedSearch);
    if (filters.intent !== "ALL") sp.set("intent", filters.intent);
    if (filters.cluster) sp.set("cluster", filters.cluster);
    if (filters.priority !== "ALL") sp.set("priority", filters.priority);
    if (filters.status !== "ALL") sp.set("status", filters.status);
    sp.set("sortBy", sortBy);
    sp.set("sortOrder", sortOrder);
    sp.set("page", String(page));
    sp.set("limit", String(limit));
    return sp.toString();
  }, [debouncedSearch, filters.intent, filters.cluster, filters.priority, filters.status, sortBy, sortOrder, page, limit]);

  const fetchKeywords = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/keywords?${query}`, {
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as {
        keywords?: KeywordRow[];
        total?: number;
        clusters?: string[];
        stats?: KeywordStatsShape;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch keywords");
      setRows(data.keywords ?? []);
      setTotal(data.total ?? 0);
      setClusters(data.clusters ?? []);
      if (data.stats) setStats(data.stats);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to fetch keywords");
    } finally {
      setLoading(false);
    }
  }, [activeClientId, query]);

  useEffect(() => {
    void fetchKeywords();
  }, [fetchKeywords]);

  if (!activeClientId || !activeClient) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] p-8 text-center">
        <Text className="text-[var(--seo-mute)]">
          Please select a client from the navbar to manage keywords.
        </Text>
      </Card>
    );
  }

  const onSort = (field: KeywordSortBy) => {
    if (field === sortBy) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  const onDelete = async (row: KeywordRow) => {
    setDeleteTarget(row);
    deleteModal.open();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/keywords/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.danger(data.error ?? "Delete failed");
        return;
      }
      toast.success("Keyword deleted.");
      deleteModal.close();
      setDeleteTarget(null);
      void fetchKeywords();
    } catch {
      toast.danger("Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            Keywords — {activeClient.name}
          </h1>
          <Text className="text-sm text-[var(--seo-mute)]">Manage keywords, clusters, and content linking.</Text>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AddKeywordModal clientId={activeClientId} clusters={clusters} onCreated={() => void fetchKeywords()} />
          <BulkAddModal clientId={activeClientId} clusters={clusters} onCreated={() => void fetchKeywords()} />
          <CsvImportModal clientId={activeClientId} onImported={() => void fetchKeywords()} />
        </div>
      </div>

      <KeywordStats stats={stats} />

      <KeywordFilters
        filters={filters}
        clusters={clusters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        onClear={() => {
          setFilters(INITIAL_FILTERS);
          setDebouncedSearch("");
          setPage(1);
        }}
      />

      {loading ? <Text className="text-sm text-[var(--seo-mute)]">Loading keywords...</Text> : null}

      {!loading && total === 0 ? (
        <Card className="border border-dashed border-[var(--seo-border)] p-10 text-center">
          <Text className="text-[var(--seo-mute)]">
            No keywords yet. Add keywords manually or import from a CSV file.
          </Text>
          <div className="mt-4 flex items-center justify-center gap-2">
            <AddKeywordModal clientId={activeClientId} clusters={clusters} onCreated={() => void fetchKeywords()} />
            <CsvImportModal clientId={activeClientId} onImported={() => void fetchKeywords()} />
          </div>
        </Card>
      ) : (
        <KeywordTable
          rows={rows}
          total={total}
          page={page}
          limit={limit}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={onSort}
          onPageChange={(next) => setPage(next)}
          onEdit={(row) => setEditingKeyword(row)}
          onDelete={(row) => void onDelete(row)}
          onCreateContent={(row) =>
            router.push(
              `/content/generate?primaryKeyword=${encodeURIComponent(row.keyword)}&keywordId=${encodeURIComponent(row.id)}`,
            )
          }
        />
      )}

      <EditKeywordModal
        clientId={activeClientId}
        keyword={editingKeyword}
        clusters={clusters}
        onClose={() => setEditingKeyword(null)}
        onSaved={() => {
          setEditingKeyword(null);
          void fetchKeywords();
        }}
      />

      <Modal.Root state={deleteModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Delete keyword confirmation">
              <Modal.Header>
                <Modal.Heading>Delete keyword?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>
                  {deleteTarget
                    ? `Are you sure you want to delete "${deleteTarget.keyword}"?`
                    : "Are you sure you want to delete this keyword?"}
                </Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onPress={() => {
                    deleteModal.close();
                    setDeleteTarget(null);
                  }}
                  isDisabled={deleting}
                >
                  Cancel
                </Button>
                <Button className="bg-red-600 text-white" onPress={() => void confirmDelete()} isPending={deleting}>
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

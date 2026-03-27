"use client";

import type { ContentType, Template } from "@prisma/client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Modal,
  Tabs,
  Text,
} from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import {
  ClientTemplateList,
  GlobalTemplateList,
  type ClientTemplateListRow,
} from "@/components/templates/TemplateList";
import { useClientContext } from "@/components/providers/ClientProvider";

const ALL = "ALL" as const;

const CONTENT_TYPES: ContentType[] = [
  "BLOG",
  "WEBPAGE",
  "LINKEDIN",
  "INSTAGRAM",
  "FACEBOOK",
  "TWITTER",
  "REDDIT",
  "META",
  "EMAIL",
  "PRODUCT",
] as ContentType[];

const BLOG_SUBFILTERS: { value: string; label: string }[] = [
  { value: ALL, label: "All" },
  { value: "GENERIC", label: "Generic" },
  { value: "COMPARISON", label: "Comparison" },
  { value: "HOWTO", label: "How-To" },
  { value: "LISTICLE", label: "Listicle" },
  { value: "CASESTUDY", label: "Case Study" },
  { value: "ULTIMATE_GUIDE", label: "Ultimate Guide" },
  { value: "FAQ_POST", label: "FAQ Post" },
  { value: "ROUNDUP", label: "Roundup" },
  { value: "THOUGHT_LEADERSHIP", label: "Thought Leadership" },
];

const PAGE_FILTERS: { value: string; label: string }[] = [
  { value: ALL, label: "All" },
  { value: "HOMEPAGE", label: "Homepage" },
  { value: "SERVICE", label: "Service" },
  { value: "LANDING", label: "Landing" },
  { value: "ABOUT", label: "About" },
  { value: "CONTACT", label: "Contact" },
  { value: "PRICING", label: "Pricing" },
  { value: "GENERIC", label: "Generic (no type)" },
];

function buildGlobalQuery(ct: string, blog: string, page: string): string {
  const q = new URLSearchParams();
  if (ct !== ALL) q.set("contentType", ct);
  if (ct === "BLOG" && blog !== ALL) q.set("blogSubtype", blog);
  if (ct === "WEBPAGE" && page !== ALL) q.set("pageType", page);
  return q.toString();
}

function buildClientQuery(ct: string, blog: string, page: string): string {
  const q = new URLSearchParams();
  if (ct !== ALL) q.set("contentType", ct);
  if (ct === "BLOG" && blog !== ALL) q.set("blogSubtype", blog);
  if (ct === "WEBPAGE" && page !== ALL) q.set("pageType", page);
  return q.toString();
}

export default function TemplatesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeClientId, activeClient } = useClientContext();
  const deleteGlobalModal = useOverlayState();
  const deleteClientModal = useOverlayState();
  const [deleteGlobalTarget, setDeleteGlobalTarget] = useState<Template | null>(null);
  const [deleteClientTarget, setDeleteClientTarget] = useState<string | null>(null);

  const [tab, setTab] = useState<string>(() => {
    const t = searchParams.get("tab");
    return t === "client" || t === "global" ? t : "global";
  });
  const [contentFilter, setContentFilter] = useState<string>(ALL);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "client" || t === "global") setTab(t);
  }, [searchParams]);
  const [blogFilter, setBlogFilter] = useState<string>(ALL);
  const [pageFilter, setPageFilter] = useState<string>(ALL);

  const [globalTemplates, setGlobalTemplates] = useState<Template[]>([]);
  const [clientRows, setClientRows] = useState<ClientTemplateListRow[]>([]);
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [loadingClient, setLoadingClient] = useState(false);

  const globalQuery = useMemo(
    () => buildGlobalQuery(contentFilter, blogFilter, pageFilter),
    [contentFilter, blogFilter, pageFilter],
  );

  const clientQuery = useMemo(
    () => buildClientQuery(contentFilter, blogFilter, pageFilter),
    [contentFilter, blogFilter, pageFilter],
  );

  const refreshGlobal = useCallback(async () => {
    setLoadingGlobal(true);
    try {
      const qs = globalQuery ? `?${globalQuery}` : "";
      const res = await fetch(`/api/templates${qs}`, { credentials: "include" });
      if (!res.ok) return;
      setGlobalTemplates((await res.json()) as Template[]);
    } finally {
      setLoadingGlobal(false);
    }
  }, [globalQuery]);

  const refreshClient = useCallback(async () => {
    if (!activeClientId) {
      setClientRows([]);
      return;
    }
    setLoadingClient(true);
    try {
      const qs = clientQuery ? `?${clientQuery}` : "";
      const res = await fetch(`/api/clients/${activeClientId}/templates${qs}`, { credentials: "include" });
      if (!res.ok) return;
      setClientRows((await res.json()) as ClientTemplateListRow[]);
    } finally {
      setLoadingClient(false);
    }
  }, [activeClientId, clientQuery]);

  useEffect(() => {
    void refreshGlobal();
  }, [refreshGlobal]);

  useEffect(() => {
    if (tab === "client") void refreshClient();
  }, [tab, refreshClient]);

  useEffect(() => {
    if (contentFilter !== "BLOG") setBlogFilter(ALL);
    if (contentFilter !== "WEBPAGE") setPageFilter(ALL);
  }, [contentFilter]);

  function openCreateVariant(t: Template) {
    if (!activeClientId) {
      toast.warning("Please select a client first.");
      return;
    }
    const suggested = `${activeClient?.name ?? "Client"} — ${t.name}`;
    router.push(
      `/templates/editor?parent=${t.id}&client=${activeClientId}&suggested=${encodeURIComponent(suggested)}`,
    );
  }

  function confirmDeleteGlobal(t: Template) {
    setDeleteGlobalTarget(t);
    deleteGlobalModal.open();
  }

  async function executeDeleteGlobal() {
    if (!deleteGlobalTarget) return;
    const res = await fetch(`/api/templates/${deleteGlobalTarget.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.danger(j.error ?? "Could not delete template.");
      return;
    }
    toast.success("Template deleted.");
    deleteGlobalModal.close();
    setDeleteGlobalTarget(null);
    void refreshGlobal();
  }

  function confirmDeleteClient(id: string) {
    setDeleteClientTarget(id);
    deleteClientModal.open();
  }

  async function executeDeleteClient() {
    if (!activeClientId || !deleteClientTarget) return;
    const res = await fetch(`/api/clients/${activeClientId}/templates/${deleteClientTarget}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      toast.danger("Could not delete client template.");
      return;
    }
    toast.success("Client template deleted.");
    deleteClientModal.close();
    setDeleteClientTarget(null);
    void refreshClient();
  }

  const filterBar = (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--seo-border)] bg-slate-50/50 p-4 shadow-inner sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex flex-col gap-1">
        <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Content type</Text>
        <select
          className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm text-[var(--seo-ink)]"
          value={contentFilter}
          onChange={(e) => setContentFilter(e.target.value)}
        >
          <option value={ALL}>All</option>
          {CONTENT_TYPES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>
      {contentFilter === "BLOG" ? (
        <div className="flex flex-col gap-1">
          <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Blog subtype</Text>
          <select
            className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm text-[var(--seo-ink)]"
            value={blogFilter}
            onChange={(e) => setBlogFilter(e.target.value)}
          >
            {BLOG_SUBFILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {contentFilter === "WEBPAGE" ? (
        <div className="flex flex-col gap-1">
          <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Page type</Text>
          <select
            className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm text-[var(--seo-ink)]"
            value={pageFilter}
            onChange={(e) => setPageFilter(e.target.value)}
          >
            {PAGE_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Templates</h1>
          <Text className="mt-1 text-[var(--seo-mute)]">
            Global defaults and per-client variants for content generation.
          </Text>
        </div>
        {tab === "global" ? (
          <Button
            className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
            onPress={() => router.push("/templates/editor?new=global")}
          >
            Create new template
          </Button>
        ) : null}
      </div>

      {/* variant="secondary": underline-style list. No Tabs.Indicator — RAC 1.16+ renders
          SelectionIndicator outside TabList's internal SharedElementTransition, which throws. */}
      <Tabs
        variant="secondary"
        selectedKey={tab}
        onSelectionChange={(k) => setTab(String(k))}
      >
        <Tabs.ListContainer className="border-b border-[var(--seo-border)]">
          <Tabs.List aria-label="Template views" className="border-border">
            <Tabs.Tab
              id="global"
              className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
            >
              Global templates
            </Tabs.Tab>
            <Tabs.Tab
              id="client"
              className="mb-[-1px] rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium text-[var(--seo-mute)] data-[selected=true]:border-[var(--seo-accent)] data-[selected=true]:text-[var(--seo-ink)]"
            >
              Client templates
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel id="global" className="mt-6 flex flex-col gap-4 outline-none">
          {filterBar}
          {loadingGlobal ? (
            <Text className="text-[var(--seo-mute)]">Loading templates…</Text>
          ) : (
            <GlobalTemplateList
              templates={globalTemplates}
              onEdit={(id) => router.push(`/templates/editor?id=${id}`)}
              onDelete={confirmDeleteGlobal}
              onCreateVariant={openCreateVariant}
            />
          )}
        </Tabs.Panel>

        <Tabs.Panel id="client" className="mt-6 flex flex-col gap-4 outline-none">
          {!activeClientId ? (
            <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
              <Text className="text-[var(--seo-mute)]">
                Please select a client from the navbar to view client templates.
              </Text>
            </Card>
          ) : (
            <>
              {filterBar}
              {loadingClient ? (
                <Text className="text-[var(--seo-mute)]">Loading client templates…</Text>
              ) : (
                <ClientTemplateList
                  rows={clientRows}
                  onEdit={(id) =>
                    router.push(`/templates/editor?variant=${id}&client=${activeClientId}`)
                  }
                  onDelete={confirmDeleteClient}
                />
              )}
            </>
          )}
        </Tabs.Panel>
      </Tabs>

      <Modal.Root state={deleteGlobalModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Delete template">
              <Modal.Header>
                <Modal.Heading>Delete template?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>
                  This removes <strong>{deleteGlobalTarget?.name}</strong> and any client variants based on it.
                </Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onPress={() => deleteGlobalModal.close()}>
                  Cancel
                </Button>
                <Button className="bg-red-600 text-white" onPress={() => void executeDeleteGlobal()}>
                  Delete
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={deleteClientModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Delete client template">
              <Modal.Header>
                <Modal.Heading>Delete client template?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>This removes only this workspace variant. The global template stays.</Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onPress={() => deleteClientModal.close()}>
                  Cancel
                </Button>
                <Button className="bg-red-600 text-white" onPress={() => void executeDeleteClient()}>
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

"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  Text,
  TextArea,
  TextField,
} from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";

type ClientDetail = {
  id: string;
  name: string;
  websiteUrl: string;
  competitorUrls: string[];
  industry: string | null;
  targetAudience: string | null;
  contentRules: string | null;
  scrapeUrls: string[];
  gdriveFolderId: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function AdminClientDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const router = useRouter();
  const { setActiveClientId } = useClientContext();
  const editModal = useOverlayState();

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [contentRules, setContentRules] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/clients/${id}`, { credentials: "include" });
      if (!res.ok) {
        throw new Error("Could not load client");
      }
      const c = (await res.json()) as ClientDetail;
      setClient(c);
      setName(c.name);
      setWebsiteUrl(c.websiteUrl);
      setIndustry(c.industry ?? "");
      setTargetAudience(c.targetAudience ?? "");
      setContentRules(c.contentRules ?? "");
    } catch {
      setLoadError("Failed to load client.");
      setClient(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          websiteUrl: websiteUrl.trim(),
          industry: industry.trim() || null,
          targetAudience: targetAudience.trim() || null,
          contentRules: contentRules.trim() || null,
        }),
      });
      if (!res.ok) {
        toast.danger("Could not save changes.");
        return;
      }
      const updated = (await res.json()) as ClientDetail;
      setClient(updated);
      toast.success("Client updated.");
      editModal.close();
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <FullScreenLoadingOverlay show message="Loading client…" />;
  }

  if (loadError || !client) {
    return (
      <div className="space-y-4">
        <Text className="text-red-600">{loadError ?? "Not found"}</Text>
        <Button variant="secondary" onPress={() => router.push("/admin/clients")}>
          Back to clients
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button variant="secondary" size="sm" className="mb-2" onPress={() => router.push("/admin/clients")}>
            ← All clients
          </Button>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            {client.name}
          </h1>
          <Text className="mt-1 text-[var(--seo-mute)]">Admin client record</Text>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onPress={() => {
              setActiveClientId(client.id);
              toast.success(`${client.name} is now your active workspace.`);
              router.push("/brand-voice");
            }}
          >
            Use as active workspace
          </Button>
          <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => editModal.open()}>
            Edit
          </Button>
        </div>
      </div>

      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <Card.Header>
          <Card.Title>Overview</Card.Title>
        </Card.Header>
        <Card.Content className="grid gap-4 sm:grid-cols-2">
          <div>
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">Website</Text>
            <a
              href={client.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 block text-[var(--seo-accent-dim)] underline-offset-2 hover:underline"
            >
              {client.websiteUrl}
            </a>
          </div>
          <div>
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">Industry</Text>
            <Text className="mt-1 text-[var(--seo-ink)]">{client.industry ?? "—"}</Text>
          </div>
          <div className="sm:col-span-2">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Target audience
            </Text>
            <Text className="mt-1 text-[var(--seo-ink)]">{client.targetAudience ?? "—"}</Text>
          </div>
          <div className="sm:col-span-2">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Content rules
            </Text>
            <Text className="mt-1 whitespace-pre-wrap text-[var(--seo-ink)]">{client.contentRules ?? "—"}</Text>
          </div>
          <div className="sm:col-span-2">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Scrape URLs
            </Text>
            <ul className="mt-2 list-inside list-disc text-sm text-[var(--seo-mute)]">
              {client.scrapeUrls.length ? (
                client.scrapeUrls.map((u) => (
                  <li key={u}>
                    <a href={u} target="_blank" rel="noreferrer" className="text-[var(--seo-accent-dim)] hover:underline">
                      {u}
                    </a>
                  </li>
                ))
              ) : (
                <li>None</li>
              )}
            </ul>
          </div>
        </Card.Content>
      </Card>

      <Modal.Root state={editModal}>
        <Modal.Backdrop isDismissable={!saving}>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Edit client">
              <Modal.Header>
                <Modal.Heading>Edit client</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <form id="edit-client-form" className="flex flex-col gap-4" onSubmit={saveEdit}>
                  <TextField.Root isRequired className="flex flex-col gap-1.5">
                    <Label>Name</Label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} />
                  </TextField.Root>
                  <TextField.Root isRequired className="flex flex-col gap-1.5">
                    <Label>Website URL</Label>
                    <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
                  </TextField.Root>
                  <TextField.Root className="flex flex-col gap-1.5">
                    <Label>Industry</Label>
                    <Input value={industry} onChange={(e) => setIndustry(e.target.value)} />
                  </TextField.Root>
                  <TextField.Root className="flex flex-col gap-1.5">
                    <Label>Target audience</Label>
                    <Input value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} />
                  </TextField.Root>
                  <div className="flex flex-col gap-1.5">
                    <Label>Content rules</Label>
                    <TextArea
                      value={contentRules}
                      onChange={(e) => setContentRules(e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>
                </form>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" isDisabled={saving} onPress={() => editModal.close()}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="edit-client-form"
                  className="bg-[var(--seo-accent)] text-[var(--seo-void)]"
                  isPending={saving}
                >
                  Save
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

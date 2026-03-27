"use client";

import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  Switch,
  Text,
  TextArea,
  TextField,
} from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";
import {
  formatZodFlattenForUser,
  formatZodIssuesForUser,
  type ApiValidationIssue,
} from "@/lib/validations/formatZodFlatten";
import type { ClientListItem } from "@/types";

function UrlListEditor({
  label,
  urls,
  onChange,
  minCount = 0,
  hint,
}: {
  label: string;
  urls: string[];
  onChange: (next: string[]) => void;
  minCount?: number;
  hint?: string;
}) {
  const setAt = (i: number, v: string) => {
    const next = [...urls];
    next[i] = v;
    onChange(next);
  };
  const add = () => onChange([...urls, ""]);
  const remove = (i: number) => {
    if (urls.length <= minCount) return;
    onChange(urls.filter((_, j) => j !== i));
  };

  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {hint ? <Text className="text-xs text-[var(--seo-mute)]">{hint}</Text> : null}
      <div className="flex flex-col gap-2">
        {urls.map((u, i) => (
          <div key={i} className="flex min-w-0 gap-2">
            <Input
              value={u}
              onChange={(e) => setAt(i, e.target.value)}
              placeholder="https://"
              className="min-w-0 flex-1"
            />
            <Button
              type="button"
              variant="secondary"
              isDisabled={urls.length <= minCount}
              onPress={() => remove(i)}
              className="shrink-0"
            >
              ✕
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="secondary" size="sm" className="w-fit" onPress={add}>
        Add URL
      </Button>
    </div>
  );
}

export default function AdminClientsPage() {
  const router = useRouter();
  const { clients, refreshClients, setActiveClientId } = useClientContext();
  const addModal = useOverlayState();
  const deleteModal = useOverlayState();
  const [deleteTarget, setDeleteTarget] = useState<ClientListItem | null>(null);

  const [name, setName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [competitorUrls, setCompetitorUrls] = useState<string[]>([""]);
  const [industry, setIndustry] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [contentRules, setContentRules] = useState("");
  const [scrapeUrls, setScrapeUrls] = useState<string[]>([""]);
  const [generateBrandVoiceNow, setGenerateBrandVoiceNow] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetForm = useCallback(() => {
    setName("");
    setWebsiteUrl("");
    setCompetitorUrls([""]);
    setIndustry("");
    setTargetAudience("");
    setContentRules("");
    setScrapeUrls([""]);
    setGenerateBrandVoiceNow(true);
    setFormError(null);
  }, []);

  const openAdd = () => {
    resetForm();
    addModal.open();
  };

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const comps = competitorUrls.map((s) => s.trim()).filter(Boolean);
    const scrapes = scrapeUrls.map((s) => s.trim()).filter(Boolean);
    if (generateBrandVoiceNow && scrapes.length < 1) {
      setFormError("Add at least one URL to scrape for brand voice.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          websiteUrl: websiteUrl.trim(),
          competitorUrls: comps.length ? comps : undefined,
          industry: industry.trim() || undefined,
          targetAudience: targetAudience.trim() || undefined,
          contentRules: contentRules.trim() || undefined,
          scrapeUrls: scrapes,
          generateBrandVoiceNow,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        businessContext?: unknown;
        error?: string;
        brandVoiceExtractionError?: string;
        details?: unknown;
        issues?: ApiValidationIssue[];
      };
      if (!res.ok) {
        const fromIssues =
          Array.isArray(data.issues) && data.issues.length > 0
            ? formatZodIssuesForUser(data.issues)
            : "";
        const fromFlatten = fromIssues ? "" : formatZodFlattenForUser(data.details);
        const specific = fromIssues || fromFlatten;
        setFormError(specific || data.error || "Could not create client");
        return;
      }
      if (generateBrandVoiceNow) {
        if (data.brandVoiceExtractionError) {
          toast.warning(data.brandVoiceExtractionError, { timeout: 12_000 });
        } else {
          toast.success("Client created and brand voice extracted.");
          if (data.id) {
            setActiveClientId(data.id);
            const needsBiz = data.businessContext == null;
            if (needsBiz) {
              toast.warning("Next: fill in Business Info for this client.");
              router.push("/business-context");
            }
          }
        }
      } else {
        toast.success("Client created. Generate brand voice from the Brand Voice page when you're ready.");
      }
      if (!generateBrandVoiceNow || data.brandVoiceExtractionError || !data.id || data.businessContext != null) {
        addModal.close();
      } else {
        // Redirecting to Business Info; close modal after navigation.
        addModal.close();
      }
      resetForm();
      await refreshClients();
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDelete(c: ClientListItem) {
    setDeleteTarget(c);
    deleteModal.open();
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/clients/${deleteTarget.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      toast.danger("Could not delete client.");
      return;
    }
    toast.success("Client deleted.");
    deleteModal.close();
    setDeleteTarget(null);
    await refreshClients();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            Clients
          </h1>
          <Text className="mt-1 text-[var(--seo-mute)]">Onboard clients and manage workspaces.</Text>
        </div>
        <Button className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]" onPress={openAdd}>
          Add New Client
        </Button>
      </div>

      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <Card.Header>
          <Card.Title className="text-lg">All clients</Card.Title>
        </Card.Header>
        <Card.Content className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--seo-border)] bg-slate-50/80 text-[var(--seo-mute)]">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Industry</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[var(--seo-mute)]">
                    No clients yet. Add one to get started.
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c.id} className="border-b border-[var(--seo-border)]/80 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-[var(--seo-ink)]">{c.name}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-[var(--seo-mute)]">
                      <a
                        href={c.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--seo-accent-dim)] underline-offset-2 hover:underline"
                      >
                        {c.websiteUrl}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-[var(--seo-mute)]">{c.industry ?? "—"}</td>
                    <td className="px-4 py-3 text-[var(--seo-mute)]">
                      {format(new Date(c.createdAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onPress={() => router.push(`/admin/clients/${c.id}`)}
                        >
                          View
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-red-600"
                          onPress={() => confirmDelete(c)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card.Content>
      </Card>

      <Modal.Root state={addModal}>
        <Modal.Backdrop isDismissable={!submitting}>
          <Modal.Container placement="center" size="lg" scroll="outside">
            <Modal.Dialog aria-label="Add client" className="min-w-0">
              <Modal.Header>
                <Modal.Heading className="seo-display text-lg">New client</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="min-w-0">
                <form id="create-client-form" className="flex min-w-0 flex-col gap-4" onSubmit={handleCreate}>
                  <TextField.Root isRequired className="flex flex-col gap-1.5">
                    <Label>Client name</Label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Corp" />
                  </TextField.Root>
                  <TextField.Root isRequired className="flex flex-col gap-1.5">
                    <Label>Website URL</Label>
                    <Input
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://example.com"
                    />
                  </TextField.Root>
                  <UrlListEditor
                    label="Competitor URLs"
                    urls={competitorUrls}
                    onChange={setCompetitorUrls}
                    minCount={0}
                  />
                  <TextField.Root className="flex flex-col gap-1.5">
                    <Label>Industry</Label>
                    <Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Optional" />
                  </TextField.Root>
                  <TextField.Root className="flex flex-col gap-1.5">
                    <Label>Target audience</Label>
                    <Input
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      placeholder="Optional"
                    />
                  </TextField.Root>
                  <div className="flex flex-col gap-1.5">
                    <Label>Content rules</Label>
                    <TextArea
                      value={contentRules}
                      onChange={(e) => setContentRules(e.target.value)}
                      placeholder="Forbidden words, required disclaimers, custom rules…"
                      className="min-h-[88px]"
                    />
                  </div>
                  <Switch
                    isSelected={generateBrandVoiceNow}
                    onChange={setGenerateBrandVoiceNow}
                    className="w-full max-w-xl"
                  >
                    <Switch.Content className="flex flex-row items-start gap-3">
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                      <div className="flex min-w-0 flex-col gap-0.5 pt-0.5">
                        <span className="text-sm font-medium text-[var(--seo-ink)]">Generate brand voice now</span>
                        <span className="text-xs leading-snug text-[var(--seo-mute)]">
                          Turn off to create the client only; run scraping and Anthropic extraction from the Brand
                          Voice page later.
                        </span>
                      </div>
                    </Switch.Content>
                  </Switch>
                  <UrlListEditor
                    label="URLs to scrape for brand voice"
                    urls={scrapeUrls}
                    onChange={setScrapeUrls}
                    minCount={generateBrandVoiceNow ? 1 : 0}
                    hint={
                      generateBrandVoiceNow
                        ? "Include the homepage and other pages that best represent the brand (required when generating now)."
                        : "Optional now — add URLs here to save them, or enter them when you regenerate on the Brand Voice page."
                    }
                  />
                  {formError ? (
                    <Text className="whitespace-pre-line text-sm text-red-600" role="alert">
                      {formError}
                    </Text>
                  ) : null}
                </form>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" isDisabled={submitting} onPress={() => addModal.close()}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="create-client-form"
                  className="bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
                  isPending={submitting}
                >
                  Create client
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={deleteModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Delete client">
              <Modal.Header>
                <Modal.Heading>Delete client?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>
                  This removes <strong>{deleteTarget?.name}</strong> and all related data. This cannot be undone.
                </Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onPress={() => deleteModal.close()}>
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

      <FullScreenLoadingOverlay
        show={submitting}
        message={
          generateBrandVoiceNow
            ? "Creating client & extracting brand voice…"
            : "Creating client…"
        }
      />
    </div>
  );
}

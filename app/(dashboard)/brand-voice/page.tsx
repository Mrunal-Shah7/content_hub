"use client";

import { format } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  Chip,
  Input,
  Label,
  Modal,
  Text,
  TextArea,
} from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import { PERSON_OPTIONS, SENTENCE_STYLE_OPTIONS, TONE_OPTIONS } from "@/lib/brandVoiceOptions";
import { brandVoiceSchema } from "@/lib/validations/client";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";
import type { BrandVoice } from "@/types";

type BrandVoiceAnthropicUsageState = {
  inputTokens: number;
  outputTokens: number;
  model: string | null;
  extractedAt: string | null;
};

function emptyBv(): BrandVoice {
  return {
    tone: "conversational",
    person: "second-person-you",
    sentence_style: "mixed",
    vocabulary: [],
    avoid: [],
    opening_style: "",
    cta_style: "",
    industry: "",
    target_audience: "",
  };
}

function TagEditor({
  label,
  items,
  onChange,
  variant,
}: {
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  variant: "default" | "danger";
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim();
    if (!t || items.includes(t)) return;
    onChange([...items, t]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {items.map((w) => (
          <Chip
            key={w}
            variant="secondary"
            className={
              variant === "danger"
                ? "border border-red-200 bg-red-50 text-red-800"
                : "border border-[var(--seo-border)] bg-slate-50"
            }
          >
            <span className="flex items-center gap-1 pr-1">
              {w}
              <button
                type="button"
                className="rounded px-1 text-lg leading-none hover:bg-black/10"
                aria-label={`Remove ${w}`}
                onClick={() => onChange(items.filter((x) => x !== w))}
              >
                ×
              </button>
            </span>
          </Chip>
        ))}
      </div>
      <div className="flex min-w-0 gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Type and press Enter"
          className="min-w-0 flex-1"
        />
        <Button type="button" variant="secondary" onPress={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <select
        className="rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-3 py-2 text-sm text-[var(--seo-ink)] outline-none focus:ring-2 focus:ring-[var(--seo-accent)]/30"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function BrandVoicePage() {
  const router = useRouter();
  const { activeClientId, activeClient } = useClientContext();
  const editModal = useOverlayState();
  const regenConfirmModal = useOverlayState();

  const [brandVoice, setBrandVoice] = useState<BrandVoice | null>(null);
  const [anthropicUsage, setAnthropicUsage] = useState<BrandVoiceAnthropicUsageState | null>(null);
  const [loading, setLoading] = useState(false);
  const [regenUrls, setRegenUrls] = useState<string[]>([""]);
  const [regenerating, setRegenerating] = useState(false);
  const [editForm, setEditForm] = useState<BrandVoice>(emptyBv());

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}`, { credentials: "include" });
      if (!res.ok) return;
      const c = (await res.json()) as {
        brandVoice: unknown;
        scrapeUrls: string[];
        brandVoiceInputTokens?: number | null;
        brandVoiceOutputTokens?: number | null;
        brandVoiceExtractionModel?: string | null;
        brandVoiceExtractedAt?: string | null;
      };
      const parsed = brandVoiceSchema.safeParse(c.brandVoice);
      setBrandVoice(parsed.success ? (parsed.data as BrandVoice) : null);
      const inT = c.brandVoiceInputTokens;
      const outT = c.brandVoiceOutputTokens;
      if (inT != null || outT != null) {
        setAnthropicUsage({
          inputTokens: inT ?? 0,
          outputTokens: outT ?? 0,
          model: c.brandVoiceExtractionModel ?? null,
          extractedAt: c.brandVoiceExtractedAt ?? null,
        });
      } else {
        setAnthropicUsage(null);
      }
      setRegenUrls(c.scrapeUrls?.length ? [...c.scrapeUrls] : [""]);
    } finally {
      setLoading(false);
    }
  }, [activeClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  function openEdit() {
    setEditForm(brandVoice ? { ...brandVoice } : emptyBv());
    editModal.open();
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClientId) return;
    const parsed = brandVoiceSchema.safeParse(editForm);
    if (!parsed.success) {
      toast.danger("Please fill all brand voice fields.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/brand-voice`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        toast.danger("Could not save brand voice.");
        return;
      }
      const next = (await res.json()) as BrandVoice;
      setBrandVoice(next);
      toast.success("Brand voice saved.");
      editModal.close();
      void load();
    } finally {
      setLoading(false);
    }
  }

  async function regenerate() {
    if (!activeClientId) return;
    const urls = regenUrls.map((s) => s.trim()).filter(Boolean);
    if (urls.length < 1) {
      toast.warning("Add at least one URL to scrape.");
      return;
    }
    setRegenerating(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/brand-voice/extract`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        brandVoice?: BrandVoice;
        redirectToBusinessContext?: boolean;
        anthropicUsage?: {
          inputTokens: number;
          outputTokens: number;
          totalTokens: number;
          model: string;
        };
        error?: string;
      };
      if (!res.ok) {
        toast.danger(data.error ?? "Regeneration failed.");
        return;
      }
      if (data.brandVoice) setBrandVoice(data.brandVoice);
      if (data.anthropicUsage) {
        setAnthropicUsage({
          inputTokens: data.anthropicUsage.inputTokens,
          outputTokens: data.anthropicUsage.outputTokens,
          model: data.anthropicUsage.model,
          extractedAt: new Date().toISOString(),
        });
      }
      toast.success("Brand voice regenerated.");
      if (data.redirectToBusinessContext) {
        toast.warning("Next: fill in Business Info for this client.");
        router.push("/business-context");
      }
      void load();
    } finally {
      setRegenerating(false);
    }
  }

  function openRegenerateConfirm() {
    const urls = regenUrls.map((s) => s.trim()).filter(Boolean);
    if (urls.length < 1) {
      toast.warning("Add at least one URL to scrape.");
      return;
    }
    regenConfirmModal.open();
  }

  async function confirmRegenerate() {
    regenConfirmModal.close();
    await regenerate();
  }

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
        <Text className="text-[var(--seo-mute)]">
          Please select a client from the navbar to view brand voice.
        </Text>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          Brand voice
        </h1>
        <Text className="mt-1 text-[var(--seo-mute)]">
          Workspace: <span className="font-medium text-[var(--seo-ink)]">{activeClient?.name}</span>
        </Text>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[var(--seo-ink)]">Current profile</h2>
        {anthropicUsage ? (
          <div className="rounded-xl border border-[var(--seo-border)] bg-slate-50/80 px-4 py-3 text-sm shadow-sm">
            <Text className="text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Last Anthropic brand-voice generation
            </Text>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[var(--seo-ink)]">
              <span>
                <span className="text-[var(--seo-mute)]">Input tokens: </span>
                {anthropicUsage.inputTokens.toLocaleString()}
              </span>
              <span>
                <span className="text-[var(--seo-mute)]">Output tokens: </span>
                {anthropicUsage.outputTokens.toLocaleString()}
              </span>
              <span>
                <span className="text-[var(--seo-mute)]">Total: </span>
                {(anthropicUsage.inputTokens + anthropicUsage.outputTokens).toLocaleString()}
              </span>
              {anthropicUsage.model ? (
                <span>
                  <span className="text-[var(--seo-mute)]">Model: </span>
                  {anthropicUsage.model}
                </span>
              ) : null}
            </div>
            {anthropicUsage.extractedAt ? (
              <Text className="mt-1.5 text-xs text-[var(--seo-mute)]">
                {format(new Date(anthropicUsage.extractedAt), "MMM d, yyyy 'at' h:mm a")}
              </Text>
            ) : null}
          </div>
        ) : null}
        {loading && !brandVoice ? (
          <Text className="text-[var(--seo-mute)]">Loading…</Text>
        ) : !brandVoice ? (
          <Card className="border border-[var(--seo-border)] bg-amber-50/40 p-6 shadow-sm">
            <Text>
              No brand voice has been extracted yet. Use the form below to generate one, or create a client from the
              admin panel (with &quot;Generate brand voice now&quot; on or off — if off, run extraction here when
              ready).
            </Text>
          </Card>
        ) : (
          <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
            <Card.Content className="grid gap-6 pt-6 sm:grid-cols-2">
              <div className="flex flex-wrap gap-2">
                <Text className="w-full text-xs font-semibold uppercase text-[var(--seo-mute)]">Tone</Text>
                <Chip className="border border-[var(--seo-border)] bg-slate-100">{brandVoice.tone}</Chip>
              </div>
              <div className="flex flex-wrap gap-2">
                <Text className="w-full text-xs font-semibold uppercase text-[var(--seo-mute)]">Person</Text>
                <Chip className="border border-[var(--seo-border)] bg-slate-100">{brandVoice.person}</Chip>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Text className="w-full text-xs font-semibold uppercase text-[var(--seo-mute)]">
                  Sentence style
                </Text>
                <Chip className="border border-[var(--seo-border)] bg-slate-100">{brandVoice.sentence_style}</Chip>
              </div>
              <div className="sm:col-span-2">
                <Text className="mb-2 text-xs font-semibold uppercase text-[var(--seo-mute)]">Vocabulary</Text>
                <div className="flex flex-wrap gap-2">
                  {brandVoice.vocabulary.map((w) => (
                    <Chip key={w} variant="secondary" className="border border-[var(--seo-border)] bg-emerald-50">
                      {w}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <Text className="mb-2 text-xs font-semibold uppercase text-[var(--seo-mute)]">Avoid</Text>
                <div className="flex flex-wrap gap-2">
                  {brandVoice.avoid.map((w) => (
                    <Chip key={w} variant="secondary" className="border border-red-200 bg-red-50 text-red-800">
                      {w}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Opening style</Text>
                <blockquote className="mt-2 border-l-4 border-[var(--seo-accent)]/40 pl-4 text-[var(--seo-ink)] italic">
                  {brandVoice.opening_style}
                </blockquote>
              </div>
              <div className="sm:col-span-2">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">CTA style</Text>
                <blockquote className="mt-2 border-l-4 border-[var(--seo-accent)]/40 pl-4 text-[var(--seo-ink)] italic">
                  {brandVoice.cta_style}
                </blockquote>
              </div>
              <div>
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Industry</Text>
                <Text className="mt-1">{brandVoice.industry}</Text>
              </div>
              <div>
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Target audience</Text>
                <Text className="mt-1">{brandVoice.target_audience}</Text>
              </div>
            </Card.Content>
            <Card.Footer className="justify-start border-t border-[var(--seo-border)] pt-4">
              <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={openEdit}>
                Edit brand voice
              </Button>
            </Card.Footer>
          </Card>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-[var(--seo-border)] bg-slate-50/50 p-6 shadow-inner">
        <h2 className="text-lg font-semibold text-[var(--seo-ink)]">Regenerate brand voice</h2>
        <Text className="text-sm text-[var(--seo-mute)]">
          Re-extract brand voice from the client&apos;s website. This will overwrite the current brand voice.
        </Text>
        <div className="flex flex-col gap-2">
          <Label>Scrape URLs</Label>
          {regenUrls.map((u, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={u}
                onChange={(e) => {
                  const next = [...regenUrls];
                  next[i] = e.target.value;
                  setRegenUrls(next);
                }}
                placeholder="https://"
                className="flex-1"
              />
              <Button
                type="button"
                variant="secondary"
                isDisabled={regenUrls.length <= 1}
                onPress={() => setRegenUrls(regenUrls.filter((_, j) => j !== i))}
              >
                ✕
              </Button>
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" className="w-fit" onPress={() => setRegenUrls([...regenUrls, ""])}>
            Add URL
          </Button>
        </div>
        <Button
          className="bg-red-600 text-white"
          onPress={openRegenerateConfirm}
          isDisabled={regenerating}
        >
          Regenerate
        </Button>
      </section>

      <Modal.Root state={regenConfirmModal}>
        <Modal.Backdrop isDismissable={!regenerating}>
          <Modal.Container placement="center" size="sm">
            <Modal.Dialog aria-label="Confirm regenerate brand voice">
              <Modal.Header>
                <Modal.Heading>Regenerate brand voice?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <Text>
                  This will scrape the URLs you entered and replace the current brand voice for{" "}
                  <strong>{activeClient?.name ?? "this client"}</strong>. Manual edits will be lost unless you
                  have saved them elsewhere.
                </Text>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" isDisabled={regenerating} onPress={() => regenConfirmModal.close()}>
                  Cancel
                </Button>
                <Button className="bg-red-600 text-white" isPending={regenerating} onPress={() => void confirmRegenerate()}>
                  Yes, regenerate
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={editModal}>
        <Modal.Backdrop isDismissable={!loading}>
          <Modal.Container placement="center" size="lg" scroll="outside">
            <Modal.Dialog aria-label="Edit brand voice" className="min-w-0">
              <Modal.Header>
                <Modal.Heading>Edit brand voice</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="min-w-0 px-3 py-4 sm:px-5 sm:py-5">
                <form id="bv-edit-form" className="flex min-w-0 flex-col gap-4" onSubmit={saveEdit}>
                  <SelectRow
                    label="Tone"
                    value={editForm.tone}
                    options={TONE_OPTIONS as unknown as string[]}
                    onChange={(tone) => setEditForm((f) => ({ ...f, tone }))}
                  />
                  <SelectRow
                    label="Person"
                    value={editForm.person}
                    options={PERSON_OPTIONS as unknown as string[]}
                    onChange={(person) => setEditForm((f) => ({ ...f, person }))}
                  />
                  <SelectRow
                    label="Sentence style"
                    value={editForm.sentence_style}
                    options={SENTENCE_STYLE_OPTIONS as unknown as string[]}
                    onChange={(sentence_style) => setEditForm((f) => ({ ...f, sentence_style }))}
                  />
                  <TagEditor
                    label="Vocabulary"
                    items={editForm.vocabulary}
                    onChange={(vocabulary) => setEditForm((f) => ({ ...f, vocabulary }))}
                    variant="default"
                  />
                  <TagEditor
                    label="Avoid"
                    items={editForm.avoid}
                    onChange={(avoid) => setEditForm((f) => ({ ...f, avoid }))}
                    variant="danger"
                  />
                  <div className="flex flex-col gap-1.5">
                    <Label>Opening style</Label>
                    <TextArea
                      value={editForm.opening_style}
                      onChange={(e) => setEditForm((f) => ({ ...f, opening_style: e.target.value }))}
                      className="min-h-[72px]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>CTA style</Label>
                    <TextArea
                      value={editForm.cta_style}
                      onChange={(e) => setEditForm((f) => ({ ...f, cta_style: e.target.value }))}
                      className="min-h-[72px]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Industry</Label>
                    <Input
                      value={editForm.industry}
                      onChange={(e) => setEditForm((f) => ({ ...f, industry: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Target audience</Label>
                    <Input
                      value={editForm.target_audience}
                      onChange={(e) => setEditForm((f) => ({ ...f, target_audience: e.target.value }))}
                    />
                  </div>
                </form>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button type="button" variant="secondary" isDisabled={loading} onPress={() => editModal.close()}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="bv-edit-form"
                  className="bg-[var(--seo-accent)] text-[var(--seo-void)]"
                  isPending={loading}
                >
                  Save
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <FullScreenLoadingOverlay
        show={regenerating}
        message="Scraping website and analyzing brand voice..."
      />
      <FullScreenLoadingOverlay show={loading && editModal.isOpen} message="Saving brand voice…" />
    </div>
  );
}

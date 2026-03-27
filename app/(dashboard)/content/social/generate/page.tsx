"use client";

import type { ContentType } from "@prisma/client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { BatchGenerateOptions } from "@/components/content/social/BatchGenerateOptions";
import { PlatformSelector } from "@/components/content/social/PlatformSelector";
import { SocialPreviewRenderer } from "@/components/content/social/SocialPreviewRenderer";
import { DynamicFormFields } from "@/components/content/DynamicFormFields";
import { useClientContext } from "@/components/providers/ClientProvider";
import type { FormFieldDefinition } from "@/types";

const defaultType: ContentType = "LINKEDIN";

export default function QuickSocialGeneratePage() {
  const router = useRouter();
  const sp = useSearchParams();
  const { activeClientId, activeClient } = useClientContext();
  const [contentType, setContentType] = useState<ContentType>(defaultType);
  const [title, setTitle] = useState("");
  const [fields, setFields] = useState<FormFieldDefinition[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [model, setModel] = useState("");
  const [maxTokens, setMaxTokens] = useState(1024);
  const [batchEnabled, setBatchEnabled] = useState(false);
  const [batchCount, setBatchCount] = useState(3);
  const [loading, setLoading] = useState(false);
  const [resultPreview, setResultPreview] = useState<string>("");
  const [promptOpen, setPromptOpen] = useState(false);

  const socialTitleSuggestion = useMemo(() => {
    const topic = typeof values.topic === "string" ? values.topic : "Post";
    return `${contentType} Post — ${topic}`;
  }, [contentType, values.topic]);

  useEffect(() => {
    const qp = sp.get("platform");
    if (!qp) return;
    const valid: ContentType[] = ["LINKEDIN", "INSTAGRAM", "FACEBOOK", "TWITTER", "REDDIT"];
    if (valid.includes(qp as ContentType)) {
      setContentType(qp as ContentType);
    }
  }, [sp]);

  useEffect(() => {
    void refreshFieldsAndPrompt(contentType, values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClientId, contentType]);

  const refreshFieldsAndPrompt = async (type: ContentType, nextValues?: Record<string, unknown>) => {
    if (!activeClientId) return;
    const fieldRes = await fetch(`/api/clients/${activeClientId}/form-fields/${type}`, { credentials: "include" });
    if (!fieldRes.ok) return;
    const fj = (await fieldRes.json()) as { fields: FormFieldDefinition[] };
    setFields(fj.fields);
    const merged = nextValues ?? values;
    const assembled = await fetch(`/api/clients/${activeClientId}/content/assemble-prompt`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: type, formFieldValues: merged }),
    });
    if (!assembled.ok) return;
    const aj = (await assembled.json()) as { systemPrompt: string; userPrompt: string; model: string; maxTokensDefault?: number };
    setSystemPrompt(aj.systemPrompt);
    setUserPrompt(aj.userPrompt);
    setModel(aj.model);
    setMaxTokens(aj.maxTokensDefault ?? 1024);
  };

  const generate = async () => {
    if (!activeClientId) return;
    const finalTitle = title.trim() || socialTitleSuggestion;
    if (!finalTitle.trim()) {
      toast.danger("Title is required");
      return;
    }
    setLoading(true);
    try {
      const body = {
        title: finalTitle,
        contentType,
        formFieldValues: values,
        systemPrompt,
        userPrompt,
        model,
        maxTokens,
      };
      const url = batchEnabled
        ? `/api/clients/${activeClientId}/content/generate-batch`
        : `/api/clients/${activeClientId}/content/generate`;
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batchEnabled ? { ...body, count: batchCount } : body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error ?? "Generation failed");
      if (batchEnabled) {
        const first = (j as { contentPieces?: Array<{ contentPiece: { id: string }; }>}).contentPieces?.[0]?.contentPiece?.id;
        toast.success(`${batchCount} variations generated`);
        if (first) router.push(`/content/${first}`);
      } else {
        const id = (j as { contentPiece?: { id: string } }).contentPiece?.id;
        if (id) {
          const detail = await fetch(`/api/clients/${activeClientId}/content/${id}`, { credentials: "include" });
          if (detail.ok) {
            const dj = (await detail.json()) as { contentHtml?: string | null };
            setResultPreview(dj.contentHtml ?? "");
          }
        }
        toast.success("Social post generated");
      }
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setLoading(false);
    }
  };

  if (!activeClientId) {
    return <Text className="p-8 text-[var(--seo-mute)]">Select a client first.</Text>;
  }

  return (
    <div className="grid gap-6 pb-10 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Quick Social Post</h1>
          <Text className="text-sm text-[var(--seo-mute)]">{activeClient?.name ?? "Workspace"}</Text>
        </div>
        <PlatformSelector
          value={contentType}
          onChange={(next) => {
            setContentType(next);
            void refreshFieldsAndPrompt(next, values);
            if (!title.trim()) setTitle(`${next} Post`);
          }}
        />
        <Card className="border border-[var(--seo-border)] p-4">
          <label className="mb-1 block text-sm font-medium text-[var(--seo-ink)]">Title</label>
          <input
            className="w-full rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={socialTitleSuggestion}
          />
          <div className="mt-4">
            <DynamicFormFields
              fields={fields}
              values={values}
              onChange={(k, v) => {
                const next = { ...values, [k]: v };
                setValues(next);
              }}
            />
          </div>
        </Card>
      </div>
      <div className="space-y-4 lg:col-span-2">
        <Card className="border border-[var(--seo-border)] p-4">
          <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Generation options</Text>
          <div className="mt-2 space-y-3">
            <Button variant="secondary" onPress={() => void refreshFieldsAndPrompt(contentType)}>
              Refresh prompt
            </Button>
            <div className="text-xs text-[var(--seo-mute)]">Model: {model || "—"} · Max tokens: {maxTokens}</div>
            <BatchGenerateOptions
              enabled={batchEnabled}
              count={batchCount}
              onEnabledChange={setBatchEnabled}
              onCountChange={setBatchCount}
            />
            <Button className="w-full bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void generate()} isPending={loading}>
              {batchEnabled ? `Generate ${batchCount} Variations` : "Generate"}
            </Button>
            <Button variant="secondary" className="w-full" onPress={() => setPromptOpen((v) => !v)}>
              {promptOpen ? "Hide prompt preview" : "Show prompt preview"}
            </Button>
            {promptOpen ? (
              <pre className="max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap">
                SYSTEM:
                {"\n"}
                {systemPrompt}
                {"\n\n"}
                USER:
                {"\n"}
                {userPrompt}
              </pre>
            ) : null}
          </div>
        </Card>
        {resultPreview ? (
          <Card className="border border-[var(--seo-border)] p-4">
            <Text className="mb-3 text-xs font-semibold uppercase text-[var(--seo-mute)]">Latest preview</Text>
            <SocialPreviewRenderer contentType={contentType} clientName={activeClient?.name ?? "Client"} content={resultPreview} />
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" onPress={() => router.push("/content/social")}>Go to Social Hub</Button>
              <Button variant="secondary" onPress={() => router.push("/content")}>Open Content List</Button>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

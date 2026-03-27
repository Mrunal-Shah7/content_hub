"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Card, Modal, Text, TextArea } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import { CsvMetaImport, type MetaInputRow } from "@/components/content/meta/CsvMetaImport";
import { MetaTagsInputTable } from "@/components/content/meta/MetaTagsInputTable";
import { MetaTagsResultsTable, type MetaResultRow } from "@/components/content/meta/MetaTagsResultsTable";

function newRow(): MetaInputRow {
  return { id: `row_${Math.random().toString(36).slice(2, 9)}`, url: "", pageType: "", primaryKeyword: "" };
}

function stripCodeFence(raw: string): string {
  return raw.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
}

export default function MetaGeneratorPage() {
  const { activeClientId, activeClient } = useClientContext();
  const [rows, setRows] = useState<MetaInputRow[]>([newRow(), newRow(), newRow()]);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [clientTemplateId, setClientTemplateId] = useState<string | null>(null);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [model, setModel] = useState("claude-haiku-4-5-20251001");
  const [loading, setLoading] = useState(false);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [globalTemplates, setGlobalTemplates] = useState<Array<{ id: string; name: string; isDefault?: boolean }>>([]);
  const [clientTemplates, setClientTemplates] = useState<Array<{ id: string; name: string }>>([]);
  const [results, setResults] = useState<MetaResultRow[]>([]);
  const [tokenUsage, setTokenUsage] = useState<{ inputTokens: number; outputTokens: number; totalCost: number } | null>(null);
  const [generatedPieceId, setGeneratedPieceId] = useState<string | null>(null);
  const [csvDraft, setCsvDraft] = useState("");
  const importModal = useOverlayState();
  const promptOpen = useOverlayState();

  useEffect(() => {
    if (!activeClientId) return;
    let cancelled = false;
    (async () => {
      setTemplatesLoading(true);
      try {
        const [gr, cr] = await Promise.all([
          fetch(`/api/templates?contentType=META`, { credentials: "include" }),
          fetch(`/api/clients/${activeClientId}/templates?contentType=META`, { credentials: "include" }),
        ]);
        if (gr.ok && !cancelled) {
          const g = (await gr.json()) as Array<{ id: string; name: string; isDefault?: boolean }>;
          setGlobalTemplates(g);
        }
        if (cr.ok && !cancelled) {
          const c = (await cr.json()) as Array<{ id: string; name: string }>;
          setClientTemplates(c);
        }
      } finally {
        if (!cancelled) setTemplatesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeClientId]);

  const validRows = useMemo(
    () => rows.filter((r) => r.url.trim() && r.primaryKeyword.trim()).map((r) => ({
      url: r.url.trim(),
      page_type: r.pageType.trim() || "other",
      primary_keyword: r.primaryKeyword.trim(),
    })),
    [rows],
  );

  const refreshPrompt = async () => {
    if (!activeClientId) return;
    if (!validRows.length) {
      toast.danger("Add at least one valid row first.");
      return;
    }
    const formFieldValues = {
      pages_json: JSON.stringify(validRows, null, 2),
      page_count: validRows.length,
    };
    const res = await fetch(`/api/clients/${activeClientId}/content/assemble-prompt`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: "META", templateId, clientTemplateId, formFieldValues }),
    });
    if (!res.ok) {
      toast.danger("Could not assemble prompt.");
      return;
    }
    const j = (await res.json()) as { systemPrompt: string; userPrompt: string; model: string };
    setSystemPrompt(j.systemPrompt);
    setUserPrompt(j.userPrompt);
    setModel(j.model);
    toast.success("Prompt refreshed");
  };

  const generate = async () => {
    if (!activeClientId) return;
    if (!validRows.length) {
      toast.danger("Add at least one valid row.");
      return;
    }
    setLoading(true);
    try {
      const now = new Date().toISOString().slice(0, 10);
      const res = await fetch(`/api/clients/${activeClientId}/content/generate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Meta Tags Batch — ${activeClient?.name ?? "Client"} — ${now}`,
          contentType: "META",
          templateId,
          clientTemplateId,
          formFieldValues: { pages_json: JSON.stringify(validRows, null, 2) },
          systemPrompt,
          userPrompt,
          model,
          maxTokens,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error ?? "Generation failed");
      const content = ((j as { contentPiece?: { contentHtml?: string } }).contentPiece?.contentHtml ?? "") as string;
      setGeneratedPieceId((j as { contentPiece?: { id?: string } }).contentPiece?.id ?? null);
      const jsonMatch = content.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
      const jsonText = stripCodeFence((jsonMatch?.[1] ?? "").replace(/&quot;/g, "\""));
      const parsed = JSON.parse(jsonText) as Array<Record<string, unknown>>;
      const normalized = parsed.map((r) => ({
        url: String(r.url ?? ""),
        meta_title: String(r.meta_title ?? ""),
        meta_description: String(r.meta_description ?? ""),
      }));
      setResults(normalized);
      const usage = (j as { tokenUsage?: { generation?: { inputTokens: number; outputTokens: number }; total?: { totalCost: number } } }).tokenUsage;
      if (usage?.generation && usage.total) {
        setTokenUsage({
          inputTokens: usage.generation.inputTokens,
          outputTokens: usage.generation.outputTokens,
          totalCost: usage.total.totalCost,
        });
      }
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Meta generation failed");
    } finally {
      setLoading(false);
    }
  };

  if (!activeClientId) return <Text className="p-8 text-[var(--seo-mute)]">Select a client first.</Text>;

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          Bulk Meta Tag Generator — {activeClient?.name ?? "Client"}
        </h1>
        <Text className="text-sm text-[var(--seo-mute)]">Generate SEO meta titles and descriptions for multiple pages at once.</Text>
      </div>
      <MetaTagsInputTable rows={rows} onChange={setRows} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onPress={() => setRows([...rows, newRow()])}>Add Row</Button>
        <Button variant="secondary" onPress={() => setRows([...rows, newRow(), newRow(), newRow(), newRow(), newRow()])}>Add 5 Rows</Button>
        <Button variant="secondary" onPress={() => setRows([])}>Clear All</Button>
        <Button variant="secondary" onPress={() => importModal.open()}>Import from CSV</Button>
      </div>
      <Card className="border border-[var(--seo-border)] p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Global Template
            </Text>
            <select
              className="rounded border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
              value={templateId ?? ""}
              onChange={(e) => setTemplateId(e.target.value || null)}
              disabled={templatesLoading}
            >
              <option value="">Default META template</option>
              {globalTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.isDefault ? " ★" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Client Template
            </Text>
            <select
              className="rounded border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
              value={clientTemplateId ?? ""}
              onChange={(e) => setClientTemplateId(e.target.value || null)}
              disabled={templatesLoading}
            >
              <option value="">No client override</option>
              {clientTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              Max Tokens
            </Text>
            <input
              type="number"
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
              className="rounded border border-[var(--seo-border)] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onPress={() => void refreshPrompt()}>Refresh Prompt</Button>
          <Button variant="secondary" onPress={() => promptOpen.open()}>Prompt Preview</Button>
          <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void generate()} isPending={loading}>
            Generate Meta Tags
          </Button>
        </div>
      </Card>
      {results.length ? (
        <Card className="border border-[var(--seo-border)] p-4">
          <Text className="mb-3 font-semibold text-[var(--seo-ink)]">Results</Text>
          <MetaTagsResultsTable rows={results} onChange={setResults} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              className="bg-[var(--seo-accent)] text-[var(--seo-void)]"
              onPress={async () => {
                if (!generatedPieceId || !activeClientId) {
                  toast.warning("Generate first to create a batch piece.");
                  return;
                }
                const html = `<table><thead><tr><th>URL</th><th>Meta Title</th><th>Chars</th><th>Meta Description</th><th>Chars</th></tr></thead><tbody>${results
                  .map((r) => `<tr><td>${r.url}</td><td>${r.meta_title}</td><td>${r.meta_title.length}</td><td>${r.meta_description}</td><td>${r.meta_description.length}</td></tr>`)
                  .join("")}</tbody></table><pre>${JSON.stringify(results, null, 2)}</pre>`;
                const put = await fetch(`/api/clients/${activeClientId}/content/${generatedPieceId}`, {
                  method: "PUT",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    contentJson: results,
                    contentHtml: html,
                    metaTitle: results[0]?.meta_title ?? null,
                    metaDescription: results[0]?.meta_description ?? null,
                  }),
                });
                if (!put.ok) {
                  toast.danger("Save failed");
                  return;
                }
                toast.success("Saved all edits to batch content piece");
              }}
            >
              Save All
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                const csv = ["url,meta_title,meta_description", ...results.map((r) => `"${r.url.replace(/"/g, '""')}","${r.meta_title.replace(/"/g, '""')}","${r.meta_description.replace(/"/g, '""')}"`)].join("\n");
                void navigator.clipboard.writeText(csv);
                toast.success("Copied CSV");
              }}
            >
              Copy All as CSV
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                void navigator.clipboard.writeText(JSON.stringify(results, null, 2));
                toast.success("Copied JSON");
              }}
            >
              Copy All as JSON
            </Button>
          </div>
          {tokenUsage ? (
            <Text className="mt-3 text-xs text-[var(--seo-mute)]">
              Tokens: {tokenUsage.inputTokens} in / {tokenUsage.outputTokens} out · Cost: ${tokenUsage.totalCost.toFixed(4)}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Modal.Root state={importModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center">
            <Modal.Dialog aria-label="Import CSV">
              <Modal.Header><Modal.Heading>Import meta rows from CSV</Modal.Heading></Modal.Header>
              <Modal.Body>
                <CsvMetaImport
                  value={csvDraft}
                  onValueChange={setCsvDraft}
                  onImport={(imported) => {
                    setRows((prev) => [...prev, ...imported]);
                    importModal.close();
                    toast.success(`Imported ${imported.length} rows`);
                  }}
                />
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => importModal.close()}>Close</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>

      <Modal.Root state={promptOpen}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg">
            <Modal.Dialog aria-label="Prompt Preview">
              <Modal.Header><Modal.Heading>Prompt Preview</Modal.Heading></Modal.Header>
              <Modal.Body>
                <TextArea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} className="min-h-[140px] font-mono text-xs" />
                <TextArea value={userPrompt} onChange={(e) => setUserPrompt(e.target.value)} className="min-h-[180px] font-mono text-xs" />
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => promptOpen.close()}>Close</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

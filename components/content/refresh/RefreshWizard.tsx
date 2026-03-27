"use client";

import { useState } from "react";
import { Button, Card, Text, TextArea } from "@heroui/react";
import { GapAnalysisDisplay } from "@/components/content/refresh/GapAnalysisDisplay";
import { RefreshPromptPreview } from "@/components/content/refresh/RefreshPromptPreview";
import type { GapAnalysisResult } from "@/types";

type Piece = {
  id: string;
  title: string;
  type: string;
  primaryKeyword: string | null;
  publishedUrl: string | null;
  contentHtml: string | null;
  updatedAt: string;
};

type Props = {
  clientId: string;
  piece: Piece;
  onDoneOpenEditor: () => void;
  onViewChanges: (beforeHtml: string, afterHtml: string) => void;
};

export function RefreshWizard({ clientId, piece, onDoneOpenEditor, onViewChanges }: Props) {
  const [step, setStep] = useState(1);
  const [competitorNotes, setCompetitorNotes] = useState("");
  const [publishedUrl, setPublishedUrl] = useState(piece.publishedUrl ?? "");
  const [analysis, setAnalysis] = useState<GapAnalysisResult | null>(null);
  const [analysisCost, setAnalysisCost] = useState<number>(0);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [maxTokens, setMaxTokens] = useState(4096);
  const [refreshSummary, setRefreshSummary] = useState("");
  const [afterHtml, setAfterHtml] = useState("");
  const [qaPassed, setQaPassed] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const runAnalyze = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${piece.id}/refresh/analyze`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competitorNotes }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Analysis failed");
      setAnalysis(j.gapAnalysis);
      setAnalysisCost(j.tokenUsage?.costEstimate ?? 0);
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  const loadPrompt = async () => {
    if (!analysis) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${piece.id}/refresh/preview-prompt`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gapAnalysis: analysis }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Prompt preview failed");
      setSystemPrompt(j.systemPrompt);
      setUserPrompt(j.userPrompt);
      setMaxTokens(j.maxTokensDefault ?? 4096);
      setStep(3);
    } finally {
      setLoading(false);
    }
  };

  const execute = async () => {
    if (!analysis) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${piece.id}/refresh/execute`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gapAnalysis: analysis, systemPrompt, userPrompt, maxTokens }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Refresh failed");
      setRefreshSummary(j.refreshSummary ?? "");
      setAfterHtml(j.contentPiece?.contentHtml ?? "");
      setQaPassed(Boolean(j.qaPassed));
      setStep(4);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {step === 1 ? (
        <Card className="border border-[var(--seo-border)] p-4">
          <Text className="text-lg font-semibold text-[var(--seo-ink)]">{piece.title}</Text>
          <Text className="text-sm text-[var(--seo-mute)]">{piece.type} · Last updated {new Date(piece.updatedAt).toLocaleDateString()}</Text>
          <div className="mt-3 space-y-2">
            <label className="block text-sm font-medium text-[var(--seo-ink)]">Published URL</label>
            <input value={publishedUrl} onChange={(e) => setPublishedUrl(e.target.value)} className="w-full rounded border border-[var(--seo-border)] px-3 py-2 text-sm" />
            <label className="block text-sm font-medium text-[var(--seo-ink)]">Competitor Notes</label>
            <TextArea value={competitorNotes} onChange={(e) => setCompetitorNotes(e.target.value)} className="min-h-[120px]" />
          </div>
          <div className="mt-4">
            <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void runAnalyze()} isPending={loading}>
              Run Gap Analysis
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 2 && analysis ? (
        <Card className="border border-[var(--seo-border)] p-4">
          <GapAnalysisDisplay analysis={analysis} />
          <Text className="mt-3 text-xs text-[var(--seo-mute)]">Gap analysis cost: ${analysisCost.toFixed(4)}</Text>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" onPress={() => setStep(1)}>Back</Button>
            <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void loadPrompt()} isPending={loading}>
              Proceed to Rewrite
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card className="border border-[var(--seo-border)] p-4">
          <RefreshPromptPreview
            systemPrompt={systemPrompt}
            userPrompt={userPrompt}
            maxTokens={maxTokens}
            onSystemChange={setSystemPrompt}
            onUserChange={setUserPrompt}
            onMaxTokensChange={setMaxTokens}
          />
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" onPress={() => setStep(2)}>Back</Button>
            <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void execute()} isPending={loading}>
              Execute Refresh
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 4 ? (
        <Card className="border border-[var(--seo-border)] p-4">
          <Text className="text-lg font-semibold text-[var(--seo-ink)]">Refresh complete</Text>
          <Text className="mt-2 text-sm text-[var(--seo-mute)]">{refreshSummary}</Text>
          <Text className={`mt-2 text-sm font-medium ${qaPassed ? "text-emerald-700" : "text-amber-700"}`}>
            {qaPassed ? "QA passed" : "QA flagged issues"}
          </Text>
          <div className="mt-4 flex gap-2">
            <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={onDoneOpenEditor}>Open in Editor</Button>
            <Button variant="secondary" onPress={() => onViewChanges(piece.contentHtml ?? "", afterHtml)}>View Changes</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

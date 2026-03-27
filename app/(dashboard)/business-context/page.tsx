"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { BusinessContextForm } from "@/components/business-context/BusinessContextForm";
import { useClientContext } from "@/components/providers/ClientProvider";
import { businessContextSchema } from "@/lib/validations/businessContext";
import type { BusinessContext } from "@/types";

function emptyBusinessContext(): BusinessContext {
  return {
    companyOverview: "",
    services: [{}],
    uniqueSellingPoints: [],
    teamHighlights: [],
    pricingInfo: "",
    clientTestimonials: [],
    companyStats: [],
    targetMarkets: [],
    processOverview: "",
    additionalContext: "",
  };
}

export default function BusinessContextPage() {
  const { activeClientId, activeClient } = useClientContext();
  const [value, setValue] = useState<BusinessContext>(emptyBusinessContext());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}`, { credentials: "include" });
      if (!res.ok) return;
      const data = (await res.json()) as { businessContext?: unknown };
      const parsed = businessContextSchema.safeParse(data.businessContext);
      setValue(parsed.success ? parsed.data : emptyBusinessContext());
    } finally {
      setLoading(false);
    }
  }, [activeClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSave = async () => {
    if (!activeClientId) return;
    const parsed = businessContextSchema.safeParse(value);
    if (!parsed.success) {
      toast.danger("Please correct business context fields before saving.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessContext: parsed.data }),
      });
      if (!res.ok) {
        toast.danger("Could not save business context.");
        return;
      }
      toast.success("Business context saved");
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
        <Text className="text-[var(--seo-mute)]">Select a client from the navbar to manage Business Info.</Text>
      </Card>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          Business Context — {activeClient?.name ?? "Client"}
        </h1>
        <Text className="mt-1 text-sm text-[var(--seo-mute)]">
          Add your client&apos;s real business information. This data is automatically included in webpage content
          generation so Claude produces grounded, specific content instead of generic placeholders.
        </Text>
      </div>
      {loading ? (
        <Text className="text-[var(--seo-mute)]">Loading business context…</Text>
      ) : (
        <BusinessContextForm value={value} onChange={setValue} onSave={onSave} saving={saving} />
      )}
    </div>
  );
}

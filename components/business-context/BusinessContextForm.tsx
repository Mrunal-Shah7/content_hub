"use client";

import { useState } from "react";
import { Accordion, Button, Input, Label, Text, TextArea } from "@heroui/react";
import { ServiceDetailCard } from "@/components/business-context/ServiceDetailCard";
import type { BusinessContext, ServiceDetail } from "@/types";

type Props = {
  value: BusinessContext;
  onChange: (next: BusinessContext) => void;
  onSave: () => void;
  saving?: boolean;
};

function asList(value: string[] | undefined): string[] {
  return Array.isArray(value) ? value : [];
}

function TagEditor({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    const next = draft.trim();
    if (!next) return;
    if (value.includes(next)) {
      setDraft("");
      return;
    }
    onChange([...value, next]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            // Prevent “I typed but didn’t press Enter” data loss.
            commit();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            commit();
          }}
        />
        <Button type="button" variant="secondary" onPress={commit}>
          Add
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {value.map((item, idx) => (
          <button
            key={`${item}-${idx}`}
            type="button"
            className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-[var(--seo-ink)]"
            onClick={() => onChange(value.filter((_, i) => i !== idx))}
          >
            {item} ×
          </button>
        ))}
      </div>
    </div>
  );
}

function TestimonialList({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {value.map((item, idx) => (
        <div key={idx} className="flex gap-2">
          <TextArea
            value={item}
            onChange={(e) => {
              const next = [...value];
              next[idx] = e.target.value;
              onChange(next);
            }}
            placeholder="Paste a real client testimonial (e.g., 'Acme Corp increased our organic traffic by 43% in 6 months. — Sarah Chen, VP Marketing, TechFlow')"
            className="min-h-[84px] flex-1"
          />
          <Button size="sm" variant="secondary" onPress={() => onChange(value.filter((_, i) => i !== idx))}>
            Remove
          </Button>
        </div>
      ))}
      <Button size="sm" variant="secondary" className="w-fit" onPress={() => onChange([...value, ""])}>
        Add Testimonial
      </Button>
    </div>
  );
}

export function BusinessContextForm({ value, onChange, onSave, saving }: Props) {
  const services = Array.isArray(value.services) && value.services.length ? value.services : [{}];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
        <Text className="text-sm text-blue-900">
          Fill this in once. It&apos;s used automatically every time you generate webpage content for this client.
        </Text>
      </div>
      <Accordion.Root defaultExpandedKeys={new Set(["company", "services"])}>
        <Accordion.Item id="company" className="border-b border-[var(--seo-border)]">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 1: Company Overview
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="pb-4">
              <Label>Company Overview</Label>
              <TextArea
                value={value.companyOverview ?? ""}
                onChange={(e) => onChange({ ...value, companyOverview: e.target.value })}
                className="mt-1 min-h-[100px] w-full"
                placeholder="Brief description of the company, what they do, and their mission. (e.g., 'Acme Corp is a B2B SaaS company that provides AI-powered CRM tools for mid-market sales teams. Founded in 2019, they serve 500+ companies across North America.')"
              />
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>

        <Accordion.Item id="services" className="border-b border-[var(--seo-border)]">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 2: Services / Products
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="space-y-3 pb-4">
              {services.map((service, idx) => (
                <ServiceDetailCard
                  key={idx}
                  index={idx}
                  value={service}
                  onChange={(next) => {
                    const cloned = [...services];
                    cloned[idx] = next as ServiceDetail;
                    onChange({ ...value, services: cloned });
                  }}
                  onRemove={() => onChange({ ...value, services: services.filter((_, i) => i !== idx) })}
                />
              ))}
              <Button
                size="sm"
                variant="secondary"
                onPress={() => onChange({ ...value, services: [...services, {}] })}
              >
                Add Service
              </Button>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>

        <Accordion.Item id="diff" className="border-b border-[var(--seo-border)]">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 3: Differentiators
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="grid gap-4 pb-4 md:grid-cols-2">
              <TagEditor
                label="Unique Selling Points"
                value={asList(value.uniqueSellingPoints)}
                placeholder="Add USPs (e.g., 'Proprietary keyword clustering algorithm', '10+ years in B2B SaaS SEO')"
                onChange={(next) => onChange({ ...value, uniqueSellingPoints: next })}
              />
              <TagEditor
                label="Company Stats"
                value={asList(value.companyStats)}
                placeholder="Add key stats (e.g., '500+ clients served', '98% retention rate', '$2M+ revenue generated for clients')"
                onChange={(next) => onChange({ ...value, companyStats: next })}
              />
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>

        <Accordion.Item id="proof" className="border-b border-[var(--seo-border)]">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 4: Social Proof
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="pb-4">
              <Label>Client Testimonials</Label>
              <div className="mt-1">
                <TestimonialList
                  value={asList(value.clientTestimonials)}
                  onChange={(next) => onChange({ ...value, clientTestimonials: next })}
                />
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>

        <Accordion.Item id="ops" className="border-b border-[var(--seo-border)]">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 5: Operations
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="grid gap-4 pb-4 md:grid-cols-2">
              <TagEditor
                label="Target Markets"
                value={asList(value.targetMarkets)}
                placeholder="Add target markets (e.g., 'B2B SaaS', 'E-commerce', 'Healthcare')"
                onChange={(next) => onChange({ ...value, targetMarkets: next })}
              />
              <TagEditor
                label="Team Highlights"
                value={asList(value.teamHighlights)}
                placeholder="Add team highlights (e.g., '12 certified SEO specialists', 'Average 8 years experience')"
                onChange={(next) => onChange({ ...value, teamHighlights: next })}
              />
              <div className="md:col-span-2">
                <Label>Process Overview</Label>
                <TextArea
                  value={value.processOverview ?? ""}
                  onChange={(e) => onChange({ ...value, processOverview: e.target.value })}
                  className="mt-1 min-h-[96px] w-full"
                  placeholder="How do you work with clients? (e.g., 'Our 4-step process: Discovery → Audit → Strategy → Execution. Every client gets a dedicated account manager and bi-weekly reporting.')"
                />
              </div>
              <div className="md:col-span-2">
                <Label>Pricing Overview</Label>
                <TextArea
                  value={value.pricingInfo ?? ""}
                  onChange={(e) => onChange({ ...value, pricingInfo: e.target.value })}
                  className="mt-1 min-h-[72px] w-full"
                  placeholder="General pricing structure (e.g., 'Three tiers: Starter at $500/mo, Growth at $1,200/mo, Enterprise custom pricing. All plans include monthly reporting.')"
                />
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>

        <Accordion.Item id="extra">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between py-3 text-left font-semibold text-[var(--seo-ink)]">
              Section 6: Additional Context
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="pb-4">
              <Label>Additional Context</Label>
              <TextArea
                value={value.additionalContext ?? ""}
                onChange={(e) => onChange({ ...value, additionalContext: e.target.value })}
                className="mt-1 min-h-[110px] w-full"
                placeholder="Anything else relevant that should inform content generation — company history, awards, partnerships, certifications, recent news, etc."
              />
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>

      <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" isPending={saving} onPress={onSave}>
        Save Business Context
      </Button>
    </div>
  );
}

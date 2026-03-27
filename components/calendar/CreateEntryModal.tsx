"use client";

import type { Platform } from "@prisma/client";
import Link from "next/link";
import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { Button, Modal, Text, TextArea } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import type { ContentPieceOption } from "@/components/calendar/types";

const platforms: Platform[] = ["WEBSITE", "LINKEDIN", "INSTAGRAM", "FACEBOOK", "TWITTER", "REDDIT"];

function matchesPlatform(platform: Platform, type: ContentPieceOption["type"]) {
  if (platform === "WEBSITE") {
    return type === "BLOG" || type === "WEBPAGE" || type === "META" || type === "PRODUCT";
  }
  return type === platform;
}

type Props = {
  open: boolean;
  onClose: () => void;
  clientId: string;
  defaultDate: Date;
  contentOptions: ContentPieceOption[];
  onCreated: () => void;
};

export function CreateEntryModal({ open, onClose, clientId, defaultDate, contentOptions, onCreated }: Props) {
  const modal = useOverlayState({
    isOpen: open,
    onOpenChange: (isOpen) => {
      if (!isOpen) onClose();
    },
  });
  const [plannedDate, setPlannedDate] = useState(format(defaultDate, "yyyy-MM-dd"));
  const [platform, setPlatform] = useState<Platform>("WEBSITE");
  const [contentPieceId, setContentPieceId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPlannedDate(format(defaultDate, "yyyy-MM-dd"));
    setPlatform("WEBSITE");
    setContentPieceId("");
    setNotes("");
  }, [defaultDate, open]);

  const createHref = useMemo(
    () => `/content/generate?scheduledDate=${encodeURIComponent(plannedDate)}&platform=${encodeURIComponent(platform)}`,
    [plannedDate, platform],
  );
  const platformFilteredOptions = useMemo(
    () => contentOptions.filter((opt) => matchesPlatform(platform, opt.type)),
    [contentOptions, platform],
  );

  const submit = async () => {
    if (!plannedDate) {
      toast.danger("Planned date is required.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/calendar`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plannedDate,
          platform,
          contentPieceId: contentPieceId || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to create entry");
      }
      toast.success("Entry added to calendar");
      onCreated();
      onClose();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to create entry");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal.Root state={modal}>
      <Modal.Backdrop isDismissable>
        <Modal.Container placement="center" size="lg">
          <Modal.Dialog aria-label="Create calendar entry">
            <Modal.Header>
              <Modal.Heading>Create Calendar Entry</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="space-y-4">
              <div className="space-y-1">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Planned date</Text>
                <input
                  type="date"
                  className="w-full rounded-lg border border-[var(--seo-border)] px-3 py-2 text-sm"
                  value={plannedDate}
                  onChange={(e) => setPlannedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Platform</Text>
                <select
                  className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                >
                  {platforms.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Link to content piece (optional)</Text>
                <select
                  className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                  value={contentPieceId}
                  onChange={(e) => setContentPieceId(e.target.value)}
                >
                  <option value="">Unlinked placeholder</option>
                  {platformFilteredOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({o.type})
                    </option>
                  ))}
                </select>
                {platformFilteredOptions.length === 0 ? (
                  <Text className="mt-1 text-xs text-[var(--seo-mute)]">
                    No existing content pieces match the selected platform.
                  </Text>
                ) : null}
                <Link href={createHref} className="inline-block text-xs font-medium text-[var(--seo-accent-dim)] hover:underline">
                  Or Create New Content →
                </Link>
              </div>
              <div className="space-y-1">
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Notes</Text>
                <TextArea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Planning notes, topic ideas, etc."
                />
              </div>
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button variant="secondary" onPress={onClose}>Cancel</Button>
              <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void submit()} isPending={saving}>
                Add entry
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
}

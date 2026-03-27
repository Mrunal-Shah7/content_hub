"use client";

import type { Platform } from "@prisma/client";
import { format, parseISO } from "date-fns";
import { useEffect, useState } from "react";
import { Button, Modal, Text, TextArea } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { toast } from "@heroui/react";
import type { CalendarEntry, ContentPieceOption } from "@/components/calendar/types";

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
  entry: CalendarEntry | null;
  contentOptions: ContentPieceOption[];
  onSaved: () => void;
};

export function EditEntryModal({ open, onClose, clientId, entry, contentOptions, onSaved }: Props) {
  const modal = useOverlayState({
    isOpen: open,
    onOpenChange: (isOpen) => {
      if (!isOpen) onClose();
    },
  });
  const [plannedDate, setPlannedDate] = useState("");
  const [platform, setPlatform] = useState<Platform>("WEBSITE");
  const [contentPieceId, setContentPieceId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const platformFilteredOptions = contentOptions.filter((opt) => matchesPlatform(platform, opt.type));

  useEffect(() => {
    if (!entry || !open) return;
    setPlannedDate(format(parseISO(entry.plannedDate), "yyyy-MM-dd"));
    setPlatform(entry.platform);
    setContentPieceId(entry.contentPieceId ?? "");
    setNotes(entry.notes ?? "");
  }, [entry, open]);

  const save = async () => {
    if (!entry) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/calendar/${entry.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plannedDate,
          platform,
          contentPieceId: contentPieceId || null,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to update entry");
      }
      toast.success("Calendar entry updated");
      onSaved();
      onClose();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to update entry");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!entry) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/calendar/${entry.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to delete entry");
      }
      toast.success("Calendar entry deleted");
      onSaved();
      onClose();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to delete entry");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal.Root state={modal}>
      <Modal.Backdrop isDismissable>
        <Modal.Container placement="center" size="lg">
          <Modal.Dialog aria-label="Edit calendar entry">
            <Modal.Header>
              <Modal.Heading>Edit Calendar Entry</Modal.Heading>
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
                <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Linked content piece</Text>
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
            <Modal.Footer className="flex w-full items-center justify-between gap-2">
              <Button className="bg-red-600 text-white" onPress={() => void remove()} isPending={deleting}>
                Delete Entry
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onPress={onClose}>Cancel</Button>
                <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void save()} isPending={saving}>
                  Save
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
}

"use client";

import type { ContentType, ContentStatus } from "@prisma/client";
import { Button, Tabs, Text } from "@heroui/react";

type Row = {
  id: string;
  title: string;
  type: ContentType;
  primaryKeyword: string | null;
  publishedUrl: string | null;
  status: ContentStatus;
  updatedAt: string;
  daysSinceUpdate: number;
};

type Props = {
  stale: Row[];
  flagged: Row[];
  onStart: (id: string) => void;
  onView: (id: string) => void;
  onUnflag: (id: string) => void;
};

function QueueTable({
  rows,
  onStart,
  onView,
  onUnflag,
  showUnflag,
}: {
  rows: Row[];
  onStart: (id: string) => void;
  onView: (id: string) => void;
  onUnflag: (id: string) => void;
  showUnflag: boolean;
}) {
  if (!rows.length) {
    return <Text className="text-sm text-[var(--seo-mute)]">No items in this queue.</Text>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--seo-border)] bg-white">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-[var(--seo-mute)]">
          <tr>
            <th className="px-3 py-2 text-left">Title</th>
            <th className="px-3 py-2 text-left">Type</th>
            <th className="px-3 py-2 text-left">Keyword</th>
            <th className="px-3 py-2 text-left">URL</th>
            <th className="px-3 py-2 text-left">Last Updated</th>
            <th className="px-3 py-2 text-left">Days</th>
            <th className="px-3 py-2 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-[var(--seo-border)]/80">
              <td className="px-3 py-2">{r.title}</td>
              <td className="px-3 py-2">{r.type}</td>
              <td className="px-3 py-2">{r.primaryKeyword ?? "—"}</td>
              <td className="px-3 py-2 max-w-[280px] truncate">{r.publishedUrl ?? "—"}</td>
              <td className="px-3 py-2">{new Date(r.updatedAt).toLocaleDateString()}</td>
              <td className="px-3 py-2">{r.daysSinceUpdate}</td>
              <td className="px-3 py-2">
                <div className="flex gap-2">
                  <Button size="sm" onPress={() => onStart(r.id)}>Start Refresh</Button>
                  <Button size="sm" variant="secondary" onPress={() => onView(r.id)}>View</Button>
                  {showUnflag ? (
                    <Button size="sm" variant="secondary" onPress={() => onUnflag(r.id)}>Unflag</Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RefreshQueue({ stale, flagged, onStart, onView, onUnflag }: Props) {
  return (
    <Tabs variant="secondary" defaultSelectedKey="stale">
      <Tabs.ListContainer className="border-b border-[var(--seo-border)]">
        <Tabs.List aria-label="Refresh queues">
          <Tabs.Tab id="stale">Auto-Detected Stale ({stale.length})</Tabs.Tab>
          <Tabs.Tab id="flagged">Manually Flagged ({flagged.length})</Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="stale" className="mt-4">
        <QueueTable rows={[...stale].sort((a, b) => b.daysSinceUpdate - a.daysSinceUpdate)} onStart={onStart} onView={onView} onUnflag={onUnflag} showUnflag={false} />
      </Tabs.Panel>
      <Tabs.Panel id="flagged" className="mt-4">
        <QueueTable rows={flagged} onStart={onStart} onView={onView} onUnflag={onUnflag} showUnflag />
      </Tabs.Panel>
    </Tabs>
  );
}

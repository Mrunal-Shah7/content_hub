"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button, Modal, Text } from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import { RefreshComparison } from "@/components/content/refresh/RefreshComparison";
import { RefreshWizard } from "@/components/content/refresh/RefreshWizard";
import { useClientContext } from "@/components/providers/ClientProvider";

type Piece = {
  id: string;
  title: string;
  type: string;
  primaryKeyword: string | null;
  publishedUrl: string | null;
  contentHtml: string | null;
  updatedAt: string;
};

export default function PieceRefreshPage() {
  const params = useParams();
  const router = useRouter();
  const pieceId = typeof params.pieceId === "string" ? params.pieceId : "";
  const { activeClientId } = useClientContext();
  const [piece, setPiece] = useState<Piece | null>(null);
  const [beforeHtml, setBeforeHtml] = useState("");
  const [afterHtml, setAfterHtml] = useState("");
  const compareModal = useOverlayState();

  useEffect(() => {
    if (!activeClientId || !pieceId) return;
    void (async () => {
      const res = await fetch(`/api/clients/${activeClientId}/content/${pieceId}`, { credentials: "include" });
      if (!res.ok) return;
      setPiece((await res.json()) as Piece);
    })();
  }, [activeClientId, pieceId]);

  if (!activeClientId) return <Text className="p-8 text-[var(--seo-mute)]">Select a client first.</Text>;
  if (!piece) return <Text className="p-8 text-[var(--seo-mute)]">Loading refresh wizard...</Text>;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Refresh Content</h1>
          <Text className="text-sm text-[var(--seo-mute)]">{piece.title}</Text>
        </div>
        <Button variant="secondary" onPress={() => router.push("/content/refresh")}>Back to Refresh Queue</Button>
      </div>

      <RefreshWizard
        clientId={activeClientId}
        piece={piece}
        onDoneOpenEditor={() => router.push(`/content/${piece.id}`)}
        onViewChanges={(before, after) => {
          setBeforeHtml(before);
          setAfterHtml(after);
          compareModal.open();
        }}
      />

      <Modal.Root state={compareModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="lg" className="max-w-6xl">
            <Modal.Dialog aria-label="Refresh comparison">
              <Modal.Header><Modal.Heading>Before / After Comparison</Modal.Heading></Modal.Header>
              <Modal.Body>
                <RefreshComparison beforeHtml={beforeHtml} afterHtml={afterHtml} />
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => compareModal.close()}>Close</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}

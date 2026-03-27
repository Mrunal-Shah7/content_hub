"use client";

import { createPortal } from "react-dom";
import { Text } from "@heroui/react";
import { UiverseTriangleLoader } from "@/components/ui/UiverseTriangleLoader";

type FullScreenLoadingOverlayProps = {
  show: boolean;
  message: string;
};

export function FullScreenLoadingOverlay({ show, message }: FullScreenLoadingOverlayProps) {
  if (!show) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-6 bg-[var(--seo-canvas)]/80 backdrop-blur-md"
      aria-busy="true"
      aria-live="polite"
    >
      {/* Padding below loader: glow/shadow is outside the box, so flex gap alone sits text in the glow. */}
      <div className="flex flex-col items-center pb-16 sm:pb-20">
        <UiverseTriangleLoader scale={1.85} aria-label={message} />
      </div>
      <Text className="seo-display text-lg font-medium text-[var(--seo-ink)] drop-shadow-sm">{message}</Text>
    </div>,
    document.body,
  );
}

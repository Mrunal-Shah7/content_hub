"use client";

import { Suspense } from "react";
import { Text } from "@heroui/react";
import { GenerationForm } from "@/components/content/GenerationForm";

export default function ContentGeneratePage() {
  return (
    <Suspense
      fallback={<Text className="p-8 text-[var(--seo-mute)]">Loading generator…</Text>}
    >
      <GenerationForm />
    </Suspense>
  );
}

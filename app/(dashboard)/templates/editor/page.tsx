"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { TemplateEditor, type TemplateEditorMode } from "@/components/templates/TemplateEditor";

export default function TemplateEditorPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const mode: TemplateEditorMode | null = useMemo(() => {
    const variant = sp.get("variant");
    const clientId = sp.get("client");
    const parent = sp.get("parent");
    const suggested = sp.get("suggested") ?? "";
    const id = sp.get("id");
    const newGlobal = sp.get("new");

    if (variant && clientId) {
      return { kind: "editClientVariant", clientId, clientTemplateId: variant };
    }
    if (parent && clientId) {
      return {
        kind: "createClientVariant",
        parentTemplateId: parent,
        clientId,
        suggestedName: suggested.trim() || "Client variant",
      };
    }
    if (id) {
      return { kind: "editGlobal", templateId: id };
    }
    if (newGlobal === "global") {
      return { kind: "createGlobal" };
    }
    return null;
  }, [sp]);

  useEffect(() => {
    if (!mode) router.replace("/templates");
  }, [mode, router]);

  if (!mode) {
    return (
      <div className="p-8 text-sm text-[var(--seo-mute)]">
        Invalid editor link. Redirecting…
      </div>
    );
  }

  return <TemplateEditor mode={mode} onCancel={() => router.push("/templates")} />;
}

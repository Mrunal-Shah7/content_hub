"use client";

import type { JSONContent } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { ContentType } from "@prisma/client";
import { EditorContent, useEditor } from "@tiptap/react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { toast } from "@heroui/react";
import TurndownService from "turndown";
import { htmlToTipTapJson } from "@/lib/htmlToTiptap";
import { tiptapExtensions } from "@/lib/tiptapExtensions";
import { EditorToolbar } from "@/components/content/EditorToolbar";

const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });

export type TipTapEditorHandle = {
  save: () => Promise<boolean>;
  /** Save current editor state with a version change note (e.g. AI edit summary). */
  saveWithChangeNote: (changeNote: string) => Promise<boolean>;
  /** Replace document from full HTML (e.g. after a targeted AI section edit). */
  setHtmlFromHtml: (html: string, opts?: { markSaved?: boolean }) => void;
  copyPlainText: () => void;
  copyMarkdown: () => void;
  getHtml: () => string;
  isDirty: () => boolean;
};

type Props = {
  content: JSONContent | null;
  contentHtmlFallback?: string | null;
  contentPieceId: string;
  clientId: string;
  contentType?: ContentType;
  editable?: boolean;
  onSave?: (json: JSONContent, html: string) => void;
  onChange?: (json: JSONContent, html: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onStatsChange?: (stats: { words: number; chars: number }) => void;
};

function htmlToPlainText(html: string): string {
  if (typeof document === "undefined") return html.replace(/<[^>]+>/g, " ");
  const el = document.createElement("div");
  el.innerHTML = html;
  return el.textContent ?? "";
}

function isTipTapDoc(value: JSONContent | null): value is JSONContent {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      (value as { type?: unknown }).type === "doc",
  );
}

function useInitialDoc(content: JSONContent | null, contentHtmlFallback?: string | null): JSONContent {
  return useMemo(() => {
    if (isTipTapDoc(content)) return content;
    if (contentHtmlFallback?.trim()) return htmlToTipTapJson(contentHtmlFallback);
    return { type: "doc", content: [] };
  }, [content, contentHtmlFallback]);
}

export const TipTapEditor = forwardRef<TipTapEditorHandle, Props>(function TipTapEditor(
  {
    content,
    contentHtmlFallback,
    contentPieceId,
    clientId,
    contentType,
    editable = true,
    onSave,
    onChange,
    onDirtyChange,
    onStatsChange,
  },
  ref,
) {
  const initialDoc = useInitialDoc(content, contentHtmlFallback);
  const lastSavedJsonRef = useRef<string>("");
  const editorRef = useRef<Editor | null>(null);
  const onDirtyChangeRef = useRef(onDirtyChange);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const onStatsChangeRef = useRef(onStatsChange);
  onDirtyChangeRef.current = onDirtyChange;
  onChangeRef.current = onChange;
  onSaveRef.current = onSave;
  onStatsChangeRef.current = onStatsChange;

  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [counts, setCounts] = useState({ words: 0, chars: 0 });

  const extensions = useMemo(() => tiptapExtensions, []);

  const performSave = useCallback(async (): Promise<boolean> => {
    const ed = editorRef.current;
    if (!ed || !editable) return true;
    const json = ed.getJSON();
    const html = ed.getHTML();
    const snap = JSON.stringify(json);
    if (snap === lastSavedJsonRef.current) {
      setSaveStatus("saved");
      return true;
    }
    setSaveStatus("saving");
    try {
      const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentJson: json, contentHtml: html }),
      });
      if (res.status === 409) {
        toast.danger("Save conflict — refresh the page or save again.");
        setSaveStatus("failed");
        return false;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Save failed");
      }
      lastSavedJsonRef.current = snap;
      setDirty(false);
      onDirtyChangeRef.current?.(false);
      setSaveStatus("saved");
      setLastSavedAt(Date.now());
      onSaveRef.current?.(json, html);
      return true;
    } catch (e) {
      setSaveStatus("failed");
      toast.danger(e instanceof Error ? e.message : "Save failed");
      return false;
    }
  }, [clientId, contentPieceId, editable]);

  const editor = useEditor(
    {
      extensions,
      content: initialDoc,
      editable,
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      editorProps: {
        attributes: {
          class:
            "prose prose-slate max-w-none min-h-[400px] px-4 py-3 focus:outline-none [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6",
        },
      },
      onCreate: ({ editor: ed }) => {
        editorRef.current = ed;
        lastSavedJsonRef.current = JSON.stringify(ed.getJSON());
        setDirty(false);
        onDirtyChangeRef.current?.(false);
        const w = ed.storage.characterCount.words();
        const c = ed.storage.characterCount.characters();
        setCounts({ words: w, chars: c });
        onStatsChangeRef.current?.({ words: w, chars: c });
        const large = w > 5000;
        if (large) {
          requestAnimationFrame(() => setInitLoading(false));
        } else {
          setInitLoading(false);
        }
      },
      onUpdate: ({ editor: ed }) => {
        editorRef.current = ed;
        const snap = JSON.stringify(ed.getJSON());
        const isD = snap !== lastSavedJsonRef.current;
        setDirty(isD);
        onDirtyChangeRef.current?.(isD);
        onChangeRef.current?.(ed.getJSON(), ed.getHTML());
        const next = {
          words: ed.storage.characterCount.words(),
          chars: ed.storage.characterCount.characters(),
        };
        setCounts(next);
        onStatsChangeRef.current?.(next);
      },
    },
    [extensions, initialDoc, editable],
  );

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(initialDoc);
    const cur = JSON.stringify(editor.getJSON());
    if (incoming !== cur) {
      editor.commands.setContent(initialDoc, { emitUpdate: false });
      lastSavedJsonRef.current = JSON.stringify(editor.getJSON());
      setDirty(false);
      onDirtyChangeRef.current?.(false);
    }
  }, [editor, initialDoc]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const runManualSave = useCallback(async (): Promise<boolean> => {
    setSavePending(true);
    try {
      return await performSave();
    } finally {
      setSavePending(false);
    }
  }, [performSave]);

  const saveWithChangeNote = useCallback(
    async (changeNote: string): Promise<boolean> => {
      const ed = editorRef.current;
      if (!ed || !editable) return false;
      setSavePending(true);
      setSaveStatus("saving");
      try {
        const json = ed.getJSON();
        const html = ed.getHTML();
        const res = await fetch(`/api/clients/${clientId}/content/${contentPieceId}`, {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentJson: json, contentHtml: html, changeNote }),
        });
        if (!res.ok) {
          toast.danger("Could not save edit.");
          setSaveStatus("failed");
          return false;
        }
        lastSavedJsonRef.current = JSON.stringify(json);
        setDirty(false);
        setSaveStatus("saved");
        setLastSavedAt(Date.now());
        onSaveRef.current?.(json, html);
        toast.success("Saved.");
        return true;
      } catch {
        toast.danger("Could not save edit.");
        setSaveStatus("failed");
        return false;
      } finally {
        setSavePending(false);
      }
    },
    [clientId, contentPieceId, editable],
  );

  const setHtmlFromHtml = useCallback((html: string, opts?: { markSaved?: boolean }) => {
    const ed = editorRef.current;
    if (!ed) return;
    ed.commands.setContent(htmlToTipTapJson(html));
    if (opts?.markSaved) {
      const snap = JSON.stringify(ed.getJSON());
      lastSavedJsonRef.current = snap;
      setDirty(false);
      onDirtyChangeRef.current?.(false);
      setSaveStatus("saved");
      setLastSavedAt(Date.now());
      return;
    }
    setDirty(true);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      save: runManualSave,
      saveWithChangeNote,
      setHtmlFromHtml,
      copyPlainText: () => {
        const ed = editorRef.current;
        if (!ed) return;
        const text = htmlToPlainText(ed.getHTML());
        void navigator.clipboard.writeText(text).then(() => toast.success("Copied as plain text"));
      },
      copyMarkdown: () => {
        const ed = editorRef.current;
        if (!ed) return;
        const md = turndown.turndown(ed.getHTML());
        void navigator.clipboard.writeText(md).then(() => toast.success("Copied as markdown"));
      },
      getHtml: () => editorRef.current?.getHTML() ?? "",
      isDirty: () => dirty,
    }),
    [dirty, runManualSave, saveWithChangeNote, setHtmlFromHtml],
  );

  const socialGuidance = useMemo(() => {
    if (!contentType) return null;
    if (contentType === "LINKEDIN") {
      const out = counts.words < 150 || counts.words > 300;
      return { text: "150-300 words recommended", bad: out, current: `${counts.words} words` };
    }
    if (contentType === "INSTAGRAM") {
      const out = counts.words < 80 || counts.words > 150;
      return { text: "80-150 words recommended", bad: out, current: `${counts.words} words` };
    }
    if (contentType === "FACEBOOK") {
      const out = counts.words < 100 || counts.words > 200;
      return { text: "100-200 words recommended", bad: out, current: `${counts.words} words` };
    }
    if (contentType === "TWITTER") {
      const out = counts.chars > 280;
      return { text: "Hard limit 280 characters", bad: out, current: `${counts.chars}/280` };
    }
    if (contentType === "REDDIT") {
      const out = counts.words < 200 || counts.words > 500;
      return { text: "200-500 words recommended", bad: out, current: `${counts.words} words` };
    }
    return null;
  }, [contentType, counts.chars, counts.words]);

  return (
    <div className="flex flex-col rounded-xl border border-[var(--seo-border)] bg-white shadow-sm">
      <EditorToolbar
        editor={editor}
        disabled={!editable || initLoading}
        onManualSave={editable ? () => void runManualSave() : undefined}
        savePending={savePending}
      />
      <div className="relative border-x border-[var(--seo-border)]">
        {initLoading ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 text-sm text-[var(--seo-mute)]">
            Loading editor…
          </div>
        ) : null}
        <EditorContent editor={editor} className="tiptap-editor-wrap" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border border-t-0 border-[var(--seo-border)] bg-slate-50/90 px-3 py-2 text-xs text-[var(--seo-mute)]">
        <span className="flex flex-wrap items-center gap-2">
          <span>
          Words: <strong className="text-[var(--seo-ink)]">{counts.words}</strong>
          {" · "}
          Characters: <strong className="text-[var(--seo-ink)]">{counts.chars}</strong>
          </span>
          {socialGuidance ? (
            <span className={socialGuidance.bad ? "text-amber-700" : "text-slate-500"}>
              {socialGuidance.current} · {socialGuidance.text}
            </span>
          ) : null}
        </span>
        <span className="text-right">
          {saveStatus === "saving" ? (
            <span>Saving…</span>
          ) : dirty ? (
            <span className="text-amber-800">Unsaved changes</span>
          ) : saveStatus === "failed" ? (
            <span className="text-red-700">Save failed</span>
          ) : (
            <span className="text-emerald-800">
              Saved
              {lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleString()}` : ""}
            </span>
          )}
        </span>
      </div>
    </div>
  );
});

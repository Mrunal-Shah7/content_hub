"use client";

import type { Editor } from "@tiptap/core";
import { Button } from "@heroui/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";

function btnClass(active?: boolean) {
  return `inline-flex h-9 min-w-9 items-center justify-center rounded-lg border text-sm transition ${
    active
      ? "border-[var(--seo-accent)] bg-[var(--seo-accent)]/15 text-[var(--seo-ink)]"
      : "border-[var(--seo-border)] bg-white text-[var(--seo-ink)] hover:bg-slate-50"
  }`;
}

type Props = {
  editor: Editor | null;
  disabled?: boolean;
  onManualSave?: () => void;
  savePending?: boolean;
};

export function EditorToolbar({ editor, disabled, onManualSave, savePending }: Props) {
  if (!editor) {
    return <div className="min-h-[88px] rounded-t-xl border border-b-0 border-[var(--seo-border)] bg-slate-50/80" />;
  }

  const run = (fn: () => boolean) => {
    if (disabled) return;
    fn();
  };

  const setHeading = (level: 0 | 1 | 2 | 3 | 4 | 5 | 6) => {
    if (disabled) return;
    if (level === 0) {
      editor.chain().focus().setParagraph().run();
    } else {
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  const setLink = () => {
    if (disabled) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const insertImage = () => {
    if (disabled) return;
    const url = window.prompt("Image URL");
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
  };

  const row1 = (
    <div className="flex flex-wrap items-center gap-1 border-b border-[var(--seo-border)]/60 px-2 py-2">
      <select
        className="h-9 rounded-lg border border-[var(--seo-border)] bg-white px-2 text-sm"
        disabled={disabled}
        value={
          editor.isActive("heading", { level: 1 })
            ? "1"
            : editor.isActive("heading", { level: 2 })
              ? "2"
              : editor.isActive("heading", { level: 3 })
                ? "3"
                : editor.isActive("heading", { level: 4 })
                  ? "4"
                  : editor.isActive("heading", { level: 5 })
                    ? "5"
                    : editor.isActive("heading", { level: 6 })
                      ? "6"
                      : "p"
        }
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") setHeading(0);
          else setHeading(Number(v) as 1 | 2 | 3 | 4 | 5 | 6);
        }}
        aria-label="Block type"
      >
        <option value="p">Paragraph</option>
        <option value="1">Heading 1</option>
        <option value="2">Heading 2</option>
        <option value="3">Heading 3</option>
        <option value="4">Heading 4</option>
        <option value="5">Heading 5</option>
        <option value="6">Heading 6</option>
      </select>
      <button type="button" className={btnClass(editor.isActive("bold"))} onClick={() => run(() => editor.chain().focus().toggleBold().run())} title="Bold">
        <Bold className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("italic"))} onClick={() => run(() => editor.chain().focus().toggleItalic().run())} title="Italic">
        <Italic className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("underline"))} onClick={() => run(() => editor.chain().focus().toggleUnderline().run())} title="Underline">
        <UnderlineIcon className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("strike"))} onClick={() => run(() => editor.chain().focus().toggleStrike().run())} title="Strikethrough">
        <Strikethrough className="size-4" />
      </button>
      <button
        type="button"
        className={btnClass(editor.isActive("highlight"))}
        onClick={() => run(() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run())}
        title="Highlight"
      >
        <Highlighter className="size-4" />
      </button>
      <label className={`${btnClass()} cursor-pointer px-2`} title="Text color">
        <Palette className="size-4" />
        <input
          type="color"
          className="absolute h-0 w-0 opacity-0"
          disabled={disabled}
          onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
        />
      </label>
      <button
        type="button"
        className={btnClass()}
        onClick={() => run(() => editor.chain().focus().unsetAllMarks().run())}
        title="Clear formatting"
      >
        <RemoveFormatting className="size-4" />
      </button>
    </div>
  );

  const row2 = (
    <div className="flex flex-wrap items-center gap-1 border-b border-[var(--seo-border)]/60 px-2 py-2">
      <button type="button" className={btnClass(editor.isActive("bulletList"))} onClick={() => run(() => editor.chain().focus().toggleBulletList().run())} title="Bullet list">
        <List className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("orderedList"))} onClick={() => run(() => editor.chain().focus().toggleOrderedList().run())} title="Ordered list">
        <ListOrdered className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("blockquote"))} onClick={() => run(() => editor.chain().focus().toggleBlockquote().run())} title="Blockquote">
        <Quote className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("codeBlock"))} onClick={() => run(() => editor.chain().focus().toggleCodeBlock().run())} title="Code block">
        <Code className="size-4" />
      </button>
      <button type="button" className={btnClass()} onClick={() => run(() => editor.chain().focus().setHorizontalRule().run())} title="Horizontal rule">
        <Minus className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive("link"))} onClick={setLink} title="Link">
        <Link2 className="size-4" />
      </button>
      <button type="button" className={btnClass()} onClick={insertImage} title="Image">
        <ImageIcon className="size-4" />
      </button>
      <button
        type="button"
        className={btnClass()}
        onClick={() =>
          run(() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())
        }
        title="Insert 3×3 table"
      >
        <Table className="size-4" />
      </button>
      {editor.isActive("table") ? (
        <>
          <span className="mx-2 h-6 w-px bg-[var(--seo-border)]" aria-hidden />
          <button
            type="button"
            className={btnClass()}
            onClick={() => run(() => editor.chain().focus().addRowAfter().run())}
            title="Add row"
          >
            +Row
          </button>
          <button
            type="button"
            className={btnClass()}
            onClick={() => run(() => editor.chain().focus().deleteRow().run())}
            title="Delete row"
          >
            −Row
          </button>
          <button
            type="button"
            className={btnClass()}
            onClick={() => run(() => editor.chain().focus().addColumnAfter().run())}
            title="Add column"
          >
            +Col
          </button>
          <button
            type="button"
            className={btnClass()}
            onClick={() => run(() => editor.chain().focus().deleteColumn().run())}
            title="Delete column"
          >
            −Col
          </button>
          <button
            type="button"
            className={btnClass()}
            onClick={() => run(() => editor.chain().focus().deleteTable().run())}
            title="Delete table"
          >
            ✕Table
          </button>
        </>
      ) : null}
    </div>
  );

  const row3 = (
    <div className="flex flex-wrap items-center gap-1 px-2 py-2">
      <button type="button" className={btnClass(editor.isActive({ textAlign: "left" }))} onClick={() => run(() => editor.chain().focus().setTextAlign("left").run())} title="Align left">
        <AlignLeft className="size-4" />
      </button>
      <button
        type="button"
        className={btnClass(editor.isActive({ textAlign: "center" }))}
        onClick={() => run(() => editor.chain().focus().setTextAlign("center").run())}
        title="Align center"
      >
        <AlignCenter className="size-4" />
      </button>
      <button type="button" className={btnClass(editor.isActive({ textAlign: "right" }))} onClick={() => run(() => editor.chain().focus().setTextAlign("right").run())} title="Align right">
        <AlignRight className="size-4" />
      </button>
      <span className="mx-2 h-6 w-px bg-[var(--seo-border)]" aria-hidden />
      <button type="button" className={btnClass()} onClick={() => run(() => editor.chain().focus().undo().run())} disabled={!editor.can().undo()} title="Undo">
        <Undo2 className="size-4" />
      </button>
      <button type="button" className={btnClass()} onClick={() => run(() => editor.chain().focus().redo().run())} disabled={!editor.can().redo()} title="Redo">
        <Redo2 className="size-4" />
      </button>
      {onManualSave ? (
        <>
          <span className="mx-2 h-6 w-px bg-[var(--seo-border)]" aria-hidden />
          <Button size="sm" className="font-semibold" onPress={onManualSave} isPending={savePending} isDisabled={disabled}>
            Save now
          </Button>
        </>
      ) : null}
    </div>
  );

  return (
    <div className="rounded-t-xl border border-b-0 border-[var(--seo-border)] bg-slate-50/80">
      {row1}
      {row2}
      {row3}
    </div>
  );
}

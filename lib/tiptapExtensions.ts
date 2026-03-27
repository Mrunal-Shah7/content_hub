import { CharacterCount } from "@tiptap/extension-character-count";
import { Color } from "@tiptap/extension-color";
import { Highlight } from "@tiptap/extension-highlight";
import { Image } from "@tiptap/extension-image";
import { Link } from "@tiptap/extension-link";
import { Placeholder } from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableRow } from "@tiptap/extension-table-row";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Underline } from "@tiptap/extension-underline";
import type { Extensions } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";

export type TiptapExtensionOptions = {
  placeholder?: string;
};

/**
 * Shared TipTap extensions for server HTML↔JSON conversion and the client editor.
 */
export function getTiptapExtensions(opts: TiptapExtensionOptions = {}): Extensions {
  const placeholder = opts.placeholder ?? "Start writing...";

  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: false,
    }),
    Underline,
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
    }),
    Image.configure({ allowBase64: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    ...(typeof window !== "undefined" ? [Placeholder.configure({ placeholder })] : []),
    CharacterCount,
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
  ];
}

/** Client editor extensions (includes Placeholder). */
export const tiptapExtensions: Extensions = getTiptapExtensions();

/** Server-safe subset for `generateJSON()` (no Placeholder/window-dependent extensions). */
export const serverTiptapExtensions: Extensions = getTiptapExtensions({ placeholder: "" }).filter(
  (ext) => (ext as { name?: string } | null)?.name !== "placeholder",
);

import type { JSONContent } from "@tiptap/core";
import { generateHTML, generateJSON } from "@tiptap/html";
import { serverTiptapExtensions } from "@/lib/tiptapExtensions";

export function htmlToTipTapJson(html: string): JSONContent {
  const safe = html?.trim().length ? html : "<p></p>";
  return generateJSON(safe, serverTiptapExtensions) as JSONContent;
}

export function tipTapJsonToHtml(json: JSONContent | null | undefined): string {
  if (!json || typeof json !== "object") {
    return "<p></p>";
  }
  return generateHTML(json, serverTiptapExtensions);
}

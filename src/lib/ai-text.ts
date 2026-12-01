import { sanitizeHtml } from "@/lib/server-sanitize";

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&");
}

export function safePlainText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return sanitizeHtml(value).replace(/\s+/g, " ").trim().slice(0, maxLength);
}

/** Sanitizes model output without flattening the Markdown structure used by the UI. */
export function safeAiResponseText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return decodeHtmlEntities(sanitizeHtml(value))
    .replace(/\r\n?/g, "\n")
    .replace(/\\([\\`*_{}\[\]<>()#+.!-])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

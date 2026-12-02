export const MAX_TUTOR_AUDIO_BYTES = 2 * 1024 * 1024;
export const MAX_TUTOR_QUESTION_LENGTH = 500;

const SUPPORTED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
]);

export function validateTutorAudio(file: File): string | null {
  if (file.size === 0) return "Rekaman kosong. Coba bicara lagi.";
  if (file.size > MAX_TUTOR_AUDIO_BYTES) return "Rekaman terlalu besar. Coba rekam pertanyaan yang lebih singkat.";
  if (!SUPPORTED_AUDIO_TYPES.has(file.type.split(";")[0].toLowerCase())) {
    return "Format audio tidak didukung. Coba gunakan browser lain.";
  }
  return null;
}

export function normalizeTutorTranscript(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 0 && text.length <= MAX_TUTOR_QUESTION_LENGTH ? text : null;
}

export function normalizeTutorReply(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\\([*_`#.!|()[\]-])/g, "$1")
    .replace(/^\s*```[^\n]*$/gm, "")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi, "$1")
    .replace(/__([^\n]+?)__/g, "**$1**")
    .replace(/(^|\s)_([^_\n]+)_(?=\s|[.,!?]|$)/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1");
}

export function tutorSpeechText(value: string): string {
  return normalizeTutorReply(value)
    .replace(/^\s*\|?[ :|-]*---[ :|-]*\|?\s*$/gm, " ")
    .replace(/^\s*(?:#{1,6}|>|[-*•])\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, (_, bold, italic) => bold ?? italic)
    .replace(/^\s*\||\|\s*$/gm, "")
    .replace(/\s*\|\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitTutorSpeech(value: string, maxLength = 220): string[] {
  const words = tutorSpeechText(value).split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";
  for (const word of words) {
    if (current && current.length + word.length + 1 > maxLength) {
      chunks.push(current);
      current = "";
    }
    current = current ? `${current} ${word}` : word;
  }
  if (current) chunks.push(current);
  return chunks;
}

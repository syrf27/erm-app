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

export function tutorSpeechText(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`#>|]/g, "")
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

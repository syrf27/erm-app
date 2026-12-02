import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_TUTOR_AUDIO_BYTES, normalizeTutorTranscript, splitTutorSpeech, tutorSpeechText, validateTutorAudio } from "./tutor-voice";

test("accepts browser audio formats and rejects empty, oversized, or unrelated uploads", () => {
  assert.equal(validateTutorAudio(new File(["audio"], "question.webm", { type: "audio/webm;codecs=opus" })), null);
  assert.equal(validateTutorAudio(new File(["audio"], "question.mp4", { type: "audio/mp4" })), null);
  assert.match(validateTutorAudio(new File([], "empty.webm", { type: "audio/webm" })) ?? "", /kosong/);
  assert.match(validateTutorAudio(new File([new Uint8Array(MAX_TUTOR_AUDIO_BYTES + 1)], "large.webm", { type: "audio/webm" })) ?? "", /terlalu besar/);
  assert.match(validateTutorAudio(new File(["x"], "test.txt", { type: "text/plain" })) ?? "", /tidak didukung/);
});

test("transcript stays within the existing tutor question limit", () => {
  assert.equal(normalizeTutorTranscript("  Apa itu  MR? \n"), "Apa itu MR?");
  assert.equal(normalizeTutorTranscript(" "), null);
  assert.equal(normalizeTutorTranscript("a".repeat(501)), null);
});

test("spoken reply omits formatting and raw links", () => {
  assert.equal(tutorSpeechText("**Risiko** adalah [ketidakpastian](https://example.test)."), "Risiko adalah ketidakpastian.");
  const chunks = splitTutorSpeech("Risiko adalah ketidakpastian yang memengaruhi sasaran. ".repeat(12));
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 220));
});

test("spoken table skips Markdown separators and preserves score comparisons", () => {
  const reply = "### Telaah\n| Sasaran | Skor |\n|:---|---:|\n| \\*\\*Mutu\\*\\* &amp; waktu | &gt; 11 |";
  assert.equal(tutorSpeechText(reply), "Telaah Sasaran, Skor Mutu & waktu, > 11");
});

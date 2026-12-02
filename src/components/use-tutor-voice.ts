"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_TUTOR_AUDIO_BYTES, splitTutorSpeech } from "@/lib/tutor-voice";

type VoiceState = "idle" | "requesting" | "recording" | "transcribing";

const AUDIO_FORMATS = [
  { mime: "audio/webm;codecs=opus", extension: "webm" },
  { mime: "audio/mp4", extension: "mp4" },
  { mime: "audio/ogg;codecs=opus", extension: "ogg" },
];

export function useTutorVoice(opened: boolean, pathname: string, onTranscript: (text: string) => void) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [hasIndonesianVoice, setHasIndonesianVoice] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const transcriptionRef = useRef<AbortController | null>(null);
  const captureTokenRef = useRef(0);
  const speechTokenRef = useRef(0);
  const openedRef = useRef(opened);

  useEffect(() => { openedRef.current = opened; }, [opened]);

  const stopSpeech = useCallback(() => {
    speechTokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  const cancelRecording = useCallback(() => {
    captureTokenRef.current += 1;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    transcriptionRef.current?.abort();
    transcriptionRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setState("idle");
  }, []);

  useEffect(() => {
    if (!opened) return;
    return () => {
      cancelRecording();
      stopSpeech();
    };
  }, [opened, cancelRecording, stopSpeech]);

  useEffect(() => {
    return () => {
      cancelRecording();
      stopSpeech();
    };
  }, [pathname, cancelRecording, stopSpeech]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const speech = window.speechSynthesis;
    const update = () => setHasIndonesianVoice(speech.getVoices().some((voice) => /^id(?:-|$)/i.test(voice.lang)));
    update();
    speech.addEventListener("voiceschanged", update);
    return () => speech.removeEventListener("voiceschanged", update);
  }, []);

  const speak = useCallback((messageId: string, answer: string) => {
    if (!openedRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    stopSpeech();
    const voice = window.speechSynthesis.getVoices().find((item) => /^id(?:-|$)/i.test(item.lang));
    setHasIndonesianVoice(Boolean(voice));
    if (!voice) {
      setError("Suara bahasa Indonesia tidak tersedia di perangkat ini. Jawaban tetap dapat dibaca di chat.");
      return;
    }
    const chunks = splitTutorSpeech(answer);
    if (!chunks.length) return;
    const token = speechTokenRef.current;
    const playChunk = (index: number) => {
      if (speechTokenRef.current !== token || !openedRef.current) return;
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = "id-ID";
      utterance.voice = voice;
      utterance.rate = 1;
      utterance.onend = () => {
        if (speechTokenRef.current !== token) return;
        if (index + 1 < chunks.length) playChunk(index + 1);
        else setSpeakingId((current) => current === messageId ? null : current);
      };
      utterance.onerror = (event) => {
        if (speechTokenRef.current !== token) return;
        setSpeakingId((current) => current === messageId ? null : current);
        if (event.error !== "interrupted" && event.error !== "canceled") {
          setError("Suara tidak dapat diputar. Jawaban tetap tersedia sebagai teks.");
        }
      };
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingId(null);
        setError("Suara tidak dapat diputar. Jawaban tetap tersedia sebagai teks.");
      }
    };
    setError(null);
    setSpeakingId(messageId);
    playChunk(0);
  }, [stopSpeech]);

  const startRecording = useCallback(async () => {
    if (state !== "idle") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Browser ini tidak mendukung perekaman suara. Ketik pertanyaan untuk melanjutkan.");
      return;
    }
    stopSpeech();
    setError(null);
    setState("requesting");
    const token = ++captureTokenRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (captureTokenRef.current !== token || !openedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const format = AUDIO_FORMATS.find(({ mime }) => MediaRecorder.isTypeSupported(mime));
      if (!format) throw new Error("Format rekaman browser tidak didukung. Ketik pertanyaan untuk melanjutkan.");
      const recorder = new MediaRecorder(stream, { mimeType: format.mime, audioBitsPerSecond: 64_000 });
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onerror = () => {
        setError("Perekaman terhenti. Coba lagi atau ketik pertanyaan.");
        cancelRecording();
      };
      recorder.onstop = async () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = null;
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        if (recorderRef.current === recorder) recorderRef.current = null;
        if (captureTokenRef.current !== token || !openedRef.current) return;
        const audio = new File(chunks, `riska-question.${format.extension}`, { type: recorder.mimeType });
        if (!audio.size || audio.size > MAX_TUTOR_AUDIO_BYTES) {
          setError(audio.size ? "Rekaman terlalu besar. Coba pertanyaan yang lebih singkat." : "Rekaman kosong. Coba bicara lagi.");
          setState("idle");
          return;
        }
        setState("transcribing");
        const controller = new AbortController();
        transcriptionRef.current = controller;
        try {
          const form = new FormData();
          form.set("audio", audio);
          const response = await fetch("/api/help-chat/transcribe", { method: "POST", body: form, signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload?.error || "Transkripsi gagal. Coba lagi.");
          if (captureTokenRef.current === token && openedRef.current) {
            onTranscript(payload.transcript);
            setError(null);
          }
        } catch (cause) {
          if (!controller.signal.aborted && captureTokenRef.current === token) {
            setError(cause instanceof Error ? cause.message : "Transkripsi gagal. Ketik pertanyaan untuk melanjutkan.");
          }
        } finally {
          if (transcriptionRef.current === controller) transcriptionRef.current = null;
          if (captureTokenRef.current === token) setState("idle");
        }
      };
      recorder.start();
      setState("recording");
      timerRef.current = window.setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 60_000);
    } catch (cause) {
      if (captureTokenRef.current !== token) return;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setState("idle");
      setError(cause instanceof Error && cause.name === "NotAllowedError"
        ? "Izin mikrofon ditolak. Aktifkan izin browser atau ketik pertanyaan."
        : cause instanceof Error ? cause.message : "Mikrofon tidak tersedia. Ketik pertanyaan untuk melanjutkan.");
    }
  }, [state, stopSpeech, cancelRecording, onTranscript]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else if (state === "requesting") cancelRecording();
  }, [state, cancelRecording]);

  return { state, error, speakingId, hasIndonesianVoice, startRecording, stopRecording, stopSpeech, speak };
}

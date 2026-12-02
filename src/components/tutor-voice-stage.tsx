"use client";

import { useEffect, useRef } from "react";
import { ActionIcon, Button, Text, Tooltip } from "@mantine/core";
import { IconArrowLeft, IconMicrophone, IconPlayerStop, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import styles from "./tutor-voice-stage.module.css";
import { tutorSpeechText } from "@/lib/tutor-voice";

type Phase = "requesting" | "recording" | "transcribing" | "thinking" | "speaking" | "ready";

interface Props {
  phase: Phase;
  stream: MediaStream | null;
  question: string | null;
  answer: string | null;
  error: string | null;
  canSpeak: boolean;
  onStart: () => void;
  onStop: () => void;
  onSilence: () => void;
  onReplay: () => void;
  onBack: () => void;
}

const BAR_COUNT = 29;
const LABELS: Record<Phase, { title: string; detail: string }> = {
  requesting: { title: "Menyiapkan mikrofon", detail: "Izinkan akses mikrofon di browser untuk mulai berbicara." },
  recording: { title: "Riska mendengarkan", detail: "Ceritakan pertanyaanmu, lalu tekan Selesai bicara." },
  transcribing: { title: "Memahami pertanyaan", detail: "Suara sedang diubah menjadi teks." },
  thinking: { title: "Riska mencari jawaban", detail: "Sedang membaca rujukan yang sesuai." },
  speaking: { title: "Riska menjawab", detail: "Jawaban juga tersedia dalam bentuk teks di bawah." },
  ready: { title: "Siap berbicara", detail: "Tekan mikrofon untuk bertanya lagi." },
};

function LiveWaveform({ stream, phase }: { stream: MediaStream | null; phase: Phase }) {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (phase !== "recording" || !stream || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    let context: AudioContext | undefined;
    let source: MediaStreamAudioSourceNode;
    let analyser: AnalyserNode;
    try {
      context = new AudioContextClass();
      source = context.createMediaStreamSource(stream);
      analyser = context.createAnalyser();
    } catch {
      if (context) void context.close().catch(() => {});
      return;
    }
    if (!context) return;
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    let active = true;
    const draw = () => {
      if (!active) return;
      analyser.getByteFrequencyData(samples);
      const bars = barRefs.current;
      for (let i = 0; i < bars.length; i++) {
        const index = Math.min(samples.length - 1, Math.floor((i / bars.length) * 60) + 2);
        const mirror = 1 - Math.abs(i - (bars.length - 1) / 2) / (bars.length / 2);
        const height = Math.max(7, Math.min(88, 7 + samples[index] * 0.44 * (0.55 + mirror * 0.45)));
        if (bars[i]) bars[i]!.style.height = `${height}px`;
      }
      frame = window.requestAnimationFrame(draw);
    };
    void context.resume().catch(() => {});
    frame = window.requestAnimationFrame(draw);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      source.disconnect();
      analyser.disconnect();
      void context.close();
    };
  }, [phase, stream]);

  return (
    <div className={`${styles.waveform} ${phase === "speaking" ? styles.speaking : ""} ${phase === "thinking" || phase === "transcribing" ? styles.processing : ""}`} aria-hidden="true">
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <span
          key={index}
          ref={(element) => { barRefs.current[index] = element; }}
          className={styles.bar}
          style={{ animationDelay: `${(index % 7) * -0.13}s` }}
        />
      ))}
    </div>
  );
}

export function TutorVoiceStage({ phase, stream, question, answer, error, canSpeak, onStart, onStop, onSilence, onReplay, onBack }: Props) {
  const active = phase === "recording";
  const busy = phase === "transcribing" || phase === "thinking";
  return (
    <section className={styles.stage} aria-label="Percakapan suara dengan Riska">
      <div className={styles.topbar}>
        <Tooltip label="Kembali ke chat teks">
          <ActionIcon variant="subtle" color="gray" onClick={onBack} aria-label="Kembali ke chat teks">
            <IconArrowLeft size={19} />
          </ActionIcon>
        </Tooltip>
        <Text size="sm" fw={600}>Percakapan suara</Text>
        <span className={`${styles.statusDot} ${active ? styles.statusActive : ""}`} aria-hidden="true" />
      </div>

      <div className={styles.main}>
        <div className={`${styles.voiceMark} ${active ? styles.listening : ""} ${phase === "speaking" ? styles.talking : ""}`} aria-hidden="true">
          <LiveWaveform stream={stream} phase={phase} />
        </div>
        <div className={styles.stateText} aria-live="polite" aria-atomic="true">
          <Text fw={700} size="lg">{LABELS[phase].title}</Text>
          <Text size="sm" c="dimmed">{LABELS[phase].detail}</Text>
        </div>
        {error && <Text size="sm" c="red" role="alert" ta="center" className={styles.error}>{error}</Text>}
        {question && <div className={styles.transcript}><Text size="xs" fw={700} c="dimmed">PERTANYAANMU</Text><Text size="sm">{question}</Text></div>}
        {answer && <div className={styles.answer}><Text size="xs" fw={700} c="dimmed">JAWABAN RISKA</Text><Text size="sm" lineClamp={5}>{tutorSpeechText(answer)}</Text><Text size="xs" c="dimmed" mt={4}>Jawaban lengkap dan sumbernya ada di chat teks.</Text></div>}
      </div>

      <div className={styles.controls}>
        {active ? (
          <Button leftSection={<IconPlayerStop size={18} />} color="blue" radius="xl" size="md" onClick={onStop}>
            Selesai bicara
          </Button>
        ) : phase === "speaking" ? (
          <Button leftSection={<IconVolumeOff size={18} />} variant="light" radius="xl" size="md" onClick={onSilence}>
            Hentikan suara
          </Button>
        ) : (
          <Button leftSection={<IconMicrophone size={18} />} color="blue" radius="xl" size="md" onClick={onStart} disabled={busy || phase === "requesting"}>
            {question ? "Tanya lagi" : "Mulai bicara"}
          </Button>
        )}
        {answer && phase === "ready" && canSpeak && (
          <Button leftSection={<IconVolume size={17} />} variant="subtle" radius="xl" size="sm" onClick={onReplay}>
            Dengarkan lagi
          </Button>
        )}
        <Text size="xs" c="dimmed" ta="center">
          {active ? "Maksimal 60 detik · tekan Selesai bicara untuk langsung mengirim" : phase === "speaking" ? "Riska sedang membacakan jawaban" : answer && !canSpeak ? "Browser ini tidak mendukung pembacaan suara" : "Suara diproses untuk transkripsi; rekaman tidak disimpan aplikasi"}
        </Text>
      </div>
    </section>
  );
}

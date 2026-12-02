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

const LABELS: Record<Phase, { title: string; detail: string }> = {
  requesting: { title: "Menyiapkan mikrofon", detail: "Izinkan akses mikrofon di browser untuk mulai berbicara." },
  recording: { title: "Riska mendengarkan", detail: "Ceritakan pertanyaanmu, lalu tekan Selesai bicara." },
  transcribing: { title: "Memahami pertanyaan", detail: "Suara sedang diubah menjadi teks." },
  thinking: { title: "Riska mencari jawaban", detail: "Sedang membaca rujukan yang sesuai." },
  speaking: { title: "Riska menjawab", detail: "Jawaban juga tersedia dalam bentuk teks di bawah." },
  ready: { title: "Siap berbicara", detail: "Tekan mikrofon untuk bertanya lagi." },
};

function VoiceSphere({ stream, phase }: { stream: MediaStream | null; phase: Phase }) {
  const sceneRef = useRef<HTMLDivElement>(null);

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
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const scene = sceneRef.current;
    let frame = 0;
    let active = true;
    const draw = () => {
      if (!active) return;
      analyser.getByteTimeDomainData(samples);
      let power = 0;
      for (let i = 0; i < samples.length; i++) {
        const sample = (samples[i] - 128) / 128;
        power += sample * sample;
      }
      const level = Math.min(1, Math.sqrt(power / samples.length) * 7);
      scene?.style.setProperty("--voice-scale", String(1 + level * 0.11));
      scene?.style.setProperty("--voice-halo", String(0.2 + level * 0.48));
      scene?.style.setProperty("--voice-ring", String(1 + level * 0.08));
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
      scene?.style.removeProperty("--voice-scale");
      scene?.style.removeProperty("--voice-halo");
      scene?.style.removeProperty("--voice-ring");
    };
  }, [phase, stream]);

  return (
    <div ref={sceneRef} className={`${styles.sphereScene} ${styles[phase]}`} aria-hidden="true">
      <div className={styles.halo} />
      <div className={styles.orbitOuter} />
      <div className={styles.orbitInner} />
      <div className={styles.sphere}>
        <div className={styles.sphereSurface} />
        <div className={styles.sphereBand} />
        <div className={styles.sphereHighlight} />
      </div>
      <div className={styles.orbitPoint} />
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
        <VoiceSphere stream={stream} phase={phase} />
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

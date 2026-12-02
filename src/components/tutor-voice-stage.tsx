"use client";

import { useEffect, useRef } from "react";
import { ActionIcon, Button, Text, Tooltip } from "@mantine/core";
import { IconArrowLeft, IconMicrophone, IconPlayerStop, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import styles from "./tutor-voice-stage.module.css";
import { tutorSpeechText } from "@/lib/tutor-voice";
import { buildVoiceWavePath } from "@/lib/voice-wave";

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
  const ringRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let context: AudioContext | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let analyser: AnalyserNode | undefined;

    if (phase === "recording" && stream && !reducedMotion && window.AudioContext) {
      try {
        context = new AudioContext();
        source = context.createMediaStreamSource(stream);
        analyser = context.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.82;
        source.connect(analyser);
        void context.resume().catch(() => {});
      } catch {
        source?.disconnect();
        if (context) void context.close().catch(() => {});
        context = undefined;
        analyser = undefined;
      }
    }

    const samples = analyser ? new Uint8Array(analyser.fftSize) : null;
    const scene = sceneRef.current;
    let frame = 0;
    let active = true;
    const draw = (timeMs: number) => {
      if (!active) return;
      const time = timeMs / 1000;
      let level = 0;

      if (reducedMotion) {
        level = 0;
      } else if (analyser && samples) {
        analyser.getByteTimeDomainData(samples);
        let power = 0;
        for (let i = 0; i < samples.length; i++) {
          const sample = (samples[i] - 128) / 128;
          power += sample * sample;
        }
        level = Math.min(1, Math.sqrt(power / samples.length) * 7);
      } else if (phase === "speaking") {
        level = 0.35 + Math.abs(Math.sin(time * 4.1) * Math.sin(time * 1.7)) * 0.45;
      } else if (phase === "thinking" || phase === "transcribing") {
        level = 0.18;
      }

      ringRefs.current.forEach((ring, index) => {
        ring?.setAttribute("d", buildVoiceWavePath(116 + index * 9, time, level, index));
      });
      scene?.style.setProperty("--voice-scale", String(1 + level * 0.11));
      scene?.style.setProperty("--voice-halo", String(0.2 + level * 0.48));
      if (!reducedMotion && phase !== "ready") frame = window.requestAnimationFrame(draw);
    };

    draw(reducedMotion ? 0 : window.performance.now());
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      source?.disconnect();
      analyser?.disconnect();
      if (context) void context.close().catch(() => {});
      scene?.style.removeProperty("--voice-scale");
      scene?.style.removeProperty("--voice-halo");
    };
  }, [phase, stream]);

  return (
    <div ref={sceneRef} className={`${styles.sphereScene} ${styles[phase]}`} aria-hidden="true">
      <div className={styles.halo} />
      <svg className={styles.waveRings} viewBox="0 0 300 300" focusable="false">
        {[0, 1, 2].map((ring) => (
          <path
            key={ring}
            ref={(element) => { ringRefs.current[ring] = element; }}
            d={buildVoiceWavePath(116 + ring * 9, 0, 0, ring)}
          />
        ))}
      </svg>
      <div className={styles.sphere}>
        <div className={styles.sphereSurface} />
        <div className={styles.sphereFlow} />
        <div className={styles.sphereHighlight} />
      </div>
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

"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Progress,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from "@tabler/icons-react";
import { BPS_RISK_MATRIX, bpsRiskColor } from "@/lib/akademi-risiko/bps-risk-matrix";
import {
  calculateTrainerOutcome,
  canAdvanceTrainerQuest,
  initialTrainerQuest,
  trainerControlCost,
  trainerControlOrder,
  trainerControls,
  trainerQuestReducer,
} from "@/lib/akademi-risiko/trainer-quest";
import styles from "./risk-quest.module.css";

const RiskQuestScene = dynamic(() => import("./risk-quest-scene"), {
  ssr: false,
  loading: () => <div className={styles.sceneFallback}>Menyiapkan ruang simulasi...</div>,
});

const steps = [
  {
    title: "Tetapkan sasaran",
    type: "Misi",
    description: "Program pelatihan harus berlangsung sesuai jadwal agar peserta memperoleh kompetensi yang ditargetkan.",
    insight: "Risiko dinilai terhadap sasaran yang ingin dicapai.",
  },
  {
    title: "Periksa kondisi hari H",
    type: "Eksplorasi",
    description: "Klik podium atau gunakan tombol pemeriksaan untuk membuka informasi terbaru sebelum sesi dimulai.",
    insight: "Informasi baru dapat mengubah profil risiko dan keputusan yang diperlukan.",
  },
  {
    title: "Kenali peristiwa dan dampak",
    type: "Analisis",
    description: "Pengajar utama berhalangan hadir dan pengganti belum siap. Sesi berpotensi tertunda dan target pembelajaran terdampak.",
    insight: "Pengajar berhalangan adalah penyebab. Sesi tidak berjalan adalah peristiwa. Keterlambatan dan gangguan kompetensi peserta adalah dampak.",
  },
  {
    title: "Nilai risiko",
    type: "Keputusan",
    description: "Pilih level kemungkinan dan dampak berdasarkan konteks latihan. Besaran dibaca dari matriks BPS, bukan hasil perkalian.",
    insight: "Penilaian harus memiliki alasan dan evidence yang dapat ditelusuri.",
  },
  {
    title: "Susun strategi penanganan",
    type: "Strategi",
    description: "Gunakan anggaran simulasi maksimal 60 unit. Setiap tindakan memengaruhi kemungkinan atau dampak secara berbeda.",
    insight: "Angka biaya dan efektivitas adalah asumsi pembelajaran, bukan ketetapan resmi Pusdiklat.",
  },
  {
    title: "Jalankan simulasi",
    type: "Eksperimen",
    description: "Aktifkan strategi yang dipilih dan lihat perubahan pada ruang pelatihan, keterlambatan, serta peserta terdampak.",
    insight: "RTP dinilai dari hasil dan evidence, bukan hanya status selesai.",
  },
  {
    title: "Bandingkan hasil",
    type: "Hasil",
    description: "Bandingkan risiko sebelum dan sesudah strategi dijalankan. Ulangi permainan untuk mencoba keputusan lain.",
    insight: "Risiko residual adalah risiko yang tersisa setelah pengendalian dan RTP diterapkan.",
  },
] as const;

function RiskMatrix({ likelihood, impact, residualLikelihood, residualImpact, comparing }: {
  likelihood: number;
  impact: number;
  residualLikelihood?: number;
  residualImpact?: number;
  comparing?: boolean;
}) {
  return (
    <div className={styles.matrix} aria-label="Matriks risiko BPS 5 kali 5">
      {Array.from({ length: 25 }, (_, index) => {
        const row = 5 - Math.floor(index / 5);
        const column = (index % 5) + 1;
        const score = BPS_RISK_MATRIX[row - 1][column - 1];
        const inherent = likelihood === row && impact === column;
        const residual = comparing && residualLikelihood === row && residualImpact === column;
        return (
          <div
            key={`${row}-${column}`}
            className={styles.matrixCell}
            data-level={bpsRiskColor(score)}
            data-inherent={inherent || undefined}
            data-residual={residual || undefined}
            title={`Kemungkinan ${row}, dampak ${column}, besaran ${score}`}
          >
            {score}
          </div>
        );
      })}
    </div>
  );
}

export function RiskQuestPlayer() {
  const [state, dispatch] = useReducer(trainerQuestReducer, undefined, initialTrainerQuest);
  const [fullscreen, setFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)") ?? false;
  const outcome = useMemo(() => calculateTrainerOutcome(state), [state]);
  const current = steps[state.step];
  const progress = Math.round(((state.step + (state.simulationRun && state.step === 6 ? 1 : 0)) / steps.length) * 100);
  const canNext = canAdvanceTrainerQuest(state);
  const usedBudget = trainerControlCost(state);

  const next = useCallback(() => {
    if (canAdvanceTrainerQuest(state) && state.step < steps.length - 1) {
      dispatch({ type: "STEP", step: state.step + 1 });
    }
  }, [state]);
  const previous = useCallback(() => dispatch({ type: "STEP", step: state.step - 1 }), [state.step]);

  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await rootRef.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("akademi-risiko:risk-quest-pengajar");
      if (saved) dispatch({ type: "RESTORE", value: JSON.parse(saved) });
    } catch {
      // Progres lokal bersifat opsional dan tidak boleh menghalangi permainan.
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("akademi-risiko:risk-quest-pengajar", JSON.stringify(state));
    } catch {
      // Penyimpanan lokal dapat dinonaktifkan oleh browser.
    }
  }, [state]);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, []);

  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName)) return;
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") previous();
      if (event.code === "Space") {
        event.preventDefault();
        dispatch({ type: "PLAY", value: !state.playing });
      }
      if (event.key.toLowerCase() === "r") dispatch({ type: "RESET" });
      if (event.key.toLowerCase() === "f") void toggleFullscreen();
    };
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [next, previous, state.playing, toggleFullscreen]);

  const interaction = () => {
    if (state.step === 0) {
      return (
        <Button onClick={() => dispatch({ type: "SELECT_GOAL" })} disabled={state.goalSelected}>
          {state.goalSelected ? "Sasaran dipilih" : "Jaga pelatihan tetap sesuai jadwal"}
        </Button>
      );
    }
    if (state.step === 1) {
      return (
        <Button color="orange" onClick={() => dispatch({ type: "TRIGGER_INCIDENT" })} disabled={state.incidentTriggered}>
          {state.incidentTriggered ? "Informasi ditemukan" : "Periksa kesiapan pengajar"}
        </Button>
      );
    }
    if (state.step === 2) {
      return (
        <div className={styles.riskChain}>
          <span>Pengajar berhalangan</span><b>→</b><span>Sesi tidak berjalan</span><b>→</b><span>Target terganggu</span>
        </div>
      );
    }
    if (state.step === 3) {
      return (
        <Stack gap="sm">
          <Group grow>
            <Select
              label="Level kemungkinan"
              placeholder="Pilih 1-5"
              data={[1, 2, 3, 4, 5].map(String)}
              value={state.likelihood ? String(state.likelihood) : null}
              onChange={(value) => value && dispatch({ type: "RATE", field: "likelihood", value: Number(value) })}
            />
            <Select
              label="Level dampak"
              placeholder="Pilih 1-5"
              data={[1, 2, 3, 4, 5].map(String)}
              value={state.impact ? String(state.impact) : null}
              onChange={(value) => value && dispatch({ type: "RATE", field: "impact", value: Number(value) })}
            />
          </Group>
          <RiskMatrix likelihood={state.likelihood} impact={state.impact} />
          {state.likelihood > 0 && state.impact > 0 && (
            <Text size="sm" fw={700}>Besaran risiko: {outcome.inherentScore}, {outcome.inherentLevel}</Text>
          )}
        </Stack>
      );
    }
    if (state.step === 4) {
      return (
        <Stack gap="sm">
          <Group justify="space-between">
            <Text size="sm">Anggaran simulasi</Text>
            <Text size="sm" fw={700}>{usedBudget}/{state.budget}</Text>
          </Group>
          <Progress value={(usedBudget / state.budget) * 100} color={usedBudget === state.budget ? "orange" : "blue"} />
          <div className={styles.controlList}>
            {trainerControlOrder.map((id) => {
              const control = trainerControls[id];
              const selected = state.selectedControls.includes(id);
              const disabled = !selected && usedBudget + control.cost > state.budget;
              return (
                <button
                  type="button"
                  key={id}
                  className={styles.control}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => dispatch({ type: "TOGGLE_CONTROL", id })}
                >
                  <span><strong>{control.label}</strong><small>{control.description}</small></span>
                  <b>{control.cost}</b>
                </button>
              );
            })}
          </div>
        </Stack>
      );
    }
    if (state.step === 5) {
      return (
        <Stack gap="sm">
          <Text size="sm">Strategi dipilih: {state.selectedControls.map((id) => trainerControls[id].label).join(", ")}</Text>
          <Button onClick={() => dispatch({ type: "RUN_SIMULATION" })} disabled={state.simulationRun}>
            {state.simulationRun ? "Simulasi selesai" : "Jalankan keputusan"}
          </Button>
          {state.simulationRun && <Text size="sm" fw={700}>{outcome.continuity}, keterlambatan {outcome.delayMinutes} menit.</Text>}
        </Stack>
      );
    }
    return (
      <Stack gap="sm">
        <div className={styles.resultGrid}>
          <div><span>Sebelum RTP</span><strong>{outcome.inherentScore}</strong><small>{outcome.inherentLevel}</small></div>
          <div><span>Setelah RTP</span><strong>{outcome.residualScore}</strong><small>{outcome.residualLevel}</small></div>
        </div>
        <RiskMatrix
          likelihood={state.likelihood || 4}
          impact={state.impact || 4}
          residualLikelihood={outcome.residualLikelihood}
          residualImpact={outcome.residualImpact}
          comparing={state.comparing}
        />
        <Group>
          <Button variant="light" onClick={() => dispatch({ type: "COMPARE" })}>Bandingkan titik risiko</Button>
          <Button variant="default" onClick={() => dispatch({ type: "STEP", step: 4 })}>Coba strategi lain</Button>
        </Group>
      </Stack>
    );
  };

  return (
    <div ref={rootRef} className={`${styles.shell} ${fullscreen ? styles.fullscreen : ""}`}>
      <header className={styles.header}>
        <Group wrap="nowrap">
          <Tooltip label="Kembali ke Akademi Risiko">
            <ActionIcon component={Link} href="/akademi-risiko" variant="light" size="lg" aria-label="Kembali ke Akademi Risiko">
              <IconArrowLeft size={19} />
            </ActionIcon>
          </Tooltip>
          <div>
            <Text size="xs" fw={700} c="blue">SIMULASI UTAMA · DATA ILUSTRATIF</Text>
            <Title order={1} size="h3">Risk Quest: Pengajar Berhalangan</Title>
            <Text size="xs" c="dimmed">Tahap {state.step + 1}/{steps.length} · {progress}% perjalanan</Text>
          </div>
        </Group>
        <Group gap="xs">
          <Tooltip label={state.playing ? "Jeda animasi (Space)" : "Lanjutkan animasi (Space)"}>
            <ActionIcon variant="light" size="lg" onClick={() => dispatch({ type: "PLAY", value: !state.playing })} aria-label={state.playing ? "Jeda animasi" : "Lanjutkan animasi"}>
              {state.playing ? <IconPlayerPause size={18} /> : <IconPlayerPlay size={18} />}
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Mulai ulang (R)">
            <ActionIcon variant="light" size="lg" onClick={() => dispatch({ type: "RESET" })} aria-label="Mulai ulang simulasi"><IconRefresh size={18} /></ActionIcon>
          </Tooltip>
          <Tooltip label="Layar penuh (F)">
            <ActionIcon variant="light" size="lg" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? "Keluar layar penuh" : "Layar penuh"}>
              {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
            </ActionIcon>
          </Tooltip>
        </Group>
      </header>

      <div className={styles.metrics} aria-live="polite">
        <div><span>Peserta terdampak</span><strong>{outcome.affectedParticipants}/40</strong></div>
        <div><span>Keterlambatan</span><strong>{outcome.delayMinutes} menit</strong></div>
        <div><span>Deteksi kendala</span><strong>{outcome.detection}</strong></div>
        <div><span>Besaran risiko</span><strong>{state.likelihood && state.impact ? state.simulationRun ? outcome.residualScore : outcome.inherentScore : "Belum dinilai"}</strong></div>
      </div>

      <div className={styles.gameLayout}>
        <section className={styles.stage} aria-label="Kanvas simulasi ruang pelatihan">
          <RiskQuestScene
            incident={state.incidentTriggered}
            simulationRun={state.simulationRun}
            selectedControls={state.selectedControls}
            playing={state.playing}
            speed={state.speed}
            reducedMotion={reducedMotion}
            affectedParticipants={outcome.affectedParticipants}
            onTriggerIncident={() => dispatch({ type: "TRIGGER_INCIDENT" })}
          />
          <div className={styles.stageStatus} data-alert={state.incidentTriggered && !state.simulationRun || undefined}>
            {state.incidentTriggered ? state.simulationRun ? outcome.continuity : "Pengajar utama berhalangan" : "Ruang pelatihan siap"}
          </div>
          <div className={styles.stageTools}>
            <Text size="xs" c="dimmed">Kecepatan</Text>
            <SegmentedControl
              size="xs"
              value={String(state.speed)}
              onChange={(value) => dispatch({ type: "SPEED", value: Number(value) as 0.5 | 1 | 2 })}
              data={[{ label: "0.5×", value: "0.5" }, { label: "1×", value: "1" }, { label: "2×", value: "2" }]}
            />
          </div>
        </section>

        <aside className={styles.missionPanel}>
          <div>
            <Badge variant="light">{current.type}</Badge>
            <Text size="xs" c="dimmed" mt="sm">TAHAP {state.step + 1} DARI {steps.length}</Text>
            <Title order={2} size="h3" mt={4}>{current.title}</Title>
            <Text size="sm" mt="sm">{current.description}</Text>
            <div className={styles.insight}><strong>Inti pembelajaran</strong><span>{current.insight}</span></div>
            <div className={styles.interaction}>{interaction()}</div>
          </div>
          <Group justify="space-between" mt="auto">
            <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={previous} disabled={state.step === 0}>Kembali</Button>
            {state.step < steps.length - 1 ? (
              <Button rightSection={<IconArrowRight size={16} />} onClick={next} disabled={!canNext}>Lanjut</Button>
            ) : (
              <Button onClick={() => dispatch({ type: "RESET" })}>Main lagi</Button>
            )}
          </Group>
        </aside>
      </div>
    </div>
  );
}

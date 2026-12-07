"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  ActionIcon,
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
  IconCheck,
  IconCube,
  IconFileReport,
  IconMovie,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from "@tabler/icons-react";
import {
  BPS_RISK_MATRIX,
  bpsRiskColor,
} from "@/lib/akademi-risiko/bps-risk-matrix";
import {
  calculateTrainerOutcome,
  canAdvanceTrainerQuest,
  initialTrainerQuest,
  trainerControlCost,
  trainerControlOrder,
  trainerControls,
  trainerGoals,
  trainerQuestReducer,
  type TrainerGoalId,
} from "@/lib/akademi-risiko/trainer-quest";
import type { QuestBriefingMotionProps } from "./lesson-remotion-visualizer";
import styles from "./risk-quest.module.css";
import { riskQuestJourney as journey, riskQuestSteps as steps } from "./steps";

const RiskQuestScene = dynamic(() => import("./risk-quest-scene"), {
  ssr: false,
  loading: () => (
    <div className={styles.sceneFallback}>
      Menyiapkan ruang pelatihan 3D (Three.js)...
    </div>
  ),
});

const QuestExecutiveBriefingPlayer = dynamic(
  () =>
    import("./lesson-remotion-visualizer").then(
      (mod) => mod.QuestExecutiveBriefingPlayer
    ),
  {
    ssr: false,
    loading: () => (
      <div className={styles.sceneFallback}>
        Menyiapkan Video Briefing Remotion 60fps...
      </div>
    ),
  }
);

function RiskMatrix({
  likelihood,
  impact,
  residualLikelihood,
  residualImpact,
  comparing,
}: {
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
        const residual =
          comparing &&
          residualLikelihood === row &&
          residualImpact === column;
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

function StageAnnotations({
  step,
  goal,
  incident,
  controls,
  reportGenerated,
}: {
  step: number;
  goal: TrainerGoalId | null;
  incident: boolean;
  controls: string[];
  reportGenerated: boolean;
}) {
  if (step === 0) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.annotationPrimary}`}>
          <small>SASARAN TERPILIH</small>
          <strong>
            {goal ? trainerGoals[goal].shortTitle : "Pilih sasaran di panel kanan"}
          </strong>
        </div>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className={styles.annotationLayer}>
        <div className={styles.contextConnection}>
          <div className={styles.annotation}>
            <small>KEGIATAN</small>
            <strong>Pelaksanaan pelatihan</strong>
          </div>
          <div className={styles.contextConnector}>
            <span>melibatkan</span>
          </div>
          <div className={styles.annotation}>
            <small>STAKEHOLDER</small>
            <strong>Pengajar · peserta · penyelenggara</strong>
          </div>
        </div>
      </div>
    );
  }
  if (step === 2) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.annotationAlert}`}>
          <small>SINYAL RISIKO</small>
          <strong>
            {incident
              ? "Pengajar utama berhalangan"
              : "Status pengajar belum dikonfirmasi"}
          </strong>
        </div>
      </div>
    );
  }
  if (step === 3) {
    return (
      <div className={`${styles.annotationLayer} ${styles.chainOverlay}`}>
        <div>
          <small>PENYEBAB</small>
          <strong>Pengajar berhalangan</strong>
        </div>
        <b>→</b>
        <div>
          <small>PERISTIWA</small>
          <strong>Sesi tidak berjalan</strong>
        </div>
        <b>→</b>
        <div>
          <small>DAMPAK</small>
          <strong>Target pembelajaran terganggu</strong>
        </div>
      </div>
    );
  }
  if (step === 5) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.annotationThreshold}`}>
          <small>BATAS TOLERANSI BPS</small>
          <strong>11</strong>
          <span>Nilai di atas batas perlu dievaluasi dan ditangani</span>
        </div>
      </div>
    );
  }
  if (step === 6 || step === 7) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.annotationControls}`}>
          <small>RTP AKTIF</small>
          <strong>
            {controls.length
              ? `${controls.length} tindakan dipilih`
              : "Pilih tindakan di panel kanan"}
          </strong>
        </div>
      </div>
    );
  }
  if (step === 8) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.evidenceA}`}>
          <IconCheck size={18} />
          <strong>Konfirmasi H-3</strong>
          <small>Bukti waktu tersedia</small>
        </div>
        <div className={`${styles.annotation} ${styles.evidenceB}`}>
          <IconCheck size={18} />
          <strong>Daftar hadir kelas</strong>
          <small>40 peserta hadir</small>
        </div>
      </div>
    );
  }
  if (step === 9) {
    return (
      <div className={styles.annotationLayer}>
        <div className={`${styles.annotation} ${styles.reportCard}`}>
          <IconFileReport size={24} />
          <small>LAPORAN PEMANTAUAN</small>
          <strong>
            {reportGenerated ? "Siap ditinjau pimpinan" : "Menunggu disusun"}
          </strong>
          <span>Sasaran · Risiko · RTP · Evidence · Residual</span>
        </div>
      </div>
    );
  }
  return null;
}

export function RiskQuestPlayer() {
  const [state, dispatch] = useReducer(
    trainerQuestReducer,
    undefined,
    initialTrainerQuest
  );
  const [fullscreen, setFullscreen] = useState(false);
  const [stageMode, setStageMode] = useState<"3d" | "remotion">("3d");
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion =
    useMediaQuery("(prefers-reduced-motion: reduce)") ?? false;
  const outcome = useMemo(() => calculateTrainerOutcome(state), [state]);
  const current = steps[state.step];
  const progress = Math.round(((state.step + 1) / steps.length) * 100);
  const canNext = canAdvanceTrainerQuest(state);
  const usedBudget = trainerControlCost(state);
  const activeJourney = journey.indexOf(current.phase);

  const next = useCallback(() => {
    if (canAdvanceTrainerQuest(state) && state.step < steps.length - 1) {
      dispatch({ type: "STEP", step: state.step + 1 });
    }
  }, [state]);
  const previous = useCallback(
    () => dispatch({ type: "STEP", step: state.step - 1 }),
    [state.step]
  );
  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await rootRef.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("akademi-risiko:risk-quest-pengajar");
      if (saved) dispatch({ type: "RESTORE", value: JSON.parse(saved) });
    } catch {
      /* Progres lokal bersifat opsional. */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "akademi-risiko:risk-quest-pengajar",
        JSON.stringify(state)
      );
    } catch {
      /* Penyimpanan lokal dapat dinonaktifkan browser. */
    }
  }, [state]);

  useEffect(() => {
    const handler = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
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
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, previous, state.playing, toggleFullscreen]);

  const briefingProps: QuestBriefingMotionProps = useMemo(
    () => ({
      step: state.step,
      phase: current.phase,
      goalTitle: state.goalSelected
        ? trainerGoals[state.goalSelected].shortTitle
        : "Sasaran Program Pelatihan Pusdiklat",
      inherentScore: outcome.inherentScore,
      inherentLevel: outcome.inherentLevel,
      residualScore: outcome.residualScore,
      residualLevel: outcome.residualLevel,
      selectedControlLabels: state.selectedControls.map(
        (id) => trainerControls[id].label
      ),
      usedBudget,
      totalBudget: state.budget,
      delayMinutes: outcome.delayMinutes,
      affectedParticipants: outcome.affectedParticipants,
      effectiveness: outcome.effectiveness,
      evidenceStatus: outcome.evidenceStatus,
      simulationRun: state.simulationRun,
    }),
    [
      current.phase,
      outcome.affectedParticipants,
      outcome.delayMinutes,
      outcome.effectiveness,
      outcome.evidenceStatus,
      outcome.inherentLevel,
      outcome.inherentScore,
      outcome.residualLevel,
      outcome.residualScore,
      state.budget,
      state.goalSelected,
      state.selectedControls,
      state.simulationRun,
      state.step,
      usedBudget,
    ]
  );

  const interaction = () => {
    if (state.step === 0) {
      return (
        <div className={styles.goalList}>
          {(Object.keys(trainerGoals) as TrainerGoalId[]).map((id, index) => (
            <button
              type="button"
              key={id}
              aria-pressed={state.goalSelected === id}
              onClick={() => dispatch({ type: "SELECT_GOAL", goal: id })}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{trainerGoals[id].title}</strong>
              <small>{trainerGoals[id].relevance}</small>
            </button>
          ))}
        </div>
      );
    }
    if (state.step === 1) {
      return (
        <Stack gap="sm">
          <div className={styles.contextMap}>
            <span>Sasaran</span>
            <b>→</b>
            <span>Pelaksanaan pelatihan</span>
            <b>→</b>
            <span>Pengajar &amp; peserta</span>
          </div>
          <Button
            onClick={() => dispatch({ type: "MAP_CONTEXT" })}
            disabled={state.contextMapped}
          >
            {state.contextMapped ? "Konteks terpetakan" : "Petakan hubungan"}
          </Button>
        </Stack>
      );
    }
    if (state.step === 2) {
      return (
        <Button
          color="orange"
          onClick={() => dispatch({ type: "TRIGGER_INCIDENT" })}
          disabled={state.incidentTriggered}
        >
          {state.incidentTriggered
            ? "Informasi ditemukan"
            : "Periksa kesiapan pengajar"}
        </Button>
      );
    }
    if (state.step === 3) {
      return (
        <Stack gap="sm">
          <div className={styles.riskChain}>
            <span>
              <small>Penyebab</small>Pengajar berhalangan
            </span>
            <b>→</b>
            <span>
              <small>Peristiwa</small>Sesi tidak berjalan
            </span>
            <b>→</b>
            <span>
              <small>Dampak</small>Target terganggu
            </span>
          </div>
          <Button
            onClick={() => dispatch({ type: "CONFIRM_CHAIN" })}
            disabled={state.chainConfirmed}
          >
            {state.chainConfirmed
              ? "Pernyataan tersusun"
              : "Konfirmasi rantai risiko"}
          </Button>
        </Stack>
      );
    }
    if (state.step === 4) {
      return (
        <Stack gap="sm">
          <Group grow>
            <Select
              label="Level kemungkinan"
              placeholder="Pilih 1-5"
              data={[1, 2, 3, 4, 5].map(String)}
              value={state.likelihood ? String(state.likelihood) : null}
              onChange={(value) =>
                value &&
                dispatch({
                  type: "RATE",
                  field: "likelihood",
                  value: Number(value),
                })
              }
            />
            <Select
              label="Level dampak"
              placeholder="Pilih 1-5"
              data={[1, 2, 3, 4, 5].map(String)}
              value={state.impact ? String(state.impact) : null}
              onChange={(value) =>
                value &&
                dispatch({ type: "RATE", field: "impact", value: Number(value) })
              }
            />
          </Group>
          <RiskMatrix likelihood={state.likelihood} impact={state.impact} />
          {state.likelihood > 0 && state.impact > 0 && (
            <Text size="sm" fw={700}>
              Besaran {outcome.inherentScore} · {outcome.inherentLevel}
            </Text>
          )}
        </Stack>
      );
    }
    if (state.step === 5) {
      return (
        <Stack gap="sm">
          <div className={styles.evaluation}>
            <div>
              <span>Besaran risiko</span>
              <strong>{outcome.inherentScore}</strong>
              <small>{outcome.inherentLevel}</small>
            </div>
            <b data-over={outcome.inherentScore > 11 || undefined}>
              {outcome.inherentScore > 11
                ? "Di atas toleransi"
                : "Dalam toleransi"}
            </b>
          </div>
          <Text size="sm">
            Risiko ini{" "}
            {outcome.inherentScore > 11
              ? "memerlukan penanganan tambahan dan tetap dipantau"
              : "tetap dipantau sesuai ketentuan"}
            .
          </Text>
          <Button
            onClick={() => dispatch({ type: "CONFIRM_EVALUATION" })}
            disabled={state.evaluationConfirmed}
          >
            {state.evaluationConfirmed
              ? "Prioritas ditetapkan"
              : "Tetapkan keputusan evaluasi"}
          </Button>
        </Stack>
      );
    }
    if (state.step === 6) {
      return (
        <Stack gap="sm">
          <Group justify="space-between">
            <Text size="sm">Anggaran simulasi</Text>
            <Text size="sm" fw={700}>
              {usedBudget}/{state.budget}
            </Text>
          </Group>
          <Progress
            value={(usedBudget / state.budget) * 100}
            color={usedBudget === state.budget ? "orange" : "blue"}
          />
          <div className={styles.controlList}>
            {trainerControlOrder.map((id) => {
              const control = trainerControls[id];
              const selected = state.selectedControls.includes(id);
              const disabled =
                !selected && usedBudget + control.cost > state.budget;
              return (
                <button
                  type="button"
                  key={id}
                  className={styles.control}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => dispatch({ type: "TOGGLE_CONTROL", id })}
                >
                  <span>
                    <strong>{control.label}</strong>
                    <small>{control.description}</small>
                  </span>
                  <b>{control.cost}</b>
                </button>
              );
            })}
          </div>
        </Stack>
      );
    }
    if (state.step === 7) {
      return (
        <Stack gap="sm">
          <Text size="sm">
            RTP:{" "}
            {state.selectedControls
              .map((id) => trainerControls[id].label)
              .join(", ")}
          </Text>
          <Button
            onClick={() => dispatch({ type: "RUN_SIMULATION" })}
            disabled={state.simulationRun}
          >
            {state.simulationRun ? "RTP selesai dijalankan" : "Jalankan RTP"}
          </Button>
          {state.simulationRun && (
            <div className={styles.liveResult}>
              <strong>{outcome.continuity}</strong>
              <span>
                Keterlambatan {outcome.delayMinutes} menit ·{" "}
                {outcome.affectedParticipants} peserta terdampak
              </span>
            </div>
          )}
        </Stack>
      );
    }
    if (state.step === 8) {
      return (
        <Stack gap="sm">
          <div className={styles.evidenceList}>
            <div>
              <IconCheck size={17} />
              <span>
                <strong>Konfirmasi pengajar H-3</strong>
                <small>Waktu dan penanggung jawab tercatat</small>
              </span>
            </div>
            <div>
              <IconCheck size={17} />
              <span>
                <strong>Daftar hadir dan catatan kelas</strong>
                <small>
                  40 peserta hadir, sesi terlambat {outcome.delayMinutes} menit
                </small>
              </span>
            </div>
          </div>
          <Button
            onClick={() => dispatch({ type: "REVIEW_MONITORING" })}
            disabled={state.monitoringReviewed}
          >
            {state.monitoringReviewed
              ? "Evidence telah ditelaah"
              : "Telaah hasil pemantauan"}
          </Button>
          {state.monitoringReviewed && (
            <Text size="sm" fw={700}>
              Efektivitas simulasi {outcome.effectiveness}% · Risiko residual{" "}
              {outcome.residualScore} ({outcome.residualLevel})
            </Text>
          )}
        </Stack>
      );
    }
    return (
      <Stack gap="sm">
        <div className={styles.reportSummary}>
          <span>Sasaran</span>
          <strong>
            {state.goalSelected
              ? trainerGoals[state.goalSelected].shortTitle
              : "-"}
          </strong>
          <span>Risiko</span>
          <strong>Pelatihan tertunda karena pengajar berhalangan</strong>
          <div>
            <span>Aktual</span>
            <b>{outcome.inherentScore}</b>
          </div>
          <div>
            <span>Residual</span>
            <b>{outcome.residualScore}</b>
          </div>
          <span>Rekomendasi</span>
          <strong>
            {outcome.residualScore > 11
              ? "Perkuat RTP dan eskalasi"
              : "Pertahankan kontrol dan lanjutkan pemantauan"}
          </strong>
        </div>
        <Button
          leftSection={<IconFileReport size={17} />}
          onClick={() => dispatch({ type: "GENERATE_REPORT" })}
          disabled={state.reportGenerated}
        >
          {state.reportGenerated
            ? "Ringkasan siap ditinjau"
            : "Susun ringkasan pelaporan"}
        </Button>
        {state.reportGenerated && (
          <Stack gap="xs">
            <RiskMatrix
              likelihood={state.likelihood || 4}
              impact={state.impact || 4}
              residualLikelihood={outcome.residualLikelihood}
              residualImpact={outcome.residualImpact}
              comparing={state.comparing}
            />
            <Group>
              <Button
                variant="filled"
                color="cyan"
                size="xs"
                leftSection={<IconMovie size={15} />}
                onClick={() =>
                  setStageMode((m) => (m === "remotion" ? "3d" : "remotion"))
                }
              >
                {stageMode === "remotion"
                  ? "Kembali ke Kelas 3D"
                  : "Tonton Video Briefing"}
              </Button>
              <Button
                variant="light"
                size="xs"
                onClick={() => dispatch({ type: "COMPARE" })}
              >
                Bandingkan titik risiko
              </Button>
              <Button
                variant="default"
                size="xs"
                onClick={() => {
                  setStageMode("3d");
                  dispatch({ type: "STEP", step: 6 });
                }}
              >
                Coba RTP lain
              </Button>
            </Group>
          </Stack>
        )}
      </Stack>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`${styles.shell} ${fullscreen ? styles.fullscreen : ""}`}
    >
      <header className={styles.header}>
        <Group wrap="nowrap">
          <Tooltip label="Kembali ke Akademi Risiko">
            <ActionIcon
              component={Link}
              href="/akademi-risiko"
              variant="light"
              size="lg"
              aria-label="Kembali ke Akademi Risiko"
            >
              <IconArrowLeft size={19} />
            </ActionIcon>
          </Tooltip>
          <div>
            <Text size="xs" fw={700} c="blue">
              PRAKTIK TERBIMBING · THREE.JS 3D + REMOTION BRIEFING
            </Text>
            <Title order={1} size="h3">
              Perjalanan Risiko Program Pelatihan
            </Title>
            <Text size="xs" c="dimmed">
              Kasus: pengajar berhalangan · 10 langkah · sekitar 12 menit
            </Text>
          </div>
        </Group>
        <Group gap="xs">
          <Tooltip
            label={
              state.playing ? "Jeda animasi (Space)" : "Lanjutkan animasi (Space)"
            }
          >
            <ActionIcon
              variant="light"
              size="lg"
              onClick={() => dispatch({ type: "PLAY", value: !state.playing })}
              aria-label={state.playing ? "Jeda animasi" : "Lanjutkan animasi"}
            >
              {state.playing ? (
                <IconPlayerPause size={18} />
              ) : (
                <IconPlayerPlay size={18} />
              )}
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Mulai ulang (R)">
            <ActionIcon
              variant="light"
              size="lg"
              onClick={() => {
                setStageMode("3d");
                dispatch({ type: "RESET" });
              }}
              aria-label="Mulai ulang simulasi"
            >
              <IconRefresh size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Layar penuh (F)">
            <ActionIcon
              variant="light"
              size="lg"
              onClick={() => void toggleFullscreen()}
              aria-label={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
            >
              {fullscreen ? (
                <IconArrowsMinimize size={18} />
              ) : (
                <IconArrowsMaximize size={18} />
              )}
            </ActionIcon>
          </Tooltip>
        </Group>
      </header>

      <div className={styles.metrics} aria-live="polite">
        <div>
          <span>Peserta terdampak</span>
          <strong>{outcome.affectedParticipants}/40</strong>
        </div>
        <div>
          <span>Keterlambatan</span>
          <strong>{outcome.delayMinutes} menit</strong>
        </div>
        <div>
          <span>Evidence</span>
          <strong>{outcome.evidenceStatus}</strong>
        </div>
        <div>
          <span>Besaran risiko</span>
          <strong>
            {state.likelihood && state.impact
              ? state.simulationRun
                ? outcome.residualScore
                : outcome.inherentScore
              : "Belum dinilai"}
          </strong>
        </div>
      </div>

      <div className={styles.gameLayout}>
        <section
          className={styles.stage}
          aria-label="Kanvas perjalanan manajemen risiko"
        >
          {/* Three.js 3D Mode vs Remotion Motion Briefing Mode */}
          <div className={styles.stageModeSwitch} role="tablist" aria-label="Mode visualisasi panggung">
            <button
              type="button"
              role="tab"
              aria-selected={stageMode === "3d"}
              className={styles.stageModeBtn}
              data-active={stageMode === "3d" || undefined}
              onClick={() => setStageMode("3d")}
            >
              <IconCube size={13} />
              <span>Kelas 3D</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={stageMode === "remotion"}
              className={styles.stageModeBtn}
              data-active={stageMode === "remotion" || undefined}
              onClick={() => setStageMode("remotion")}
            >
              <IconMovie size={13} />
              <span>Remotion Briefing</span>
            </button>
          </div>

          {stageMode === "3d" ? (
            <>
              <RiskQuestScene
                step={state.step}
                incident={state.incidentTriggered}
                simulationRun={state.simulationRun}
                selectedControls={state.selectedControls}
                playing={state.playing}
                speed={state.speed}
                reducedMotion={reducedMotion}
                affectedParticipants={outcome.affectedParticipants}
                onTriggerIncident={() => dispatch({ type: "TRIGGER_INCIDENT" })}
              />
              <StageAnnotations
                step={state.step}
                goal={state.goalSelected}
                incident={state.incidentTriggered}
                controls={state.selectedControls}
                reportGenerated={state.reportGenerated}
              />
              <div
                className={styles.stageStatus}
                data-alert={
                  (state.incidentTriggered && !state.simulationRun) || undefined
                }
              >
                <span>{current.phase}</span>
                <strong>
                  {state.incidentTriggered
                    ? state.simulationRun
                      ? outcome.continuity
                      : "Risiko teridentifikasi"
                    : "Kegiatan dalam kondisi normal"}
                </strong>
              </div>
              <div className={styles.stageTools}>
                <Text size="xs" c="dimmed">
                  Kecepatan
                </Text>
                <SegmentedControl
                  size="xs"
                  value={String(state.speed)}
                  onChange={(value) =>
                    dispatch({
                      type: "SPEED",
                      value: Number(value) as 0.5 | 1 | 2,
                    })
                  }
                  data={[
                    { label: "0.5×", value: "0.5" },
                    { label: "1×", value: "1" },
                    { label: "2×", value: "2" },
                  ]}
                />
              </div>
            </>
          ) : (
            <QuestExecutiveBriefingPlayer
              inputProps={briefingProps}
              playing={state.playing && !reducedMotion}
            />
          )}
        </section>

        <aside className={styles.missionPanel}>
          <div>
            <div className={styles.stepMeta}>
              <span>
                LANGKAH {state.step + 1} / {steps.length}
              </span>
              <b>{current.type}</b>
            </div>
            <Title order={2} size="h3" mt="sm">
              {current.title}
            </Title>
            <Text size="sm" mt="sm">
              {current.description}
            </Text>
            <div className={styles.insight}>
              <strong>Inti pembelajaran</strong>
              <span>{current.insight}</span>
            </div>
            <div className={styles.interaction}>{interaction()}</div>
          </div>
          <Group justify="space-between" mt="auto" pt="md">
            <Button
              variant="default"
              leftSection={<IconArrowLeft size={16} />}
              onClick={previous}
              disabled={state.step === 0}
            >
              Kembali
            </Button>
            {state.step < steps.length - 1 ? (
              <Button
                rightSection={<IconArrowRight size={16} />}
                onClick={next}
                disabled={!canNext}
              >
                Lanjut
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setStageMode("3d");
                  dispatch({ type: "RESET" });
                }}
              >
                Main lagi
              </Button>
            )}
          </Group>
        </aside>
      </div>

      <nav
        className={styles.journey}
        aria-label="Tahapan proses manajemen risiko"
      >
        <div className={styles.journeyHeader}>
          <strong>Perjalanan manajemen risiko</strong>
          <span>
            Langkah {state.step + 1} dari {steps.length} · {progress}%
          </span>
        </div>
        <ol>
          {journey.map((phase, index) => (
            <li
              key={phase}
              data-active={index === activeJourney || undefined}
              data-complete={index < activeJourney || undefined}
            >
              <i>
                {index < activeJourney ? <IconCheck size={14} /> : index + 1}
              </i>
              <span>{phase}</span>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

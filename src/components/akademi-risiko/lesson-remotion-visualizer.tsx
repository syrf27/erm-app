"use client";

import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Player } from "@remotion/player";
import {
  BPS_MAX_RISK_TOLERANCE,
  BPS_RISK_MATRIX,
  bpsRiskLevel,
} from "@/lib/akademi-risiko/bps-risk-matrix";
import type { LessonInteraction } from "@/lib/akademi-risiko/curriculum";

export type LessonMotionProps = {
  lessonNumber: number;
  track: string;
  title: string;
  stepIndex: number;
  totalSteps: number;
  stepTitle: string;
  insight: string;
  interaction: LessonInteraction;
  likelihood: number;
  impact: number;
  score: number;
  appetiteScore: number;
  unitAppetite: number;
  selectedGoal: string | null;
  conditionOpened: boolean;
  selectedChoice: string | null;
  completed: boolean;
};

export type QuestBriefingMotionProps = {
  step: number;
  phase: string;
  goalTitle: string;
  inherentScore: number;
  inherentLevel: string;
  residualScore: number;
  residualLevel: string;
  selectedControlLabels: string[];
  usedBudget: number;
  totalBudget: number;
  delayMinutes: number;
  affectedParticipants: number;
  effectiveness: number;
  evidenceStatus: string;
  simulationRun: boolean;
};

function LessonMotionComposition(props: LessonMotionProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const pulse = Math.sin(frame * 0.08) * 0.5 + 0.5;

  const activeScore =
    props.interaction === "matrix"
      ? props.score || 14
      : props.interaction === "appetite"
        ? props.appetiteScore || 17
        : 11;

  const isOverTolerance = activeScore > BPS_MAX_RISK_TOLERANCE;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 18% 22%, rgba(56, 189, 248, 0.22), transparent 52%), radial-gradient(circle at 82% 78%, rgba(99, 102, 241, 0.22), transparent 52%), linear-gradient(135deg, #07101f 0%, #0f172a 100%)",
        fontFamily:
          'var(--mantine-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)',
        padding: "34px 44px",
        color: "#f8fafc",
        display: "grid",
        gridTemplateColumns: "1.15fr 0.95fr",
        gap: 32,
        alignItems: "center",
      }}
    >
      {/* Left Narrative Kinetic Block */}
      <div
        style={{
          transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 14px",
            borderRadius: 999,
            background: props.completed
              ? "rgba(52, 211, 153, 0.18)"
              : "rgba(56, 189, 248, 0.16)",
            border: `1px solid ${
              props.completed
                ? "rgba(52, 211, 153, 0.5)"
                : "rgba(56, 189, 248, 0.45)"
            }`,
            color: props.completed ? "#6ee7b7" : "#7dd3fc",
            fontSize: 13,
            fontWeight: 800,
            letterSpacing: "0.09em",
          }}
        >
          MODUL {String(props.lessonNumber).padStart(2, "0")} ·{" "}
          {props.track.toUpperCase()} · LANGKAH {props.stepIndex + 1}/
          {props.totalSteps}
        </div>

        <div
          style={{
            marginTop: 14,
            fontSize: 32,
            fontWeight: 900,
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
          }}
        >
          {props.stepTitle}
        </div>

        <div
          style={{
            marginTop: 14,
            padding: "14px 18px",
            borderRadius: 16,
            background: "rgba(15, 23, 42, 0.78)",
            borderLeft: "4px solid #38bdf8",
            fontSize: 16,
            color: "#cbd5e1",
            lineHeight: 1.45,
          }}
        >
          {props.insight}
        </div>

        <div
          style={{
            marginTop: 16,
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 13,
            fontWeight: 700,
            color: "#94a3b8",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: props.completed ? "#34d399" : "#38bdf8",
              boxShadow: `0 0 ${10 + pulse * 10}px ${
                props.completed ? "#34d399" : "#38bdf8"
              }`,
            }}
          />
          <span>
            {props.completed
              ? "Interaksi modul tuntas · Siap lanjut ke tahap berikutnya"
              : "Kanvas Remotion bereaksi langsung terhadap pilihan Anda"}
          </span>
        </div>
      </div>

      {/* Right Reactive Visual Stage */}
      <div
        style={{
          padding: 22,
          borderRadius: 22,
          background: "rgba(15, 23, 42, 0.86)",
          border: "1px solid rgba(148, 163, 184, 0.24)",
          boxShadow: "0 20px 45px rgba(2, 6, 23, 0.55)",
        }}
      >
        {props.interaction === "matrix" ? (
          <div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, 1fr)",
                gap: 6,
              }}
            >
              {Array.from({ length: 25 }, (_, idx) => {
                const row = 5 - Math.floor(idx / 5);
                const col = (idx % 5) + 1;
                const cell = BPS_RISK_MATRIX[row - 1][col - 1];
                const selected =
                  props.likelihood === row && props.impact === col;
                const bg =
                  cell <= 5
                    ? "rgba(56,189,248,0.28)"
                    : cell <= 11
                      ? "rgba(52,211,153,0.28)"
                      : cell <= 15
                        ? "rgba(251,191,36,0.28)"
                        : cell <= 19
                          ? "rgba(251,146,60,0.3)"
                          : "rgba(244,63,94,0.34)";
                return (
                  <div
                    key={`${row}-${col}`}
                    style={{
                      height: 42,
                      borderRadius: 9,
                      background: bg,
                      border: selected
                        ? "2.5px solid #ffffff"
                        : "1px solid rgba(255,255,255,0.14)",
                      display: "grid",
                      placeItems: "center",
                      fontSize: 15,
                      fontWeight: 900,
                      transform: selected
                        ? `scale(${1.08 + pulse * 0.05})`
                        : "scale(1)",
                      boxShadow: selected
                        ? "0 0 18px rgba(56, 189, 248, 0.8)"
                        : "none",
                    }}
                  >
                    {cell}
                  </div>
                );
              })}
            </div>
            <div
              style={{
                marginTop: 12,
                display: "flex",
                justifyContent: "space-between",
                fontSize: 14,
                fontWeight: 800,
                color: "#e2e8f0",
              }}
            >
              <span>
                {props.score
                  ? `Skor Lookup: ${props.score} (${bpsRiskLevel(props.score)})`
                  : "Pilih Kemungkinan & Dampak di bawah"}
              </span>
              <span style={{ color: "#34d399" }}>Toleransi ≤ 11</span>
            </div>
          </div>
        ) : props.interaction === "appetite" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: "#94a3b8" }}>
                UJI SKOR TERHADAP TOLERANSI BPS
              </span>
              <span
                style={{
                  fontSize: 34,
                  fontWeight: 900,
                  color: isOverTolerance ? "#fb923c" : "#34d399",
                }}
              >
                Skor {activeScore}
              </span>
            </div>
            <div
              style={{
                position: "relative",
                height: 24,
                borderRadius: 999,
                background: "rgba(30, 41, 59, 0.95)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (activeScore / 25) * 100)}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: isOverTolerance
                    ? "linear-gradient(90deg, #fbbf24, #f43f5e)"
                    : "linear-gradient(90deg, #38bdf8, #34d399)",
                }}
              />
              {/* Tolerance Marker at 11/25 = 44% */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: "44%",
                  width: 3,
                  background: "#ffffff",
                }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 13,
                color: "#cbd5e1",
                fontWeight: 700,
              }}
            >
              <span>Selera Unit: {props.unitAppetite}</span>
              <span style={{ color: "#6ee7b7" }}>Batas BPS: 11</span>
              <span style={{ color: isOverTolerance ? "#fda4af" : "#6ee7b7" }}>
                {isOverTolerance ? "Wajib RTP" : "Pantau Berkala"}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              {
                label: "01 · SASARAN & KONTEKS",
                value:
                  props.selectedGoal ||
                  "Menjaga pencapaian sasaran kegiatan Pusdiklat",
                accent: "#38bdf8",
              },
              {
                label: "02 · ANALISIS & KEPUTUSAN AKTIF",
                value:
                  props.selectedChoice ||
                  (props.conditionOpened
                    ? "Ketidakpastian data kebutuhan terdeteksi"
                    : "Pilih respons terbaik pada panel interaktif"),
                accent: props.selectedChoice || props.conditionOpened ? "#34d399" : "#818cf8",
              },
              {
                label: "03 · STANDAR KETERTELUSURAN",
                value: "SE Sekretaris Utama BPS No. 2 Tahun 2026",
                accent: "#fbbf24",
              },
            ].map((card, i) => {
              const cardSpring = spring({
                frame: frame - i * 10,
                fps,
                config: { damping: 13, stiffness: 130 },
              });
              return (
                <div
                  key={card.label}
                  style={{
                    padding: "13px 16px",
                    borderRadius: 14,
                    background: "rgba(30, 41, 59, 0.72)",
                    border: `1px solid ${card.accent}55`,
                    transform: `translateX(${interpolate(cardSpring, [0, 1], [24, 0])}px)`,
                    opacity: cardSpring,
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      letterSpacing: "0.09em",
                      color: card.accent,
                    }}
                  >
                    {card.label}
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#f1f5f9",
                      marginTop: 3,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {card.value}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
}

function QuestBriefingComposition(props: QuestBriefingMotionProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const intro = spring({ frame, fps, config: { damping: 14, stiffness: 115 } });
  const scoreMorph = spring({
    frame: frame - 24,
    fps,
    config: { damping: 15, stiffness: 90 },
  });

  const displayScore = props.simulationRun
    ? Math.round(
        interpolate(
          scoreMorph,
          [0, 1],
          [props.inherentScore, props.residualScore]
        )
      )
    : props.inherentScore;

  const safeParticipants = 40 - props.affectedParticipants;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 22% 25%, rgba(56, 189, 248, 0.2), transparent 50%), radial-gradient(circle at 80% 75%, rgba(16, 185, 129, 0.18), transparent 50%), linear-gradient(145deg, #050b16 0%, #0f172a 100%)",
        fontFamily:
          'var(--mantine-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)',
        padding: "44px 52px",
        color: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          opacity: intro,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: "0.1em",
              color: "#38bdf8",
            }}
          >
            REMOTION EXECUTIVE BRIEFING · TAHAP {props.phase.toUpperCase()}
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, marginTop: 6 }}>
            {props.goalTitle}
          </div>
        </div>
        <div
          style={{
            padding: "10px 18px",
            borderRadius: 14,
            background: "rgba(30, 41, 59, 0.85)",
            border: "1px solid rgba(148, 163, 184, 0.3)",
            fontSize: 15,
            fontWeight: 800,
            color: "#e2e8f0",
          }}
        >
          Anggaran RTP: {props.usedBudget}/{props.totalBudget} Unit
        </div>
      </div>

      {/* Center KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 18,
        }}
      >
        {[
          {
            label: "SKOR INHEREN",
            value: String(props.inherentScore),
            sub: props.inherentLevel,
            color: "#fb923c",
          },
          {
            label: props.simulationRun ? "SKOR RESIDUAL" : "TARGET TOLERANSI",
            value: props.simulationRun ? String(displayScore) : "≤ 11",
            sub: props.simulationRun ? props.residualLevel : "Batas Resmi BPS",
            color:
              props.simulationRun && props.residualScore > 11
                ? "#fb923c"
                : "#34d399",
          },
          {
            label: "PESERTA TERLINDUNGI",
            value: `${safeParticipants}/40`,
            sub: `Tunda ${props.delayMinutes} menit`,
            color: "#38bdf8",
          },
          {
            label: "STATUS EVIDENCE",
            value: props.simulationRun ? `${props.effectiveness}%` : "Siaga",
            sub: props.evidenceStatus,
            color: "#a78bfa",
          },
        ].map((metric, idx) => {
          const cardPop = spring({
            frame: frame - idx * 8,
            fps,
            config: { damping: 12, stiffness: 140 },
          });
          return (
            <div
              key={metric.label}
              style={{
                padding: "22px 20px",
                borderRadius: 22,
                background: "rgba(15, 23, 42, 0.88)",
                border: `1.5px solid ${metric.color}66`,
                transform: `scale(${interpolate(cardPop, [0, 1], [0.82, 1])})`,
                opacity: cardPop,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: metric.color,
                }}
              >
                {metric.label}
              </div>
              <div
                style={{
                  fontSize: 44,
                  fontWeight: 900,
                  marginTop: 10,
                  lineHeight: 1,
                }}
              >
                {metric.value}
              </div>
              <div style={{ fontSize: 14, color: "#94a3b8", marginTop: 8 }}>
                {metric.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Active RTP Chips */}
      <div
        style={{
          padding: "18px 24px",
          borderRadius: 20,
          background: "rgba(15, 23, 42, 0.85)",
          border: "1px solid rgba(56, 189, 248, 0.28)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#94a3b8" }}>
            RTP TERPILIH:
          </span>
          {(props.selectedControlLabels.length > 0
            ? props.selectedControlLabels
            : ["Belum ada tindakan dipilih (pilih pada Langkah 7)"]
          ).map((ctrl) => (
            <span
              key={ctrl}
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                background: "rgba(56, 189, 248, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                color: "#bae6fd",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {ctrl}
            </span>
          ))}
        </div>
        <span style={{ fontSize: 13, fontWeight: 700, color: "#34d399" }}>
          SE Sestama BPS No. 2/2026
        </span>
      </div>
    </AbsoluteFill>
  );
}

export function LessonMotionBanner({
  inputProps,
  playing = true,
}: {
  inputProps: LessonMotionProps;
  playing?: boolean;
}) {
  return (
    <div
      style={{
        width: "100%",
        borderRadius: 16,
        overflow: "hidden",
        border: "1px solid rgba(148, 163, 184, 0.25)",
        background: "#07101f",
      }}
    >
      <Player
        component={LessonMotionComposition}
        inputProps={inputProps}
        durationInFrames={240}
        compositionWidth={1100}
        compositionHeight={360}
        fps={60}
        style={{ width: "100%", aspectRatio: "1100 / 360", display: "block" }}
        autoPlay={playing}
        loop
        controls={false}
        acknowledgeRemotionLicense
      />
    </div>
  );
}

export function QuestExecutiveBriefingPlayer({
  inputProps,
  playing = true,
}: {
  inputProps: QuestBriefingMotionProps;
  playing?: boolean;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        minHeight: 420,
        display: "grid",
        placeItems: "center",
        background: "#050b16",
      }}
    >
      <Player
        component={QuestBriefingComposition}
        inputProps={inputProps}
        durationInFrames={240}
        compositionWidth={1120}
        compositionHeight={640}
        fps={60}
        style={{ width: "100%", height: "100%", maxHeight: 590 }}
        autoPlay={playing}
        loop
        controls
        acknowledgeRemotionLicense
      />
    </div>
  );
}

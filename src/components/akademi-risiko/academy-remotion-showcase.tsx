"use client";

import { useCallback, useRef, useState } from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Player, type PlayerRef } from "@remotion/player";
import {
  IconPlayerPause,
  IconPlayerPlay,
  IconSparkles,
} from "@tabler/icons-react";
import {
  BPS_MAX_RISK_TOLERANCE,
  BPS_RISK_MATRIX,
} from "@/lib/akademi-risiko/bps-risk-matrix";

const TOTAL_FRAMES = 540;
const FPS = 60;

const CHAPTERS = [
  { id: "chain", label: "01 · Rantai Risiko", startFrame: 0 },
  { id: "matrix", label: "02 · Matriks 5×5 BPS", startFrame: 180 },
  { id: "rtp", label: "03 · Efek RTP & Residual", startFrame: 360 },
] as const;

function scoreCellColor(score: number): { bg: string; border: string; text: string } {
  if (score <= 5) {
    return { bg: "rgba(56, 189, 248, 0.24)", border: "#38bdf8", text: "#bae6fd" };
  }
  if (score <= 11) {
    return { bg: "rgba(52, 211, 153, 0.24)", border: "#34d399", text: "#a7f3d0" };
  }
  if (score <= 15) {
    return { bg: "rgba(251, 191, 36, 0.24)", border: "#fbbf24", text: "#fde68a" };
  }
  if (score <= 19) {
    return { bg: "rgba(251, 146, 60, 0.28)", border: "#fb923c", text: "#fed7aa" };
  }
  return { bg: "rgba(244, 63, 94, 0.30)", border: "#f43f5e", text: "#fecdd3" };
}

function SceneRiskChain() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const exitOpacity = interpolate(frame, [158, 178], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const nodes = [
    {
      tag: "SASARAN PUSDIKLAT",
      title: "Pengembangan Kompetensi",
      sub: "40 peserta pelatihan terjadwal",
      accent: "#38bdf8",
      delay: 12,
    },
    {
      tag: "PENYEBAB",
      title: "Pengajar Berhalangan",
      sub: "Penugasan mendadak H-1",
      accent: "#fbbf24",
      delay: 34,
    },
    {
      tag: "PERISTIWA RISIKO",
      title: "Sesi Kelas Tertunda",
      sub: "Materi inti tidak tersampaikan",
      accent: "#fb923c",
      delay: 56,
    },
    {
      tag: "DAMPAK SASARAN",
      title: "Target Kompetensi Terganggu",
      sub: "Jam belajar & capaian turun",
      accent: "#f43f5e",
      delay: 78,
    },
  ];

  const beamProgress = interpolate(frame, [20, 110], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        padding: "54px 64px",
        opacity: exitOpacity,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          transform: `translateY(${interpolate(headerSpring, [0, 1], [24, 0])}px)`,
          opacity: headerSpring,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "7px 16px",
            borderRadius: 999,
            background: "rgba(56, 189, 248, 0.14)",
            border: "1px solid rgba(56, 189, 248, 0.4)",
            color: "#7dd3fc",
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: "0.1em",
          }}
        >
          BAB 01 · LOGIKA SEBAB → PERISTIWA → DAMPAK
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 52,
            fontWeight: 900,
            color: "#f8fafc",
            letterSpacing: "-0.03em",
            lineHeight: 1.08,
          }}
        >
          Risiko selalu dibaca dari{" "}
          <span
            style={{
              background: "linear-gradient(90deg, #38bdf8, #818cf8, #f472b6)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            sasaran organisasi.
          </span>
        </div>
      </div>

      {/* Animated Pipeline Cards */}
      <div style={{ position: "relative", margin: "24px 0" }}>
        {/* Connecting Energy Beam */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: 40,
            right: 40,
            height: 4,
            background: "rgba(148, 163, 184, 0.16)",
            borderRadius: 99,
            transform: "translateY(-50%)",
          }}
        >
          <div
            style={{
              width: `${beamProgress}%`,
              height: "100%",
              borderRadius: 99,
              background:
                "linear-gradient(90deg, #38bdf8 0%, #fbbf24 40%, #fb923c 72%, #f43f5e 100%)",
              boxShadow: "0 0 22px rgba(56, 189, 248, 0.65)",
            }}
          />
        </div>

        <div
          style={{
            position: "relative",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 20,
          }}
        >
          {nodes.map((node, idx) => {
            const pop = spring({
              frame: frame - node.delay,
              fps,
              config: { damping: 12, stiffness: 140 },
            });
            return (
              <div
                key={node.tag}
                style={{
                  padding: "24px 22px",
                  borderRadius: 22,
                  background: "rgba(15, 23, 42, 0.86)",
                  border: `1.5px solid ${node.accent}`,
                  boxShadow: `0 18px 40px -16px ${node.accent}55`,
                  transform: `scale(${interpolate(pop, [0, 1], [0.78, 1])}) translateY(${interpolate(pop, [0, 1], [28, 0])}px)`,
                  opacity: pop,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 14,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      color: node.accent,
                    }}
                  >
                    {node.tag}
                  </span>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      fontSize: 13,
                      fontWeight: 800,
                      background: `${node.accent}22`,
                      color: node.accent,
                    }}
                  >
                    0{idx + 1}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 23,
                    fontWeight: 800,
                    color: "#f8fafc",
                    lineHeight: 1.22,
                  }}
                >
                  {node.title}
                </div>
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 15,
                    color: "#94a3b8",
                    lineHeight: 1.4,
                  }}
                >
                  {node.sub}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "#94a3b8",
          fontSize: 16,
          fontWeight: 600,
        }}
      >
        <span>SE Sestama BPS Nomor 2 Tahun 2026 · Bab 5.2.4 Identifikasi Risiko</span>
        <span style={{ color: "#38bdf8" }}>Ilustrasi Pembelajaran Pusdiklat →</span>
      </div>
    </AbsoluteFill>
  );
}

function SceneBpsMatrix() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleSpring = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const spotlightSpring = spring({
    frame: frame - 55,
    fps,
    config: { damping: 11, stiffness: 130 },
  });
  const toleranceSweep = interpolate(frame, [40, 105], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitOpacity = interpolate(frame, [158, 178], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        padding: "50px 64px",
        opacity: exitOpacity,
        display: "grid",
        gridTemplateColumns: "1.08fr 1fr",
        gap: 44,
        alignItems: "center",
      }}
    >
      <div
        style={{
          transform: `translateX(${interpolate(titleSpring, [0, 1], [-28, 0])}px)`,
          opacity: titleSpring,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            padding: "7px 16px",
            borderRadius: 999,
            background: "rgba(52, 211, 153, 0.14)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            color: "#6ee7b7",
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "0.1em",
          }}
        >
          BAB 02 · MATRIKS ANALISIS 5×5 BPS
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 46,
            fontWeight: 900,
            color: "#f8fafc",
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
          }}
        >
          Bukan perkalian biasa — melainkan{" "}
          <span style={{ color: "#34d399" }}>lookup matriks resmi.</span>
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 19,
            color: "#cbd5e1",
            lineHeight: 1.55,
          }}
        >
          Kemungkinan rendah (2) dengan dampak sangat besar (5) menghasilkan
          besaran <strong style={{ color: "#fda4af" }}>21 (Sangat Tinggi)</strong>,
          bukan 10.
        </div>

        {/* Tolerance Callout Card */}
        <div
          style={{
            marginTop: 28,
            padding: "20px 24px",
            borderRadius: 20,
            background: "rgba(15, 23, 42, 0.85)",
            border: "1.5px solid rgba(52, 211, 153, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 18,
            transform: `scale(${interpolate(spotlightSpring, [0, 1], [0.9, 1])})`,
            opacity: spotlightSpring,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: "0.09em",
                color: "#6ee7b7",
              }}
            >
              BATAS MAKSIMAL TOLERANSI BPS
            </div>
            <div style={{ fontSize: 16, color: "#cbd5e1", marginTop: 4 }}>
              Skor &gt; 11 wajib dievaluasi &amp; disusun RTP tambahan
            </div>
          </div>
          <div
            style={{
              fontSize: 44,
              fontWeight: 900,
              color: "#34d399",
              padding: "6px 18px",
              borderRadius: 14,
              background: "rgba(52, 211, 153, 0.14)",
            }}
          >
            ≤ {BPS_MAX_RISK_TOLERANCE}
          </div>
        </div>
      </div>

      {/* Animated 5x5 Lookup Grid */}
      <div
        style={{
          padding: 24,
          borderRadius: 26,
          background: "rgba(15, 23, 42, 0.88)",
          border: "1px solid rgba(148, 163, 184, 0.24)",
          boxShadow: "0 25px 60px rgba(2, 6, 23, 0.65)",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: 10,
          }}
        >
          {Array.from({ length: 25 }, (_, index) => {
            const row = 5 - Math.floor(index / 5);
            const col = (index % 5) + 1;
            const score = BPS_RISK_MATRIX[row - 1][col - 1];
            const delay = (5 - row + col) * 3;
            const cellPop = spring({
              frame: frame - delay,
              fps,
              config: { damping: 12, stiffness: 150 },
            });
            const isSpotlight = row === 2 && col === 5;
            const withinTolerance = score <= BPS_MAX_RISK_TOLERANCE;
            const palette = scoreCellColor(score);

            return (
              <div
                key={`${row}-${col}`}
                style={{
                  height: 78,
                  borderRadius: 14,
                  background: palette.bg,
                  border: `${isSpotlight ? 3 : 1.5}px solid ${
                    isSpotlight ? "#ffffff" : palette.border
                  }`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `scale(${
                    interpolate(cellPop, [0, 1], [0.4, 1]) *
                    (isSpotlight ? 1 + spotlightSpring * 0.08 : 1)
                  })`,
                  opacity: cellPop,
                  boxShadow: isSpotlight
                    ? "0 0 28px rgba(244, 63, 94, 0.75)"
                    : withinTolerance && toleranceSweep > 0.6
                      ? "inset 0 0 12px rgba(52, 211, 153, 0.25)"
                      : "none",
                }}
              >
                <span
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    color: isSpotlight ? "#ffffff" : palette.text,
                    lineHeight: 1,
                  }}
                >
                  {score}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "rgba(226, 232, 240, 0.7)",
                    marginTop: 4,
                  }}
                >
                  K{row}·D{col}
                </span>
              </div>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 14,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 13,
            fontWeight: 700,
            color: "#94a3b8",
          }}
        >
          <span>↑ Level Kemungkinan (1–5)</span>
          <span>Level Dampak (1–5) →</span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function SceneRtpImpact() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const intro = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const morphProgress = spring({
    frame: frame - 36,
    fps,
    config: { damping: 16, stiffness: 85 },
  });

  const animatedScore = Math.round(interpolate(morphProgress, [0, 1], [19, 10]));
  const continuityPct = Math.round(interpolate(morphProgress, [0, 1], [28, 98]));
  const affectedCount = Math.round(interpolate(morphProgress, [0, 1], [40, 0]));

  const controls = [
    {
      title: "Konfirmasi Pengajar H-3",
      meta: "Deteksi dini kendala jadwal · Kemungkinan −1",
      badge: "10 Unit",
      delay: 22,
    },
    {
      title: "Pengajar Cadangan Siaga",
      meta: "Sesi pelatihan tetap berjalan · Dampak −2",
      badge: "35 Unit",
      delay: 42,
    },
    {
      title: "Verifikasi 2 Bukti Pemantauan",
      meta: "Log konfirmasi H-3 & presensi 40 peserta",
      badge: "Evidence ✓",
      delay: 62,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        padding: "52px 64px",
        display: "grid",
        gridTemplateColumns: "1fr 1.05fr",
        gap: 42,
        alignItems: "center",
      }}
    >
      {/* Left: Dynamic Score Drop & Mastery Gauge */}
      <div
        style={{
          padding: "32px",
          borderRadius: 28,
          background: "rgba(15, 23, 42, 0.9)",
          border: `1.5px solid ${
            animatedScore <= 11
              ? "rgba(52, 211, 153, 0.55)"
              : "rgba(251, 146, 60, 0.55)"
          }`,
          boxShadow: "0 28px 65px rgba(2, 6, 23, 0.65)",
          transform: `translateY(${interpolate(intro, [0, 1], [24, 0])}px)`,
          opacity: intro,
        }}
      >
        <div
          style={{
            fontSize: 14,
            fontWeight: 800,
            letterSpacing: "0.1em",
            color: animatedScore <= 11 ? "#34d399" : "#fb923c",
          }}
        >
          BAB 03 · TRANSFORMASI INHEREN → RESIDUAL
        </div>

        <div
          style={{
            marginTop: 20,
            display: "flex",
            alignItems: "baseline",
            gap: 20,
          }}
        >
          <div
            style={{
              fontSize: 92,
              fontWeight: 900,
              lineHeight: 1,
              color: animatedScore <= 11 ? "#34d399" : "#fb923c",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {animatedScore}
          </div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#f8fafc" }}>
              {animatedScore <= 11 ? "Level Rendah (≤ 11)" : "Level Tinggi (> 11)"}
            </div>
            <div style={{ fontSize: 16, color: "#94a3b8", marginTop: 4 }}>
              Dari skor awal 19 turun masuk batas toleransi BPS
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 26,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
          }}
        >
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 16,
              background: "rgba(30, 41, 59, 0.7)",
            }}
          >
            <div style={{ fontSize: 13, color: "#94a3b8" }}>
              Keberlangsungan Kelas
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 900,
                color: "#38bdf8",
                marginTop: 4,
              }}
            >
              {continuityPct}%
            </div>
          </div>
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 16,
              background: "rgba(30, 41, 59, 0.7)",
            }}
          >
            <div style={{ fontSize: 13, color: "#94a3b8" }}>
              Peserta Terdampak
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 900,
                color: affectedCount === 0 ? "#34d399" : "#fb923c",
                marginTop: 4,
              }}
            >
              {affectedCount}/40
            </div>
          </div>
        </div>
      </div>

      {/* Right: Spring-Animated RTP Stack */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            fontSize: 34,
            fontWeight: 900,
            color: "#f8fafc",
            lineHeight: 1.15,
            marginBottom: 6,
          }}
        >
          RTP Spesifik + Evidence Terukur
        </div>
        {controls.map((item) => {
          const cardPop = spring({
            frame: frame - item.delay,
            fps,
            config: { damping: 13, stiffness: 135 },
          });
          return (
            <div
              key={item.title}
              style={{
                padding: "20px 24px",
                borderRadius: 20,
                background: "rgba(15, 23, 42, 0.85)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                transform: `translateX(${interpolate(cardPop, [0, 1], [40, 0])}px)`,
                opacity: cardPop,
              }}
            >
              <div>
                <div style={{ fontSize: 21, fontWeight: 800, color: "#f8fafc" }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 15, color: "#94a3b8", marginTop: 4 }}>
                  {item.meta}
                </div>
              </div>
              <div
                style={{
                  padding: "8px 14px",
                  borderRadius: 999,
                  background: "rgba(52, 211, 153, 0.16)",
                  border: "1px solid rgba(52, 211, 153, 0.45)",
                  color: "#6ee7b7",
                  fontSize: 14,
                  fontWeight: 800,
                  whiteSpace: "nowrap",
                }}
              >
                {item.badge}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

export function AcademyShowcaseComposition() {
  const frame = useCurrentFrame();
  const glowShift = interpolate(frame, [0, TOTAL_FRAMES], [0, 360]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#050b16",
        backgroundImage: `
          radial-gradient(circle at ${30 + Math.sin(glowShift * 0.02) * 18}% 25%, rgba(56, 189, 248, 0.19), transparent 48%),
          radial-gradient(circle at ${72 + Math.cos(glowShift * 0.02) * 15}% 75%, rgba(16, 185, 129, 0.16), transparent 48%),
          linear-gradient(180deg, #060d1c 0%, #091326 100%)
        `,
        fontFamily:
          'var(--mantine-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)',
        overflow: "hidden",
      }}
    >
      {/* Subtle Blueprint Grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.06) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      <Sequence from={0} durationInFrames={180}>
        <SceneRiskChain />
      </Sequence>
      <Sequence from={180} durationInFrames={180}>
        <SceneBpsMatrix />
      </Sequence>
      <Sequence from={360} durationInFrames={180}>
        <SceneRtpImpact />
      </Sequence>
    </AbsoluteFill>
  );
}

export default function AcademyRemotionShowcase({
  autoPlay = true,
}: {
  autoPlay?: boolean;
}) {
  const playerRef = useRef<PlayerRef>(null);
  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(autoPlay);

  const jumpToChapter = useCallback((index: number, startFrame: number) => {
    setActiveChapter(index);
    playerRef.current?.seekTo(startFrame);
    playerRef.current?.play();
    setIsPlaying(true);
  }, []);

  const togglePlay = useCallback(() => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pause();
      setIsPlaying(false);
    } else {
      playerRef.current.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          position: "relative",
          borderRadius: 18,
          overflow: "hidden",
          border: "1px solid rgba(148, 163, 184, 0.22)",
          background: "#050b16",
          boxShadow: "0 20px 50px -18px rgba(2, 6, 23, 0.55)",
        }}
      >
        <Player
          ref={playerRef}
          component={AcademyShowcaseComposition}
          durationInFrames={TOTAL_FRAMES}
          compositionWidth={1280}
          compositionHeight={720}
          fps={FPS}
          style={{ width: "100%", aspectRatio: "16 / 9", display: "block" }}
          autoPlay={autoPlay}
          loop
          controls={false}
          acknowledgeRemotionLicense
        />

        {/* Top-Right Remotion Badge */}
        <div
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 11px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.78)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(56, 189, 248, 0.35)",
            color: "#e2e8f0",
            fontSize: 11,
            fontWeight: 700,
            pointerEvents: "none",
          }}
        >
          <IconSparkles size={13} color="#38bdf8" />
          <span>Remotion 60fps Motion Reel</span>
        </div>
      </div>

      {/* Interactive Chapter Switcher & Playback Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", flex: 1 }}>
          {CHAPTERS.map((chapter, idx) => {
            const active = activeChapter === idx;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => jumpToChapter(idx, chapter.startFrame)}
                style={{
                  padding: "7px 13px",
                  borderRadius: 999,
                  border: active
                    ? "1px solid var(--mantine-color-blue-5)"
                    : "1px solid var(--mantine-color-default-border)",
                  background: active
                    ? "var(--mantine-color-blue-light)"
                    : "var(--mantine-color-body)",
                  color: active
                    ? "var(--mantine-color-blue-light-color)"
                    : "var(--mantine-color-text)",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 150ms ease",
                }}
              >
                {chapter.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Jeda video Remotion" : "Putar video Remotion"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 14px",
            borderRadius: 999,
            border: "1px solid var(--mantine-color-default-border)",
            background: "var(--mantine-color-body)",
            color: "var(--mantine-color-text)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {isPlaying ? <IconPlayerPause size={14} /> : <IconPlayerPlay size={14} />}
          <span>{isPlaying ? "Jeda" : "Putar"}</span>
        </button>
      </div>
    </div>
  );
}

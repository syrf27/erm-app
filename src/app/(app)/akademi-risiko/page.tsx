"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Group, Progress, Stack, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconCube,
  IconDeviceGamepad2,
  IconMovie,
  IconPlayerPlay,
  IconServerBolt,
  IconShieldCheck,
  IconSparkles,
} from "@tabler/icons-react";
import {
  academyLessons,
  type LessonInteraction,
} from "@/lib/akademi-risiko/curriculum";
import { bpsRiskLevel, bpsRiskScore } from "@/lib/akademi-risiko/bps-risk-matrix";
import type { SelectedMatrixCell } from "@/components/akademi-risiko/academy-hero-scene";
import styles from "./akademi-hub.module.css";

const AcademyHeroScene = dynamic(
  () => import("@/components/akademi-risiko/academy-hero-scene"),
  {
    ssr: false,
    loading: () => (
      <div className={styles.canvasFallback}>
        Memuat Matriks 3D Interaktif (Three.js)...
      </div>
    ),
  }
);

const AcademyRemotionShowcase = dynamic(
  () => import("@/components/akademi-risiko/academy-remotion-showcase"),
  {
    ssr: false,
    loading: () => (
      <div
        className={styles.canvasFallback}
        style={{
          minHeight: 280,
          borderRadius: 18,
          background: "#050b16",
        }}
      >
        Menyiapkan Studio Motion Remotion 60fps...
      </div>
    ),
  }
);

const INTERACTION_LABELS: Record<LessonInteraction, string> = {
  "goal-map": "Kanvas Peta Sasaran",
  "risk-chain": "Rantai Sebab-Akibat",
  "principle-match": "Simulasi Prinsip ISO",
  "role-map": "Arsitektur Tiga Lini",
  "cycle-map": "Siklus 7 Tahap MR",
  dilemma: "Dilema Keputusan",
  context: "Studio Lingkup & Konteks",
  identification: "Identifikasi Terstruktur",
  matrix: "Matriks Lookup 5×5",
  appetite: "Uji Selera & Toleransi",
  rtp: "Perancang RTP & PIC",
  monitoring: "Audit Evidence",
  integrated: "Studi Kasus Terpadu",
};

type FilterType = "ALL" | "Dasar" | "Praktik Terbimbing" | "UNFINISHED";

export default function AkademiRisikoPage() {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)") ?? false;
  const [shieldActive, setShieldActive] = useState(false);
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [questStep, setQuestStep] = useState<number>(0);
  const [lmsStep, setLmsStep] = useState<number>(0);

  const initialScore = bpsRiskScore(4, 4);
  const [selectedCell, setSelectedCell] = useState<SelectedMatrixCell>({
    likelihood: 4,
    impact: 4,
    score: initialScore,
    effectiveScore: initialScore,
    level: bpsRiskLevel(initialScore),
  });

  useEffect(() => {
    try {
      const done: Record<string, boolean> = {};
      for (const lesson of academyLessons) {
        const raw = localStorage.getItem(`akademi-risiko:${lesson.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { completed?: boolean };
          if (parsed.completed) done[lesson.id] = true;
        }
      }
      const rawQuest = localStorage.getItem("akademi-risiko:risk-quest-pengajar");
      if (rawQuest) {
        const parsedQuest = JSON.parse(rawQuest) as {
          step?: number;
          reportGenerated?: boolean;
        };
        setQuestStep(parsedQuest.step ?? 0);
        if (parsedQuest.reportGenerated) done["risk-quest-pengajar"] = true;
      }
      const rawLms = localStorage.getItem("akademi-risiko:bagaimana-risiko-terjadi");
      if (rawLms) {
        const parsedLms = JSON.parse(rawLms) as {
          step?: number;
          retestRun?: boolean;
        };
        setLmsStep(parsedLms.step ?? 0);
        if ((parsedLms.step ?? 0) >= 8 || parsedLms.retestRun) {
          done["bagaimana-risiko-terjadi"] = true;
        }
      }
      setCompletedIds(done);
    } catch {
      /* penyimpanan lokal bersifat opsional */
    }
  }, []);

  const displayedEffectiveScore = useMemo(() => {
    if (!shieldActive) return selectedCell.score;
    if (selectedCell.score <= 11) return selectedCell.score;
    return Math.max(4, Math.round(11 - (25 - selectedCell.score) * 0.25));
  }, [selectedCell.score, shieldActive]);

  const totalItems = academyLessons.length + 2;
  const completedCount = Object.keys(completedIds).length;
  const completionPct = Math.round((completedCount / totalItems) * 100);

  const nextRecommendedHref = useMemo(() => {
    if (!completedIds["risk-quest-pengajar"]) {
      return "/akademi-risiko/belajar/risk-quest-pengajar";
    }
    const nextLesson = academyLessons.find((l) => !completedIds[l.id]);
    if (nextLesson) return `/akademi-risiko/belajar/${nextLesson.id}`;
    return "/akademi-risiko/belajar/bagaimana-risiko-terjadi";
  }, [completedIds]);

  const filteredLessons = useMemo(() => {
    return academyLessons.filter((lesson) => {
      if (filter === "Dasar") return lesson.track === "Dasar";
      if (filter === "Praktik Terbimbing") return lesson.track === "Praktik Terbimbing";
      if (filter === "UNFINISHED") return !completedIds[lesson.id];
      return true;
    });
  }, [completedIds, filter]);

  return (
    <main className={styles.page}>
      {/* 1. VIRAL SPLIT-BENTO 3D HERO */}
      <section className={styles.hero} aria-label="Pengantar Akademi Risiko 3D">
        <div className={styles.heroCopy}>
          <div>
            <div className={styles.eyebrowPill}>
              <span className={styles.pulseDot} aria-hidden />
              <span>AKADEMI RISIKO · THREE.JS 3D &amp; REMOTION STUDIO</span>
            </div>

            <h1 className={styles.heroTitle}>
              Belajar manajemen risiko melalui{" "}
              <span className={styles.gradientText}>
                keputusan &amp; simulasi hidup.
              </span>
            </h1>

            <p className={styles.heroLead}>
              Kurikulum interaktif berbasis{" "}
              <strong>SE Sekretaris Utama BPS Nomor 2 Tahun 2026</strong>. Eksplorasi
              ruang kelas 3D, uji perisai toleransi matriks 5×5, dan tonton
              visualisasi gerak Remotion secara real-time. Seluruh skenario
              Pusdiklat adalah ilustrasi pembelajaran.
            </p>
          </div>

          <div className={styles.heroStats}>
            <div className={styles.statBox}>
              <strong>2 Simulasi</strong>
              <span>3D Risk Quest &amp; Lab LMS</span>
            </div>
            <div className={styles.statBox}>
              <strong>13 Modul</strong>
              <span>Dasar &amp; Praktik Terbimbing</span>
            </div>
            <div className={styles.statBox}>
              <strong>{completionPct}%</strong>
              <span>
                {completedCount}/{totalItems} Tuntas
              </span>
            </div>
          </div>

          <div className={styles.heroActions}>
            <Link
              href="/akademi-risiko/belajar/risk-quest-pengajar"
              className={styles.primaryCta}
            >
              <IconDeviceGamepad2 size={19} />
              <span>
                {questStep > 0
                  ? `Lanjutkan Risk Quest 3D (Langkah ${questStep + 1}/10)`
                  : "Mainkan Risk Quest 3D"}
              </span>
              <IconArrowRight size={17} />
            </Link>

            <Link href={nextRecommendedHref} className={styles.secondaryCta}>
              <IconSparkles size={17} />
              <span>Rekomendasi Berikutnya</span>
            </Link>
          </div>
        </div>

        {/* Interactive Three.js 3D Volumetric BPS Matrix */}
        <div className={styles.heroStage}>
          <div className={styles.stageTopBar}>
            <span className={styles.stageBadge}>
              <IconCube
                size={13}
                style={{ verticalAlign: "-2px", marginRight: 5 }}
              />
              Klik pilar 3D Matriks 5×5 BPS
            </span>

            <button
              type="button"
              className={styles.shieldToggle}
              data-active={shieldActive || undefined}
              onClick={() => setShieldActive((prev) => !prev)}
            >
              <IconShieldCheck size={14} />
              <span>
                {shieldActive
                  ? "Perisai RTP Aktif (≤ 11)"
                  : "Aktifkan Perisai Toleransi BPS"}
              </span>
            </button>
          </div>

          <AcademyHeroScene
            shieldActive={shieldActive}
            reducedMotion={reducedMotion}
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
          />

          <div className={styles.stageBottomHud}>
            <div>
              <small>SEL MATRIKS TERPILIH (BUKAN PERKALIAN)</small>
              <strong>
                Kemungkinan {selectedCell.likelihood} · Dampak{" "}
                {selectedCell.impact} → {bpsRiskLevel(displayedEffectiveScore)}
              </strong>
            </div>
            <span className={styles.hudScorePill}>
              Skor {displayedEffectiveScore}
              {shieldActive && displayedEffectiveScore !== selectedCell.score
                ? ` (dari ${selectedCell.score})`
                : ""}
            </span>
          </div>
        </div>
      </section>

      {/* 2. BENTO ROW: REMOTION 60FPS MOTION REEL + DUAL INTERACTIVE SIMULATIONS */}
      <section className={styles.bentoGrid} aria-label="Studio Animasi dan Simulasi">
        <div className={styles.bentoCard}>
          <div>
            <Group justify="space-between" align="center" mb={6}>
              <Badge
                variant="light"
                color="cyan"
                leftSection={<IconMovie size={13} />}
              >
                REMOTION MOTION GRAPHICS
              </Badge>
              <Text size="xs" c="dimmed" fw={700}>
                60 FPS · 3 Bab Interaktif
              </Text>
            </Group>
            <Title order={2} size="h3">
              Visualisasi Konsep Inti Manajemen Risiko BPS
            </Title>
            <Text size="sm" c="dimmed" mt={4}>
              Pilih bab di bawah pemutar untuk melompat langsung ke animasi rantai
              risiko, lookup matriks 5×5, atau efek penurunan risiko residual.
            </Text>
          </div>

          <AcademyRemotionShowcase autoPlay={!reducedMotion} />
        </div>

        <div className={styles.simStack}>
          {/* Flagship 3D Simulation */}
          <div className={`${styles.simCard} ${styles.simCardAccent}`}>
            <div>
              <Group justify="space-between" mb="xs">
                <Badge color="blue" variant="filled">
                  SIMULASI 3D UTAMA · THREE.JS + REMOTION
                </Badge>
                {completedIds["risk-quest-pengajar"] && (
                  <Badge
                    color="teal"
                    variant="light"
                    leftSection={<IconCheck size={12} />}
                  >
                    Tuntas
                  </Badge>
                )}
              </Group>
              <Title order={3} size="h4">
                Risk Quest: Pengajar Berhalangan
              </Title>
              <Text size="sm" c="dimmed" mt={6}>
                Masuki ruang kelas 3D isometrik, deteksi sinyal risiko di podium,
                alokasikan 60 unit anggaran RTP, lalu tonton laporan eksekutifnya
                dalam bentuk video Remotion.
              </Text>
            </div>

            <div>
              <Group justify="space-between" mb={6}>
                <Text size="xs" c="dimmed" fw={600}>
                  Progres misi: Langkah {questStep + 1} dari 10
                </Text>
                <Text size="xs" fw={700} c="blue">
                  ±12 menit
                </Text>
              </Group>
              <Progress
                value={Math.round(((questStep + 1) / 10) * 100)}
                size="sm"
                radius="xl"
                mb="sm"
              />
              <Button
                component={Link}
                href="/akademi-risiko/belajar/risk-quest-pengajar"
                fullWidth
                radius="md"
                leftSection={<IconPlayerPlay size={16} />}
                rightSection={<IconArrowRight size={16} />}
              >
                Buka Ruang Simulasi 3D
              </Button>
            </div>
          </div>

          {/* Bonus System Simulation Lab */}
          <div className={`${styles.simCard} ${styles.simCardLab}`}>
            <div>
              <Group justify="space-between" mb="xs">
                <Badge
                  color="grape"
                  variant="light"
                  leftSection={<IconServerBolt size={12} />}
                >
                  LAB SIMULASI SISTEM · 9 LANGKAH
                </Badge>
                {completedIds["bagaimana-risiko-terjadi"] && (
                  <Badge
                    color="teal"
                    variant="light"
                    leftSection={<IconCheck size={12} />}
                  >
                    Tuntas
                  </Badge>
                )}
              </Group>
              <Title order={3} size="h4">
                Lab Ketahanan: Lonjakan Traffic Server LMS
              </Title>
              <Text size="sm" c="dimmed" mt={6}>
                Uji bagaimana 1.200 peserta serentak membebani server pelatihan,
                pilih kombinasi load testing, kapasitas, &amp; failover dalam batas
                anggaran 75 unit, lalu uji ulang lonjakan.
              </Text>
            </div>

            <Group justify="space-between" align="center">
              <Text size="xs" c="dimmed" fw={600}>
                {lmsStep > 0
                  ? `Tersimpan di Langkah ${lmsStep + 1}/9`
                  : "Simulasi aliran jaringan real-time"}
              </Text>
              <Button
                component={Link}
                href="/akademi-risiko/belajar/bagaimana-risiko-terjadi"
                variant="light"
                color="grape"
                radius="md"
                rightSection={<IconArrowRight size={16} />}
              >
                Jalankan Lab LMS
              </Button>
            </Group>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE CURRICULUM EXPLORER */}
      <section style={{ marginTop: 8 }} aria-label="Kurikulum Modul Akademi Risiko">
        <div className={styles.curriculumHeader}>
          <div>
            <Text c="blue" fw={800} size="xs" style={{ letterSpacing: "0.12em" }}>
              KURIKULUM TERSTRUKTUR · SE SESTAMA BPS NO. 2/2026
            </Text>
            <Title order={2} mt={4}>
              13 Modul Pembelajaran Interaktif
            </Title>
          </div>

          <div className={styles.filterRow} role="tablist" aria-label="Filter jalur modul">
            {(
              [
                ["ALL", `Semua (${academyLessons.length})`],
                ["Dasar", "Jalur Dasar (6)"],
                ["Praktik Terbimbing", "Praktik Terbimbing (7)"],
                ["UNFINISHED", "Belum Selesai"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={styles.filterBtn}
                data-active={filter === key || undefined}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.moduleGrid} style={{ marginTop: 18 }}>
          {filteredLessons.map((lesson) => {
            const isDone = Boolean(completedIds[lesson.id]);
            return (
              <Link
                key={lesson.id}
                href={`/akademi-risiko/belajar/${lesson.id}`}
                className={styles.moduleCard}
                data-completed={isDone || undefined}
              >
                <Stack gap="xs">
                  <Group justify="space-between" align="center">
                    <Group gap="xs">
                      <div
                        className={styles.moduleNumber}
                        data-track={lesson.track}
                      >
                        {String(lesson.number).padStart(2, "0")}
                      </div>
                      <Badge
                        variant="light"
                        color={lesson.track === "Dasar" ? "blue" : "grape"}
                        size="sm"
                      >
                        {lesson.track}
                      </Badge>
                    </Group>

                    {isDone ? (
                      <Badge
                        color="teal"
                        variant="light"
                        size="sm"
                        leftSection={<IconCheck size={11} />}
                      >
                        Selesai
                      </Badge>
                    ) : (
                      <Group gap={4} c="dimmed">
                        <IconClock size={13} />
                        <Text size="xs" fw={600}>
                          ±{lesson.duration}m
                        </Text>
                      </Group>
                    )}
                  </Group>

                  <Title order={3} size="h4" mt={4}>
                    {lesson.title}
                  </Title>

                  <Text size="sm" c="dimmed" style={{ lineHeight: 1.55 }}>
                    {lesson.summary}
                  </Text>
                </Stack>

                <div>
                  <Group justify="space-between" align="center" pt="xs">
                    <Badge variant="outline" color="gray" size="xs">
                      {INTERACTION_LABELS[lesson.interaction]}
                    </Badge>
                    <Group gap={4} c="blue">
                      <Text size="xs" fw={800}>
                        {isDone ? "Ulangi" : "Mulai"}
                      </Text>
                      <IconArrowRight size={14} />
                    </Group>
                  </Group>
                  <Text size="xs" c="dimmed" mt={6} lineClamp={1}>
                    Rujukan: {lesson.traceability.source}
                  </Text>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}

"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Badge, Button, Collapse, Divider, Group, Loader, Paper, Stack, Text } from "@mantine/core";
import { AiFormattedText } from "@/components/ai-formatted-text";
import type { DecisionItem } from "@/lib/leadership-briefing";

type Briefing = {
  year: number;
  generatedAt: string;
  insight: {
    text: string;
    generatedAt: string;
    sourceCheckedAt: string;
    dataAsOf: string | null;
    stale: boolean;
  } | null;
  appetite: number | null;
  tolerance: number;
  coverage: { total: number; assessed: number; unassessed: number; unreadableDates: number; aboveAppetite: number | null; aboveTolerance: number; withoutPlan: number; reviewedOutcomes: number };
  decisions: DecisionItem[];
};

const formatDate = (value: string) => `${new Date(value).toLocaleString("id-ID", {
  timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short",
})} WIB`;

const evidenceText: Record<DecisionItem["evidence"], string> = {
  "belum-ada": "Bukti belum tersedia",
  "perlu-verifikasi": "Bukti tersedia, perlu diperiksa",
  "ditelaah-ai": "Bukti telah ditelaah AI; perlu verifikasi manusia",
  "tidak-relevan": "Belum ada hasil pemantauan",
};
const monitoringText: Record<string, string> = {
  DRAFT: "draf", SUBMITTED: "menunggu verifikasi", RETURNED: "dikembalikan", FINAL: "final",
};

function Decision({ item }: { item: DecisionItem }) {
  return <div>
    <Group gap="xs" align="flex-start" mb={4}>
      <Badge color={item.priority === "segera" ? "red" : "orange"} variant="light" size="sm">{item.priority === "segera" ? "Perlu keputusan" : "Perlu perhatian"}</Badge>
      <Text size="xs" c="dimmed">Risiko #{item.riskId}{item.residual != null ? ` · Residual awal ${item.residual}` : ""}{item.latestScore != null ? ` · Pemantauan final ${item.latestScore}` : ""}</Text>
    </Group>
    <Text size="sm" fw={700}>{item.risk}</Text>
    {item.objective && <Text size="xs" c="dimmed" mt={2}>Sasaran: {item.objective}</Text>}
    {item.impact && <Text size="xs" c="dimmed" mt={2}>Dampak yang dicatat: {item.impact}</Text>}
    <Text size="sm" mt={6}>{item.reason}</Text>
    <Text size="sm" fw={600} mt={4}>Tindak lanjut: {item.proposedAction}</Text>
    <Text size="xs" c="dimmed" mt={4}>
      {`RTP: ${item.hasPlan ? "tercatat" : "belum ada"} · `}
      {item.monitoringStatus ? `Pemantauan: ${monitoringText[item.monitoringStatus] ?? item.monitoringStatus.toLowerCase()} · ` : "Pemantauan: belum ada · "}
      {item.hasPlan ? `Penanggung jawab: ${item.owner || "belum tercatat"} · ` : ""}
      {item.targetOutput ? `Target output: ${item.targetOutput} · ` : ""}
      {item.targetDate ? `Target: ${item.targetDate} · ` : ""}
      {evidenceText[item.evidence]}
    </Text>
    <Button component={Link} href={item.sourceHref} variant="subtle" size="compact-sm" mt={6} aria-label={`Buka sumber risiko ${item.riskId}`}>Buka risiko sumber #{item.riskId}</Button>
    {item.evidenceReview && <details><summary style={{ cursor: "pointer" }}>Lihat telaah bukti AI</summary><div style={{ paddingTop: 8 }}><AiFormattedText text={item.evidenceReview} /></div></details>}
  </div>;
}

export function RiskIntelligenceSummary({ year, compact = false }: { year: number; compact?: boolean }) {
  const [data, setData] = useState<Briefing | null>(null);
  const [error, setError] = useState("");
  const [updateError, setUpdateError] = useState("");
  const [updateNotice, setUpdateNotice] = useState("");
  const [briefLoading, setBriefLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/risk-intelligence?tahun=${year}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Gagal memuat insight (${response.status})`);
        return response.json();
      })
      .then(setData)
      .catch((cause) => { if (cause?.name !== "AbortError") setError(cause?.message || "Gagal memuat insight"); });
    return () => controller.abort();
  }, [year]);

  const generateSummary = async () => {
    setUpdateError("");
    setUpdateNotice("");
    setBriefLoading(true);
    try {
      const response = await fetch("/api/risk-intelligence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "summary", year }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Insight belum dapat diperbarui.");
      setData(result);
      setUpdateNotice(result.reused ? "Data belum berubah. Insight tersimpan masih sesuai; AI tidak dipanggil ulang." : "Insight terbaru berhasil disimpan.");
    } catch (cause) { setUpdateError(cause instanceof Error ? cause.message : "Insight belum dapat diperbarui. Silakan coba lagi."); }
    finally { setBriefLoading(false); }
  };

  if (compact) {
    const leading = data?.decisions[0];
    return <Paper withBorder radius="md" p="lg" aria-label="Sorotan insight risiko">
      <Group justify="space-between" align="flex-start" gap="md">
        <div>
          <Text fw={700}>Perlu perhatian pimpinan</Text>
          <Text size="xs" c="dimmed">Sorotan risiko dan keputusan · {year}</Text>
        </div>
          <Button component={Link} href="/briefing-pimpinan" variant="light" size="sm">Buka insight lengkap</Button>
      </Group>
      {error ? <Text size="sm" c="orange" mt="md">Sorotan belum dapat dimuat. Buka insight lengkap untuk mencoba kembali.</Text>
        : !data ? <Loader size="sm" mt="md" />
        : <>
          <Group gap="lg" mt="md" align="baseline">
            <Text size="sm"><Text span fw={800} fz="xl">{data.coverage.aboveTolerance}</Text> risiko di atas toleransi 11</Text>
            <Text size="sm" c={data.coverage.unassessed ? "orange" : "dimmed"}><Text span fw={700}>{data.coverage.unassessed}</Text> penilaian belum lengkap</Text>
            {data.coverage.unreadableDates > 0 && <Text size="sm" c="dimmed">{data.coverage.unreadableDates} tenggat perlu diperiksa</Text>}
          </Group>
          {leading ? <Group justify="space-between" align="center" gap="sm" mt="sm" style={{ borderTop: "1px solid var(--mantine-color-default-border)", paddingTop: 12 }}>
            <Text size="sm" style={{ minWidth: 0, flex: 1 }} lineClamp={1}><Text span fw={700}>#{leading.riskId}</Text> · {leading.risk}</Text>
            <Badge variant="light" color={leading.priority === "segera" ? "red" : "orange"} size="sm">{leading.priority === "segera" ? "Keputusan diperlukan" : "Perlu ditinjau"}</Badge>
          </Group> : <Text size="sm" c="dimmed" mt="sm">Belum ada keputusan mendesak dari data yang tersedia.</Text>}
          <Text size="xs" c="dimmed" mt="sm">{data.insight
            ? `Insight AI tersimpan · ${formatDate(data.insight.generatedAt)}${data.insight.stale ? " · Ada perubahan data; insight perlu diperbarui" : ""}`
            : "Insight AI belum dibuat. Buka insight lengkap untuk membuatnya."}</Text>
        </>}
    </Paper>;
  }

  return <Paper withBorder radius="md" p="lg" shadow="xs" aria-label="Insight risiko">
    <Group justify="space-between" align="flex-start" mb="md">
      <div>
        <Text fw={700}>Insight risiko</Text>
        <Text size="xs" c="dimmed">Risiko aktif tahun {year} · fakta dari register, RTP, dan pemantauan</Text>
      </div>
      {data && <Badge color={data.decisions.some((item) => item.priority === "segera") ? "red" : "blue"} variant="light">{data.decisions.length} hal perlu ditinjau</Badge>}
    </Group>
    {error ? <Alert color="orange">{error}</Alert> : !data ? <Loader size="sm" /> : <Stack gap="md">
      <section aria-label="Insight AI tersimpan" aria-busy={briefLoading}>
        <Group justify="space-between" gap="sm" mb="xs">
          <Text fw={600} size="sm">Insight AI</Text>
          <Button size="xs" variant="outline" loading={briefLoading} onClick={generateSummary}>
            {data.insight ? "Perbarui insight AI" : "Buat insight AI"}
          </Button>
        </Group>
        {data.insight ? <>
          <Text size="xs" c="dimmed">Terakhir dibuat: {formatDate(data.insight.generatedAt)}</Text>
          <Text size="xs" c="dimmed">Berdasarkan data yang dibaca: {formatDate(data.insight.sourceCheckedAt)}
            {data.insight.dataAsOf ? ` · Perubahan terakhir pada data sumber: ${formatDate(data.insight.dataAsOf)}` : " · Waktu perubahan sumber belum tersedia"}</Text>
          {data.insight.stale && <Alert color="yellow" mt="sm">Data sumber atau prioritas waktu telah berubah. Insight di bawah masih menggunakan data sebelumnya. Klik Perbarui insight AI untuk menyesuaikannya.</Alert>}
          <div style={{ marginTop: 12 }}><AiFormattedText text={data.insight.text} /></div>
        </> : <Text size="sm" c="dimmed">Belum ada insight AI tersimpan untuk tahun {year}. Klik Buat insight AI; hasilnya akan tersedia saat halaman dibuka kembali.</Text>}
        <Text size="xs" c="dimmed" mt="xs">AI hanya dipanggil lewat tombol ini jika data berubah atau belum ada hasil tersimpan. Telaah AI tetap memerlukan pertimbangan manusia.</Text>
        <div role="status" aria-live="polite">
          {briefLoading && <Text size="sm" mt="xs">Memeriksa data dan memperbarui insight. Hasil sebelumnya tetap ditampilkan.</Text>}
          {updateNotice && <Text size="sm" mt="xs">{updateNotice}</Text>}
        </div>
        {updateError && <Alert color="orange" mt="sm" role="alert">{updateError}</Alert>}
      </section>
      <Divider />
      <Text size="sm">
        {data.coverage.total} risiko aktif; {data.coverage.assessed} memiliki skor residual.
        {data.appetite == null ? " Selera risiko belum tercatat; prioritas sementara memakai toleransi BPS 11." : ` ${data.coverage.aboveAppetite} di atas selera risiko ${data.appetite}.`}
        {` ${data.coverage.aboveTolerance} di atas toleransi BPS 11.`}
      </Text>
      {data.appetite != null && data.appetite > data.tolerance && <Alert color="orange" title="Selera risiko perlu diperiksa">Nilai selera yang tersimpan ({data.appetite}) melebihi toleransi BPS {data.tolerance}. Prioritas keputusan tetap mengikuti batas {data.tolerance}.</Alert>}
      <Text size="xs" c="dimmed">Kelengkapan data: {data.coverage.unassessed} risiko belum memiliki skor residual; {data.coverage.withoutPlan} risiko di atas ambang yang digunakan belum memiliki RTP. Hasil pemantauan final yang dapat dibandingkan tersedia untuk {data.coverage.reviewedOutcomes} RTP.</Text>
      {data.coverage.unreadableDates > 0 && <Text size="xs" c="orange">{data.coverage.unreadableDates} target waktu RTP belum memakai tanggal lengkap; sinyal jatuh tempo untuk data tersebut perlu diperiksa manual.</Text>}
      {data.coverage.unassessed > 0 && <Alert color="yellow" title="Penilaian belum lengkap">{data.coverage.unassessed} risiko belum dapat diprioritaskan berdasarkan skor residual. <Button component={Link} href="/manajemen-risiko/risk-register" variant="subtle" size="compact-xs">Lengkapi evaluasi</Button></Alert>}
      {data.decisions.length ? <>
        <Stack gap="sm">
          {data.decisions.slice(0, 3).map((item, index) => <Fragment key={item.riskId}>{index > 0 && <Divider />}<Decision item={item} /></Fragment>)}
        </Stack>
        <Collapse in={expanded}>
          <Stack gap="sm" pt="sm">
            {data.decisions.slice(3, 20).map((item) => <Fragment key={item.riskId}><Divider /><Decision item={item} /></Fragment>)}
          </Stack>
          {data.decisions.length > 20 && <Text size="xs" c="dimmed" mt="sm">Menampilkan 20 dari {data.decisions.length} prioritas. Lihat register untuk daftar lengkap.</Text>}
        </Collapse>
      </> : <Text size="sm" c="dimmed">Belum ada keputusan mendesak dari data yang tersedia. Risiko tetap perlu dipantau; hasil pemantauan yang belum final belum membuktikan efektivitas RTP.</Text>}
      <Group gap="xs">
        {data.decisions.length > 3 && <Button variant="light" size="xs" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? "Tutup daftar" : "Lihat prioritas lain"}</Button>}
        <Button component={Link} href="/pemantauan-risiko" variant="subtle" size="xs">Buka pemantauan</Button>
      </Group>
      <Text size="xs" c="dimmed">Fakta operasional diperiksa {formatDate(data.generatedAt)} · Saran tidak mengubah status risiko atau persetujuan.</Text>
    </Stack>}
  </Paper>;
}

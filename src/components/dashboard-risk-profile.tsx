import { useState } from "react";
import { Box, Group, Paper, Progress, RingProgress, SimpleGrid, Stack, Text } from "@mantine/core";

type Count = { nama: string; count: number };
type Scores = { actualAvg: number | null; residualAvg: number | null; count: number };

const bands = [
  [1, 5.5, "#228be6"], [5.5, 11.5, "#40c057"], [11.5, 15.5, "#fab005"],
  [15.5, 19.5, "#fd7e14"], [19.5, 25, "#fa5252"],
] as const;

function point(score: number, radius: number) {
  const angle = Math.PI * (1 - (score - 1) / 24);
  return [120 + radius * Math.cos(angle), 110 - radius * Math.sin(angle)];
}

function Gauge({ score }: { score: number | null }) {
  const tip = score == null ? null : point(score, 82);
  return (
    <svg viewBox="0 0 240 132" width="100%" height="142" aria-hidden="true">
      {bands.map(([from, to, color]) => (
        <path key={from} d={`M ${point(from, 90)} A 90 90 0 0 1 ${point(to, 90)}`}
          fill="none" stroke={score == null ? "var(--mantine-color-default-border)" : color} strokeWidth="13" />
      ))}
      {tip && <g fill="currentColor"><path d={`M 117 111 L ${tip} L 123 111 Z`} /><circle cx="120" cy="110" r="5" /></g>}
      <g fontSize="10" fill="currentColor" textAnchor="middle"><text x="30" y="129">1</text><text x="210" y="129">25</text></g>
    </svg>
  );
}

type Segment = Count & { color: string };

function RiskLevelRing({ segments, total }: {
  segments: (Segment & { value: number })[];
  total: number;
}) {
  const [activeName, setActiveName] = useState<string | null>(null);
  const active = segments.find(row => row.nama === activeName && row.count > 0);
  const share = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "%";

  return (
    <RingProgress mx="auto" size={246} thickness={30} transitionDuration={180}
      styles={{ label: { pointerEvents: "none" } }}
      onPointerLeave={event => { if (event.pointerType === "mouse") setActiveName(null); }}
      sections={segments.filter(row => row.count > 0).map(row => ({
        value: row.value,
        color: row.color,
        tooltip: `${row.nama}: ${row.count} risiko (${share(row.value)})`,
        tabIndex: 0,
        role: "img",
        "aria-label": `${row.nama}, ${row.count} risiko (${share(row.value)})`,
        onPointerEnter: () => setActiveName(row.nama),
        onPointerDown: event => { if (event.pointerType === "touch") event.currentTarget.focus(); },
        onFocus: () => setActiveName(row.nama),
        onBlur: () => setActiveName(null),
        onKeyDown: event => { if (event.key === "Escape") setActiveName(null); },
      }))}
      label={<Stack gap={0} ta="center">
        <Text fw={700} fz={28} lh={1.2}>{active?.count ?? total}</Text>
        <Text size="sm">{active?.nama ?? "Total risiko"}</Text>
        {active && <Text size="xs" c="dimmed">{share(active.value)}</Text>}
      </Stack>}
    />
  );
}

function Composition({ title, rows, caption, chart }: {
  title: string; rows: Segment[]; caption: string; chart: "ring" | "bar";
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const segments = rows.map(row => ({ ...row, value: total ? row.count * 100 / total : 0 }));
  const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
  return (
    <Paper withBorder radius="md" p="lg">
      <Text component="h3" m={0} fw={700}>{title}</Text>
      <Text size="xs" c="dimmed" mb="md">{caption}</Text>
      {total === 0 ? <Text size="sm" c="dimmed">Belum ada data pada periode ini.</Text> : (
        <Stack gap="sm">
          {chart === "ring" ? (
            <RiskLevelRing segments={segments} total={total} />
          ) : (
            <>
              <Text size="sm"><Text span fw={700}>{total}</Text> evaluasi</Text>
              <Progress.Root size={24} radius="sm" aria-hidden="true">
                {segments.map(row => <Progress.Section key={row.nama} color={row.color} value={row.value} />)}
              </Progress.Root>
            </>
          )}
          {chart === "bar" && segments.map(row => (
            <Group key={row.nama} justify="space-between" wrap="nowrap" gap="xs">
              <Group gap={7} wrap="nowrap">
                <Box aria-hidden style={{ backgroundColor: row.color, width: 9, height: 9, borderRadius: 2, flexShrink: 0 }} />
                <Text size="sm">{row.nama}</Text>
              </Group>
              <Text size="sm" fw={600} style={{ whiteSpace: "nowrap" }}>{row.count} <Text span size="xs" c="dimmed">({percent.format(row.value / 100)})</Text></Text>
            </Group>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

const responseStyles: Record<string, [string, string]> = {
  menerima: ["Menerima", "#1c7ed6"], mengurangi: ["Mengurangi", "#087f8c"],
  menghindari: ["Menghindari", "#845ec2"], mentransfer: ["Mengalihkan", "#cf7925"],
  "Tidak terkategori": ["Belum ditentukan", "#868e96"],
};

export function DashboardRiskProfile({ scores, levels, responses }: {
  scores: Scores; levels: (Count & { color: string })[]; responses: Count[];
}) {
  const format = (score: number | null) => score?.toLocaleString("id-ID", { maximumFractionDigits: 2 }) ?? "—";
  return (
    <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
      <Paper withBorder radius="md" p="lg">
        <Text component="h3" m={0} fw={700}>Rata-rata skor residual</Text>
        <Text size="xs" c="dimmed">Dari {scores.count} risiko dengan kedua penilaian lengkap</Text>
        <Box mt="md"><Gauge score={scores.residualAvg} /></Box>
        <Text ta="center" fw={750} fz={30} lh={1.1}>{format(scores.residualAvg)} <Text span size="sm" c="dimmed">/ 25</Text></Text>
        <Text ta="center" size="sm" c="dimmed" mt={6}>Rata-rata skor aktual {format(scores.actualAvg)}</Text>
      </Paper>
      <Composition chart="ring" title="Tingkat risiko aktual" caption="Jumlah risiko per tingkat sebelum pengendalian" rows={levels} />
      <Composition chart="bar" title="Respons risiko" caption="Proporsi pilihan penanganan pada evaluasi risiko" rows={responses.map(row => {
        const [nama, color] = responseStyles[row.nama] ?? [row.nama, "#65748a"];
        return { ...row, nama, color };
      })} />
    </SimpleGrid>
  );
}

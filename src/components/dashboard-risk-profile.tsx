import { Box, Group, Paper, Progress, SimpleGrid, Stack, Text } from "@mantine/core";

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

function Distribution({ title, rows, caption }: { title: string; rows: (Count & { color: string })[]; caption: string }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <Paper withBorder radius="md" p="lg">
      <Text component="h3" mt={0} mb={0} fw={700}>{title}</Text>
      <Text size="xs" c="dimmed" mb="md">{caption}</Text>
      <Stack gap="xs">
        {total ? rows.map(({ nama, count, color }) => (
          <Box key={nama}>
            <Group justify="space-between" mb={3}>
              <Text size="sm">{nama}</Text><Text size="sm" fw={600}>{count}</Text>
            </Group>
            <Progress value={100 * count / total} color={color} size={5} aria-label={nama} />
          </Box>
        )) : <Text size="sm" c="dimmed">Belum ada data pada periode ini.</Text>}
      </Stack>
    </Paper>
  );
}

const responseLabels: Record<string, string> = {
  menerima: "Menerima", mengurangi: "Mengurangi", menghindari: "Menghindari",
  mentransfer: "Mengalihkan", "Tidak terkategori": "Belum ditentukan",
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
      <Distribution title="Tingkat risiko aktual" caption="Jumlah risiko per tingkat sebelum pengendalian" rows={levels} />
      <Distribution title="Respons risiko" caption="Pilihan penanganan pada evaluasi risiko" rows={responses.map(row => ({
        ...row, nama: responseLabels[row.nama] ?? row.nama, color: row.nama === "Tidak terkategori" ? "gray" : "blue",
      }))} />
    </SimpleGrid>
  );
}

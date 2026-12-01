"use client";

import Link from "next/link";
import { Button, Group, Stack, Text, Title } from "@mantine/core";
import { RiskIntelligenceSummary } from "@/components/risk-intelligence-summary";
import { useYear } from "@/lib/year-context";

export default function BriefingPimpinanPage() {
  const { tahunDari } = useYear();

  return <main style={{ maxWidth: 1180, margin: "0 auto", paddingBottom: 32 }}>
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start" gap="md">
        <div>
          <Title order={2}>Briefing Pimpinan</Title>
          <Text size="sm" c="dimmed">Prioritas keputusan, kondisi penanganan, dan bukti untuk periode risiko {tahunDari}.</Text>
        </div>
        <Button component={Link} href="/" variant="subtle" size="sm">Kembali ke dashboard</Button>
      </Group>
      <RiskIntelligenceSummary key={tahunDari} year={tahunDari} />
    </Stack>
  </main>;
}

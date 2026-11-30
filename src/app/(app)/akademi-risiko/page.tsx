"use client";

import Link from "next/link";
import { Badge, Button, Card, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconArrowRight, IconBook2, IconDeviceGamepad2, IconPlayerPlay } from "@tabler/icons-react";
import { academyLessons, academyTracks } from "@/lib/akademi-risiko/curriculum";

export default function AkademiRisikoPage() {
  return <main style={{ maxWidth: 1120, margin: "auto", padding: "12px 0 40px" }}>
    <Text c="blue" fw={800} size="xs" style={{ letterSpacing: ".15em" }}>AKADEMI RISIKO</Text>
    <Title mt="sm" mb="xs">Belajar manajemen risiko melalui keputusan</Title>
    <Text c="dimmed" maw={780}>Kurikulum interaktif berdasarkan Surat Edaran Sekretaris Utama BPS Nomor 2 Tahun 2026. Kasus Pusdiklat pada Akademi diberi label ilustrasi pembelajaran dan bukan data atau kejadian aktual.</Text>
    <Card withBorder radius="md" mt="xl" p="xl">
      <Group justify="space-between" align="center" gap="xl">
        <Group gap="lg" wrap="nowrap" align="flex-start">
          <IconDeviceGamepad2 size={36} color="var(--mantine-color-blue-filled)" aria-hidden />
          <div>
            <Text c="blue" fw={700} size="xs">SIMULASI UTAMA · DATA ILUSTRATIF</Text>
            <Title order={2} mt={4}>Risk Quest: Pengajar Berhalangan</Title>
            <Text mt="xs" c="dimmed" maw={680}>Masuki ruang pelatihan 3D, temukan risiko, pilih RTP dengan anggaran terbatas, lalu lihat dampak keputusanmu terhadap jadwal dan peserta.</Text>
          </div>
        </Group>
        <Button component={Link} href="/akademi-risiko/belajar/risk-quest-pengajar" leftSection={<IconPlayerPlay size={18} />} rightSection={<IconArrowRight size={18} />}>
          Mainkan simulasi
        </Button>
      </Group>
    </Card>
    {academyTracks.map((track) => <section key={track} style={{ marginTop: 38 }}><Group mb="md"><IconBook2 size={22} /><Title order={2}>{track === "Dasar" ? "Dasar: Mengenal Manajemen Risiko BPS" : "Praktik Terbimbing: Mengelola Risiko Kegiatan Pusdiklat"}</Title></Group><SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">{academyLessons.filter((lesson) => lesson.track === track).map((lesson) => <Card key={lesson.id} withBorder radius="lg" p="lg"><Stack gap="sm" h="100%"><Group justify="space-between"><Badge variant="light" color={track === "Dasar" ? "blue" : "grape"}>MODUL {lesson.number}</Badge><Text size="xs" c="dimmed">±{lesson.duration} menit</Text></Group><Title order={3} size="h4">{lesson.title}</Title><Text size="sm" c="dimmed" style={{ flex: 1 }}>{lesson.summary}</Text><Text size="xs" c="dimmed">Rujukan: {lesson.traceability.source}</Text><Button component={Link} href={`/akademi-risiko/belajar/${lesson.id}`} variant="light" rightSection={<IconArrowRight size={16} />}>Buka lesson</Button></Stack></Card>)}</SimpleGrid></section>)}
  </main>;
}

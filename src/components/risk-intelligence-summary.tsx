"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Badge, Button, Group, Loader, Paper, Stack, Text } from "@mantine/core";
import { AiFormattedText } from "@/components/ai-formatted-text";

type Signal = { riskId: number; risk: string; kind: string; severity: "high" | "medium"; reason: string };
type Response = { totalPlans: number; signals: Signal[]; summary: { high: number; medium: number } };

export function RiskIntelligenceSummary({ year }: { year: number }) {
  const [data, setData] = useState<Response | null>(null);
  const [error, setError] = useState("");
  const [brief, setBrief] = useState("");
  const [briefLoading, setBriefLoading] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setBrief("");
    fetch(`/api/risk-intelligence?tahun=${year}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error(`Gagal memuat peringatan (${response.status})`);
      return response.json();
    }).then(setData).catch((cause) => { if (cause?.name !== "AbortError") setError(cause?.message || "Gagal memuat peringatan"); });
    return () => controller.abort();
  }, [year]);
  return <Paper withBorder radius="md" p="lg" shadow="xs"><Group justify="space-between" mb="sm"><div><Text fw={700}>Risk Intelligence · Peringatan dini</Text><Text size="xs" c="dimmed">Sinyal dari target RTP dan pemantauan tahun {year}; keputusan tetap melalui verifikasi pengguna.</Text></div>{data && <Badge color={data.summary.high ? "red" : "green"}>{data.summary.high} prioritas tinggi</Badge>}</Group>
    {error ? <Alert color="orange">{error}</Alert> : !data ? <Loader size="sm" /> : <Stack gap="sm">{data.signals.slice(0, 5).map((signal, index) => <div key={`${signal.riskId}:${signal.kind}:${index}`}><Group gap="xs"><Badge size="xs" color={signal.severity === "high" ? "red" : "yellow"}>{signal.kind}</Badge><Text size="sm" fw={600} lineClamp={1}>{signal.risk}</Text></Group><Text size="xs" c="dimmed">{signal.reason}</Text></div>)}{!data.signals.length && <Text size="sm" c="dimmed">Belum ada sinyal dari {data.totalPlans} RTP yang terdata. Tanggal target bebas format yang tidak terbaca perlu ditinjau manual.</Text>}<Group><Button component={Link} href="/pemantauan-risiko" variant="light" size="xs">Buka pemantauan</Button><Button size="xs" variant="outline" disabled={!data.signals.length} loading={briefLoading} onClick={async () => {
      setBrief("");
      setBriefLoading(true);
      try { const response = await fetch("/api/risk-intelligence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "summary", year }) }); const result = await response.json(); setBrief(response.ok ? result.text : result.error || "Ringkasan tidak tersedia"); }
      catch { setBrief("Ringkasan tidak tersedia saat ini."); } finally { setBriefLoading(false); }
    }}>Buat ringkasan pimpinan</Button></Group>{brief && <Alert title="Ringkasan untuk ditinjau" color="blue"><AiFormattedText text={brief} /></Alert>}</Stack>}
  </Paper>;
}

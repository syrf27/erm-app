"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useList } from "@refinedev/core";
import {
  Title,
  Card,
  Table,
  Button,
  Group,
  Text,
  Textarea,
  Badge,
  Loader,
  Center,
  Stack,
  Alert,
  ScrollArea,
  Modal,
  Radio,
  Divider,
  TextInput,
  Select,
  ActionIcon,
  Tooltip,
  CopyButton,
  Paper,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconBell,
  IconAlertCircle,
  IconCheck,
  IconBrandWhatsapp,
  IconHistory,
  IconSearch,
  IconEye,
  IconRefresh,
  IconCopy,
  IconClock,
  IconUser,
  IconPhone,
  IconFilter,
} from "@tabler/icons-react";
import type { ManualWhatsAppRecipient, WhatsAppReminderPreview } from "@/lib/whatsapp-notification";

type ReminderLog = {
  id: number;
  channel: string;
  recipientName: string | null;
  recipientPhone: string | null;
  recipientSource: string | null;
  status: string;
  providerMessageId: string | null;
  error: string | null;
  sentBy: string | null;
  createdAt: string;
  rencanaPenanganan?: {
    id: number;
    identifikasiRisiko?: { risiko?: string | null } | null;
  } | null;
};

const reminderStatusMeta: Record<string, { label: string; color: string }> = {
  sent: { label: "Terkirim", color: "teal" },
  skipped: { label: "Dilewati", color: "yellow" },
  failed: { label: "Gagal", color: "red" },
};

const reminderChannelLabel = (channel: string) =>
  channel === "whatsapp" ? "WhatsApp" : "Notifikasi aplikasi";

const reminderSourceLabel = (source: string | null | undefined) => {
  if (source === "team") return "Tim Kerja";
  if (source === "user") return "Pengguna";
  if (source === "manual") return "Nomor manual";
  return source || "-";
};

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group align="flex-start" gap="sm" wrap="nowrap">
      <Text size="xs" c="dimmed" fw={600} style={{ width: 112, flexShrink: 0 }}>
        {label}
      </Text>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </Group>
  );
}

export default function NotificationCenterPage() {
  const { result, query } = useList({
    resource: "rencana-penanganan",
    pagination: { mode: "off" },
  });

  const [sendingAll, setSendingAll] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderIds, setReminderIds] = useState<number[]>([]);
  const [reminderChannel, setReminderChannel] = useState<"push" | "whatsapp">("push");
  const [previews, setPreviews] = useState<WhatsAppReminderPreview[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [manualNumbers, setManualNumbers] = useState("");
  const [previewedManualNumbers, setPreviewedManualNumbers] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<ReminderLog[]>([]);
  const [historyRtp, setHistoryRtp] = useState<{ id: number; risk: string } | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState<string | null>(null);
  const [historyChannel, setHistoryChannel] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<ReminderLog | null>(null);

  const rtpList = useMemo(() => result?.data ?? [], [result?.data]);

  // A risk is urgent / pending realisasi if realisasiOutput or realisasiWaktu is empty or null
  const pendingRealisationRtp = useMemo(() => {
    return rtpList.filter((r: any) => {
      const hasRealisasi = r.realisasiOutput && r.realisasiWaktu;
      return !hasRealisasi;
    });
  }, [rtpList]);

  const historyStats = useMemo(() => {
    return history.reduce(
      (acc, log) => {
        acc.total += 1;
        if (log.status === "sent") acc.sent += 1;
        else if (log.status === "skipped") acc.skipped += 1;
        else acc.failed += 1;
        return acc;
      },
      { total: 0, sent: 0, skipped: 0, failed: 0 }
    );
  }, [history]);

  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return history.filter((log) => {
      if (historyStatus && log.status !== historyStatus) return false;
      if (historyChannel && log.channel !== historyChannel) return false;
      if (!query) return true;
      const risk = log.rencanaPenanganan?.identifikasiRisiko?.risiko ?? "";
      return [risk, log.recipientName ?? "", log.recipientPhone ?? "", log.sentBy ?? "", log.error ?? ""].some(
        (value) => value.toLowerCase().includes(query)
      );
    });
  }, [history, historySearch, historyStatus, historyChannel]);

  const parseManualRecipients = (value: string): ManualWhatsAppRecipient[] =>
    value
      .split(/[\n,;]+/)
      .map((phone) => phone.trim())
      .filter(Boolean)
      .slice(0, 50)
      .map((phone, index) => ({ phone, name: `Penerima manual ${index + 1}` }));

  const loadReminderPreviews = async (ids: number[], manualValue: string) => {
    const manualRecipients = parseManualRecipients(manualValue);
    setPreviewLoading(true);
    try {
      const results = await Promise.all(ids.map(async (rtpId) => {
        const res = await fetch("/api/send-reminder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rtpId, channel: "preview", manualRecipients }),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result?.error || "Gagal mengambil nomor tujuan");
        return result.whatsapp as WhatsAppReminderPreview;
      }));
      setPreviews(results);
      setPreviewedManualNumbers(manualValue);
    } finally {
      setPreviewLoading(false);
    }
  };

  const openReminderModal = async (ids: number[]) => {
    setReminderIds(ids);
    setReminderChannel("push");
    setManualNumbers("");
    setPreviewedManualNumbers("");
    setPreviews([]);
    setReminderModalOpen(true);
    try {
      await loadReminderPreviews(ids, "");
    } catch (error: any) {
      setReminderModalOpen(false);
      notifications.show({
        title: "Gagal",
        message: error?.message || "Gagal mengambil informasi penerima",
        color: "red",
      });
    }
  };

  const sendReminder = async () => {
    try {
      setSending(true);
      const manualRecipients = reminderChannel === "whatsapp"
        ? parseManualRecipients(manualNumbers)
        : [];
      for (const rtpId of reminderIds) {
        const res = await fetch("/api/send-reminder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rtpId, channel: reminderChannel, manualRecipients }),
        });
        if (!res.ok) throw new Error("Gagal mengirim pengingat");
      }

      notifications.show({
        title: "Berhasil",
        message: `${reminderChannel === "whatsapp" ? "WhatsApp" : "Push notification"} berhasil dikirim untuk ${reminderIds.length} risiko.`,
        color: "green",
      });
      setReminderModalOpen(false);
    } catch (error: any) {
      notifications.show({
        title: "Gagal",
        message: error?.message || "Terjadi kesalahan saat mengirim pengingat",
        color: "red",
      });
    } finally {
      setSending(false);
    }
  };

  const sendAllReminders = async () => {
    if (pendingRealisationRtp.length === 0) return;
    setSendingAll(true);
    await openReminderModal(pendingRealisationRtp.map((r: any) => Number(r.id)));
    setSendingAll(false);
  };

  const handleReminderClick = (rtpId: number) => {
    void openReminderModal([rtpId]);
  };

  const openHistory = async (rtp?: { id: number; risk: string }) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryRtp(rtp ?? null);
    setHistoryError(null);
    setHistorySearch("");
    setHistoryStatus(null);
    setHistoryChannel(null);
    setSelectedLog(null);
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (rtp) params.set("rtpId", String(rtp.id));
      const response = await fetch(`/api/reminder-logs?${params.toString()}`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || "Gagal mengambil riwayat pengingat");
      setHistory(result.data ?? []);
    } catch (error: any) {
      setHistory([]);
      setHistoryError(error?.message || "Gagal mengambil riwayat pengingat");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleResend = (log: ReminderLog) => {
    const rtpId = log.rencanaPenanganan?.id;
    if (!rtpId) return;
    setSelectedLog(null);
    setHistoryOpen(false);
    void openReminderModal([rtpId]);
  };

  const resetHistoryFilters = () => {
    setHistorySearch("");
    setHistoryStatus(null);
    setHistoryChannel(null);
  };

  if (query.isPending) {
    return (
      <Center style={{ height: "60vh" }}>
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start" gap="sm">
        <div>
          <Title order={3}>Pusat Notifikasi &amp; Urgensi Risiko</Title>
          <Text size="sm" c="dimmed">
            Pantau dan ingatkan Tim Kerja yang belum merealisasikan rencana penanganan risikonya.
          </Text>
        </div>
        {pendingRealisationRtp.length > 0 && (
          <Group>
            <Button variant="light" leftSection={<IconHistory size={16} />} onClick={() => openHistory()}>
              Riwayat Pengingat
            </Button>
            <Button
              leftSection={<IconBell size={16} />}
              color="red"
              loading={sendingAll}
              onClick={sendAllReminders}
            >
              Ingatkan Semua ({pendingRealisationRtp.length})
            </Button>
          </Group>
        )}
        {pendingRealisationRtp.length === 0 && (
          <Button variant="light" leftSection={<IconHistory size={16} />} onClick={() => openHistory()}>
            Riwayat Pengingat
          </Button>
        )}
      </Group>

      {pendingRealisationRtp.length === 0 ? (
        <Card withBorder padding="xl" radius="md">
          <Stack align="center" gap="sm">
            <Center
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                backgroundColor: "light-dark(var(--mantine-color-teal-0), var(--mantine-color-teal-9))",
              }}
            >
              <IconCheck size={32} color="light-dark(var(--mantine-color-teal-7), var(--mantine-color-teal-2))" />
            </Center>
            <Text fw={500} size="lg">Semua Rencana Penanganan Selesai</Text>
            <Text size="sm" c="dimmed" ta="center" style={{ maxWidth: 450 }}>
              Semua risiko yang teridentifikasi telah memiliki realisasi penanganan yang lengkap. Tidak ada tindakan pengingat yang diperlukan untuk saat ini.
            </Text>
          </Stack>
        </Card>
      ) : (
        <>
          <Alert color="orange" icon={<IconAlertCircle size={18} />}>
            Terdapat {pendingRealisationRtp.length} Rencana Tindak Penanganan (RTP) yang belum merealisasikan laporannya. Anda dapat mengirimkan pengingat notifikasi ke seluruh anggota Tim Kerja yang bertanggung jawab.
          </Alert>

          <Card withBorder padding="0" radius="md" style={{ overflow: "hidden" }}>
            <ScrollArea type="auto" scrollbarSize={12} offsetScrollbars>
              <Table
                highlightOnHover
                verticalSpacing="md"
                horizontalSpacing="md"
                miw={1400}
                style={{ tableLayout: "fixed" }}
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th style={{ width: 60 }}>No</Table.Th>
                    <Table.Th style={{ width: 360 }}>Risiko</Table.Th>
                    <Table.Th style={{ width: 210 }}>Penanggung Jawab (Tim)</Table.Th>
                    <Table.Th style={{ width: 380 }}>Rencana Penanganan (RTP)</Table.Th>
                    <Table.Th style={{ width: 150 }}>Target Waktu</Table.Th>
                    <Table.Th style={{ width: 170 }}>Status</Table.Th>
                    <Table.Th style={{ width: 220 }} align="center">Aksi</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {pendingRealisationRtp.map((r: any, idx: number) => {
                    const riskName = r.identifikasiRisiko?.risiko || "-";
                    const teamName = r.penanggungJawab || r.identifikasiRisiko?.team?.nama || "Semua Tim";
                    const targetWaktu = r.targetWaktu || "-";

                    return (
                      <Table.Tr key={r.id}>
                        <Table.Td>{idx + 1}</Table.Td>
                        <Table.Td style={{ fontWeight: 500, whiteSpace: "normal", overflowWrap: "anywhere" }}>{riskName}</Table.Td>
                        <Table.Td style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
                          <Badge variant="light" color="blue">
                            {teamName}
                          </Badge>
                        </Table.Td>
                        <Table.Td style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>{r.rencanaTidakPenanganan || "-"}</Table.Td>
                        <Table.Td>{targetWaktu}</Table.Td>
                        <Table.Td>
                          <Badge variant="filled" color="orange">
                            Belum Realisasi
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Button.Group>
                            <Button
                              variant="light"
                              color="red"
                              size="xs"
                              leftSection={<IconBell size={14} />}
                              loading={previewLoading && reminderIds.includes(Number(r.id))}
                              onClick={() => handleReminderClick(Number(r.id))}
                            >
                              Ingatkan
                            </Button>
                            <Button
                              variant="light"
                              color="gray"
                              size="xs"
                              leftSection={<IconHistory size={14} />}
                              onClick={() => openHistory({ id: Number(r.id), risk: riskName })}
                            >
                              Riwayat
                            </Button>
                          </Button.Group>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          </Card>
        </>
      )}

      <Modal
        opened={reminderModalOpen}
        onClose={() => !sending && setReminderModalOpen(false)}
        title="Pilih cara mengingatkan"
        size="lg"
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            Pilih kanal pengingat. Untuk WhatsApp, periksa nomor tujuan sebelum pesan dikirim.
          </Text>
          <Radio.Group
            value={reminderChannel}
            onChange={(value) => setReminderChannel(value as "push" | "whatsapp")}
            label="Kirim melalui"
          >
            <Group mt="xs">
              <Radio value="push" label="Notifikasi aplikasi" />
              <Radio value="whatsapp" label="WhatsApp" />
            </Group>
          </Radio.Group>

          <Divider />
          <Text fw={600}>Nomor tujuan</Text>
          {reminderChannel === "whatsapp" && (
            <Stack gap="xs">
              <Textarea
                label="Nomor WhatsApp manual (opsional)"
                description="Masukkan satu atau beberapa nomor, pisahkan dengan baris baru, koma, atau titik koma. Jika diisi, nomor manual akan digunakan sebagai penerima pengganti nomor Tim Kerja."
                placeholder={"08123456789\n+6285123456789"}
                value={manualNumbers}
                onChange={(event) => setManualNumbers(event.currentTarget.value)}
                minRows={2}
              />
              <Group justify="flex-end">
                <Button
                  variant="light"
                  size="xs"
                  onClick={() => void loadReminderPreviews(reminderIds, manualNumbers).catch((error: any) => {
                    notifications.show({ title: "Nomor tidak valid", message: error?.message || "Periksa nomor WhatsApp manual.", color: "red" });
                  })}
                  loading={previewLoading}
                >
                  Periksa Nomor
                </Button>
              </Group>
              {manualNumbers !== previewedManualNumbers && manualNumbers.trim() && (
                <Text size="xs" c="orange">Klik “Periksa Nomor” untuk memperbarui pratinjau penerima.</Text>
              )}
            </Stack>
          )}
          {previewLoading ? (
            <Center py="md"><Loader size="sm" /></Center>
          ) : previews.length === 0 ? (
            <Alert color="orange">Tidak ada informasi penerima yang dapat ditampilkan.</Alert>
          ) : (
            <Stack gap="xs">
              {previews.map((preview) => (
                <Card key={preview.rtpId} withBorder padding="sm" radius="sm">
                  <Text size="sm" fw={600}>{preview.teamName}</Text>
                  <Text size="xs" c="dimmed" lineClamp={2}>{preview.risk}</Text>
                  {preview.recipients.length === 0 ? (
                    <Text size="sm" c="orange" mt={4}>Tim belum memiliki nomor WhatsApp.</Text>
                  ) : (
                    preview.recipients.map((recipient) => (
                      <Group key={`${preview.rtpId}-${recipient.id}`} gap="xs" mt={4}>
                        <IconBrandWhatsapp size={16} color="var(--mantine-color-green-7)" />
                        <Text size="sm">{recipient.name}: {recipient.whatsappNumber || "Nomor belum diisi"}</Text>
                      </Group>
                    ))
                  )}
                </Card>
              ))}
            </Stack>
          )}

          <Group justify="flex-end">
            <Button variant="default" onClick={() => setReminderModalOpen(false)} disabled={sending}>
              Batal
            </Button>
            <Button
              color={reminderChannel === "whatsapp" ? "green" : "blue"}
              leftSection={reminderChannel === "whatsapp" ? <IconBrandWhatsapp size={16} /> : <IconBell size={16} />}
              onClick={sendReminder}
              loading={sending}
              disabled={previewLoading || (reminderChannel === "whatsapp" && (
                manualNumbers !== previewedManualNumbers ||
                previews.every((p) => p.recipients.length === 0)
              ))}
            >
              Kirim Pengingat
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={
          <Group gap="xs">
            <IconHistory size={18} />
            <span>Riwayat Pengingat</span>
            <Badge variant="light" color="gray" size="sm">
              {historyRtp ? "Per risiko" : "Semua"}
            </Badge>
          </Group>
        }
        size="xl"
      >
        {historyLoading ? (
          <Center py="xl"><Loader size="sm" /></Center>
        ) : historyError ? (
          <Alert color="red" icon={<IconAlertCircle size={18} />} title="Gagal memuat riwayat">
            <Stack gap="xs">
              <Text size="sm">{historyError}</Text>
              <Group>
                <Button size="xs" variant="light" color="red" onClick={() => openHistory(historyRtp ?? undefined)}>
                  Coba lagi
                </Button>
              </Group>
            </Stack>
          </Alert>
        ) : history.length === 0 ? (
          <Card withBorder radius="md" padding="xl">
            <Stack align="center" gap="xs">
              <IconHistory size={32} color="var(--mantine-color-gray-5)" />
              <Text fw={500}>Belum ada riwayat pengingat</Text>
              <Text size="sm" c="dimmed" ta="center" style={{ maxWidth: 380 }}>
                {historyRtp
                  ? "Risiko ini belum pernah dikirimi pengingat."
                  : "Pengingat yang Anda kirim akan muncul di sini."}
              </Text>
              {historyRtp && (
                <Button variant="light" size="xs" onClick={() => openHistory()}>
                  Lihat semua riwayat
                </Button>
              )}
            </Stack>
          </Card>
        ) : (
          <Stack gap="md">
            {historyRtp && (
              <Group justify="space-between" gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed" lineClamp={2}>Risiko: {historyRtp.risk}</Text>
                <Button variant="subtle" size="xs" onClick={() => openHistory()}>
                  Tampilkan semua risiko
                </Button>
              </Group>
            )}

            <Group gap="xs" wrap="wrap">
              <Badge variant="light" color="gray">Total {historyStats.total}</Badge>
              <Badge variant="light" color="teal">Terkirim {historyStats.sent}</Badge>
              <Badge variant="light" color="yellow">Dilewati {historyStats.skipped}</Badge>
              <Badge variant="light" color="red">Gagal {historyStats.failed}</Badge>
            </Group>

            <Group gap="sm" wrap="wrap" align="flex-end">
              <TextInput
                size="sm"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Cari risiko, penerima, atau pengirim"
                leftSection={<IconSearch size={14} />}
                value={historySearch}
                onChange={(event) => setHistorySearch(event.currentTarget.value)}
                aria-label="Cari riwayat pengingat"
              />
              <Select
                size="sm"
                w={150}
                placeholder="Status"
                data={[
                  { value: "sent", label: "Terkirim" },
                  { value: "skipped", label: "Dilewati" },
                  { value: "failed", label: "Gagal" },
                ]}
                value={historyStatus}
                onChange={setHistoryStatus}
                leftSection={<IconFilter size={14} />}
                clearable
                aria-label="Filter status pengingat"
              />
              <Select
                size="sm"
                w={190}
                placeholder="Kanal"
                data={[
                  { value: "whatsapp", label: "WhatsApp" },
                  { value: "push", label: "Notifikasi aplikasi" },
                ]}
                value={historyChannel}
                onChange={setHistoryChannel}
                clearable
                aria-label="Filter kanal pengingat"
              />
            </Group>

            <Group justify="space-between">
              <Text size="xs" c="dimmed">
                Menampilkan {filteredHistory.length} dari {history.length} log
              </Text>
              {(historySearch || historyStatus || historyChannel) && (
                <Button variant="subtle" size="xs" onClick={resetHistoryFilters}>
                  Reset filter
                </Button>
              )}
            </Group>

            {filteredHistory.length === 0 ? (
              <Card withBorder radius="md" padding="lg">
                <Stack align="center" gap="xs">
                  <IconSearch size={28} color="var(--mantine-color-gray-5)" />
                  <Text fw={500}>Tidak ada log yang cocok</Text>
                  <Text size="sm" c="dimmed" ta="center">
                    Ubah kata kunci atau reset filter untuk melihat seluruh riwayat.
                  </Text>
                  <Button variant="light" size="xs" onClick={resetHistoryFilters}>
                    Reset filter
                  </Button>
                </Stack>
              </Card>
            ) : (
              <>
                <ScrollArea type="auto" scrollbarSize={12} offsetScrollbars visibleFrom="sm">
                  <Table miw={1410} striped highlightOnHover style={{ tableLayout: "fixed" }}>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th style={{ width: 160 }}>Waktu</Table.Th>
                        <Table.Th style={{ width: 300 }}>Risiko</Table.Th>
                        <Table.Th style={{ width: 150 }}>Kanal</Table.Th>
                        <Table.Th style={{ width: 210 }}>Penerima</Table.Th>
                        <Table.Th style={{ width: 120 }}>Status</Table.Th>
                        <Table.Th style={{ width: 150 }}>Pengirim</Table.Th>
                        <Table.Th style={{ width: 200 }}>Detail</Table.Th>
                        <Table.Th style={{ width: 120 }} align="center">Aksi</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {filteredHistory.map((log) => (
                        <Table.Tr key={log.id}>
                          <Table.Td style={{ whiteSpace: "nowrap" }}>
                            <Text size="xs">{new Date(log.createdAt).toLocaleString("id-ID")}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" lineClamp={2} style={{ overflowWrap: "anywhere" }}>
                              {log.rencanaPenanganan?.identifikasiRisiko?.risiko || "-"}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Group gap={6} wrap="nowrap">
                              {log.channel === "whatsapp" ? (
                                <IconBrandWhatsapp size={15} color="var(--mantine-color-green-7)" />
                              ) : (
                                <IconBell size={15} color="var(--mantine-color-blue-6)" />
                              )}
                              <Text size="sm">{reminderChannelLabel(log.channel)}</Text>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Stack gap={0}>
                              <Text size="sm" lineClamp={1}>{log.recipientName || "-"}</Text>
                              {log.recipientPhone && (
                                <Text size="xs" c="dimmed">{log.recipientPhone}</Text>
                              )}
                            </Stack>
                          </Table.Td>
                          <Table.Td>
                            <Badge variant="light" color={reminderStatusMeta[log.status]?.color || "gray"}>
                              {reminderStatusMeta[log.status]?.label || log.status}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" lineClamp={1}>{log.sentBy || "-"}</Text>
                          </Table.Td>
                          <Table.Td>
                            {log.error ? (
                              <Text size="xs" c="red" lineClamp={2} style={{ overflowWrap: "anywhere" }}>{log.error}</Text>
                            ) : log.providerMessageId ? (
                              <Text size="xs" c="dimmed" ff="monospace" lineClamp={1}>{log.providerMessageId}</Text>
                            ) : (
                              <Text size="xs" c="dimmed">-</Text>
                            )}
                          </Table.Td>
                          <Table.Td>
                            <Group gap={4} justify="center" wrap="nowrap">
                              <Tooltip label="Lihat detail">
                                <ActionIcon
                                  variant="light"
                                  color="gray"
                                  size="sm"
                                  aria-label="Lihat detail riwayat pengingat"
                                  onClick={() => setSelectedLog(log)}
                                >
                                  <IconEye size={16} />
                                </ActionIcon>
                              </Tooltip>
                              {log.recipientPhone && (
                                <CopyButton value={log.recipientPhone} timeout={1500}>
                                  {({ copied, copy }) => (
                                    <Tooltip label={copied ? "Nomor tersalin" : "Salin nomor penerima"}>
                                      <ActionIcon
                                        variant="light"
                                        color={copied ? "teal" : "gray"}
                                        size="sm"
                                        aria-label="Salin nomor penerima"
                                        onClick={copy}
                                      >
                                        {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                                      </ActionIcon>
                                    </Tooltip>
                                  )}
                                </CopyButton>
                              )}
                              <Tooltip label="Kirim ulang pengingat">
                                <ActionIcon
                                  variant="light"
                                  color="blue"
                                  size="sm"
                                  aria-label="Kirim ulang pengingat"
                                  disabled={!log.rencanaPenanganan?.id}
                                  onClick={() => handleResend(log)}
                                >
                                  <IconRefresh size={16} />
                                </ActionIcon>
                              </Tooltip>
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea>

                <Stack gap="sm" hiddenFrom="sm">
                  {filteredHistory.map((log) => (
                    <Card key={log.id} withBorder radius="md" padding="sm">
                      <Stack gap="xs">
                        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
                          <Stack gap={2} style={{ minWidth: 0 }}>
                            <Text size="sm" fw={600} lineClamp={2} style={{ overflowWrap: "anywhere" }}>
                              {log.rencanaPenanganan?.identifikasiRisiko?.risiko || "-"}
                            </Text>
                            <Group gap={4} wrap="nowrap">
                              <IconClock size={12} color="var(--mantine-color-gray-6)" />
                              <Text size="xs" c="dimmed">{new Date(log.createdAt).toLocaleString("id-ID")}</Text>
                            </Group>
                          </Stack>
                          <Badge variant="light" color={reminderStatusMeta[log.status]?.color || "gray"}>
                            {reminderStatusMeta[log.status]?.label || log.status}
                          </Badge>
                        </Group>

                        <Divider />

                        <Group gap="lg" align="flex-start" wrap="wrap">
                          <Stack gap={2}>
                            <Text size="xs" c="dimmed">Kanal</Text>
                            <Group gap={4} wrap="nowrap">
                              {log.channel === "whatsapp" ? (
                                <IconBrandWhatsapp size={14} color="var(--mantine-color-green-7)" />
                              ) : (
                                <IconBell size={14} color="var(--mantine-color-blue-6)" />
                              )}
                              <Text size="sm">{reminderChannelLabel(log.channel)}</Text>
                            </Group>
                          </Stack>
                          <Stack gap={2} style={{ minWidth: 0 }}>
                            <Text size="xs" c="dimmed">Penerima</Text>
                            <Group gap={4} wrap="nowrap">
                              <IconUser size={14} color="var(--mantine-color-gray-6)" />
                              <Text size="sm" lineClamp={1}>{log.recipientName || "-"}</Text>
                            </Group>
                            {log.recipientPhone && (
                              <Group gap={4} wrap="nowrap">
                                <IconPhone size={14} color="var(--mantine-color-gray-6)" />
                                <Text size="xs" c="dimmed">{log.recipientPhone}</Text>
                              </Group>
                            )}
                          </Stack>
                          <Stack gap={2} style={{ minWidth: 0 }}>
                            <Text size="xs" c="dimmed">Pengirim</Text>
                            <Text size="sm" lineClamp={1}>{log.sentBy || "-"}</Text>
                          </Stack>
                        </Group>

                        {log.error && (
                          <Alert color="red" icon={<IconAlertCircle size={16} />}>
                            <Text size="xs" style={{ overflowWrap: "anywhere" }}>{log.error}</Text>
                          </Alert>
                        )}

                        <Group justify="flex-end" gap="xs" wrap="wrap">
                          <Button
                            variant="light"
                            color="gray"
                            size="sm"
                            h={44}
                            leftSection={<IconEye size={16} />}
                            onClick={() => setSelectedLog(log)}
                          >
                            Detail
                          </Button>
                          {log.recipientPhone && (
                            <CopyButton value={log.recipientPhone} timeout={1500}>
                              {({ copied, copy }) => (
                                <Button
                                  variant="light"
                                  color={copied ? "teal" : "gray"}
                                  size="sm"
                                  h={44}
                                  leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                                  onClick={copy}
                                >
                                  {copied ? "Tersalin" : "Salin nomor"}
                                </Button>
                              )}
                            </CopyButton>
                          )}
                          <Button
                            variant="light"
                            color="blue"
                            size="sm"
                            h={44}
                            leftSection={<IconRefresh size={16} />}
                            disabled={!log.rencanaPenanganan?.id}
                            onClick={() => handleResend(log)}
                          >
                            Kirim ulang
                          </Button>
                        </Group>
                      </Stack>
                    </Card>
                  ))}
                </Stack>
              </>
            )}
          </Stack>
        )}
      </Modal>

      <Modal
        opened={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title={
          <Group gap="xs">
            <IconEye size={18} />
            <span>Detail Riwayat Pengingat</span>
          </Group>
        }
        size="lg"
      >
        {selectedLog && (
          <Stack gap="md">
            <Group gap="xs" wrap="wrap">
              <Badge variant="light" color={reminderStatusMeta[selectedLog.status]?.color || "gray"}>
                {reminderStatusMeta[selectedLog.status]?.label || selectedLog.status}
              </Badge>
              <Badge
                variant="light"
                color={selectedLog.channel === "whatsapp" ? "green" : "blue"}
                leftSection={
                  selectedLog.channel === "whatsapp" ? (
                    <IconBrandWhatsapp size={12} />
                  ) : (
                    <IconBell size={12} />
                  )
                }
              >
                {reminderChannelLabel(selectedLog.channel)}
              </Badge>
            </Group>

            <Paper withBorder p="sm" radius="md">
              <Stack gap="sm">
                <DetailRow label="Waktu">
                  <Text size="sm">{new Date(selectedLog.createdAt).toLocaleString("id-ID")}</Text>
                </DetailRow>
                <DetailRow label="Risiko">
                  <Text size="sm" style={{ overflowWrap: "anywhere" }}>
                    {selectedLog.rencanaPenanganan?.identifikasiRisiko?.risiko || "-"}
                  </Text>
                </DetailRow>
                <DetailRow label="Penerima">
                  <Group gap="xs" wrap="wrap">
                    <Text size="sm">{selectedLog.recipientName || "-"}</Text>
                    {selectedLog.recipientPhone && (
                      <Group gap={4} wrap="nowrap">
                        <Text size="sm" c="dimmed">{selectedLog.recipientPhone}</Text>
                        <CopyButton value={selectedLog.recipientPhone} timeout={1500}>
                          {({ copied, copy }) => (
                            <Tooltip label={copied ? "Nomor tersalin" : "Salin nomor"}>
                              <ActionIcon
                                variant="subtle"
                                color={copied ? "teal" : "gray"}
                                size="sm"
                                aria-label="Salin nomor penerima"
                                onClick={copy}
                              >
                                {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                              </ActionIcon>
                            </Tooltip>
                          )}
                        </CopyButton>
                      </Group>
                    )}
                  </Group>
                </DetailRow>
                <DetailRow label="Sumber nomor">
                  <Text size="sm">{reminderSourceLabel(selectedLog.recipientSource)}</Text>
                </DetailRow>
                <DetailRow label="Pengirim">
                  <Text size="sm">{selectedLog.sentBy || "-"}</Text>
                </DetailRow>
                <DetailRow label="ID pesan">
                  {selectedLog.providerMessageId ? (
                    <Group gap={4} wrap="nowrap">
                      <Text size="sm" ff="monospace" style={{ overflowWrap: "anywhere" }}>
                        {selectedLog.providerMessageId}
                      </Text>
                      <CopyButton value={selectedLog.providerMessageId} timeout={1500}>
                        {({ copied, copy }) => (
                          <Tooltip label={copied ? "ID tersalin" : "Salin ID pesan"}>
                            <ActionIcon
                              variant="subtle"
                              color={copied ? "teal" : "gray"}
                              size="sm"
                              aria-label="Salin ID pesan"
                              onClick={copy}
                            >
                              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                            </ActionIcon>
                          </Tooltip>
                        )}
                      </CopyButton>
                    </Group>
                  ) : (
                    <Text size="sm" c="dimmed">-</Text>
                  )}
                </DetailRow>
              </Stack>
            </Paper>

            {selectedLog.error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} title="Pesan kesalahan">
                <Text size="sm" style={{ overflowWrap: "anywhere" }}>{selectedLog.error}</Text>
              </Alert>
            )}

            <Group justify="flex-end" gap="xs" wrap="wrap">
              {selectedLog.recipientPhone && (
                <CopyButton value={selectedLog.recipientPhone} timeout={1500}>
                  {({ copied, copy }) => (
                    <Button
                      variant="light"
                      color={copied ? "teal" : "gray"}
                      size="sm"
                      h={44}
                      leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                      onClick={copy}
                    >
                      {copied ? "Tersalin" : "Salin nomor"}
                    </Button>
                  )}
                </CopyButton>
              )}
              <Button
                color="blue"
                size="sm"
                h={44}
                leftSection={<IconRefresh size={16} />}
                disabled={!selectedLog.rencanaPenanganan?.id}
                onClick={() => handleResend(selectedLog)}
              >
                Kirim ulang
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}

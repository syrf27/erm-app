"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGetIdentity, useList } from "@refinedev/core";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Center,
  Collapse,
  Divider,
  Drawer,
  Grid,
  Group,
  Loader,
  Menu,
  Modal,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconAlertTriangle,
  IconDownload,
  IconExternalLink,
  IconFileText,
  IconPencil,
  IconRefresh,
} from "@tabler/icons-react";
import { FileDropUpload } from "@/components/file-drop-upload";
import { useYear } from "@/lib/year-context";
import { getSafeDocumentHref } from "@/lib/safe-url";
import { AiFormattedText } from "@/components/ai-formatted-text";
import { wasAutomatedMonitoringDecision } from "@/lib/pemantauan-ai-review";
import {
  assessRisk,
  compareResidualToTolerance,
  currentPeriode,
} from "@/lib/risk-assessment";
import {
  PEMANTAUAN_STATUS_LABEL,
  RISK_CYCLE_LABEL,
} from "@/lib/risk-cycle";

type DocForm = {
  id?: number;
  title: string;
  url: string;
  uploadedName: string;
  kind: "link" | "file";
};

interface MonitoringRow {
  riskId: number;
  risiko: string;
  team?: { id: number; nama: string } | null;
  teamLabel?: string | null;
  tahun: number;
  triwulan: number | null;
  statusSiklus: string;
  rtp: {
    id: number;
    uraian: string | null;
    targetOutput: string | null;
    targetWaktu: string | null;
    penanggungJawab: string | null;
  } | null;
  responEvaluasi: string | null;
  residualAcuan: { besaran: number | null; level: string | null; warna: string | null };
  residualHarapan: { besaran: number | null; level: string | null; warna: string | null };
  monitoring: any | null;
  statusPemantauan: string;
}

interface MonitoringData {
  periode: { tahun: number; triwulan: number | null; semuaTriwulan?: boolean };
  rows: MonitoringRow[];
  obligations: any[];
  counts: {
    totalWajibPantau: number;
    belumDiisi: number;
    menungguValidasi: number;
    kembali: number;
    final: number;
  };
}

const emptyForm = {
  realisasiWaktu: "",
  realisasiOutput: "",
  keterjadianRisiko: "",
  levelKemungkinanId: "",
  levelDampakId: "",
};

export default function PemantauanRisikoPage() {
  const { tahunDari } = useYear();
  const initial = useMemo(() => currentPeriode(), []);
  const [tahun, setTahun] = useState(tahunDari || initial.tahun);
  const [triwulan, setTriwulan] = useState<number | "all">(initial.triwulan);
  const [data, setData] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { data: identity } = useGetIdentity<{ role?: string }>();
  const isAdmin = String(identity?.role ?? "").toLowerCase() === "admin";

  const [opened, setOpened] = useState(false);
  const [selected, setSelected] = useState<MonitoringRow | null>(null);
  const [monitoringId, setMonitoringId] = useState<number | null>(null);
  const [version, setVersion] = useState<number>(0);
  const [form, setForm] = useState({ ...emptyForm });
  const [docs, setDocs] = useState<DocForm[]>([]);
  const [intelligenceReview, setIntelligenceReview] = useState("");
  const [reviewExpanded, setReviewExpanded] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [rtpLoading, setRtpLoading] = useState(false);
  const reviewRequest = useRef(0);
  const [rtpSuggestion, setRtpSuggestion] = useState("");
  const [evidenceSource, setEvidenceSource] = useState<"link" | "file" | "office" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [meetingKeyword, setMeetingKeyword] = useState("");
  const [meetingResults, setMeetingResults] = useState<any[]>([]);
  const [meetingSearching, setMeetingSearching] = useState(false);
  const [importingMeetingId, setImportingMeetingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const submitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitPending = useRef(false);

  useEffect(() => () => {
    if (submitTimer.current) clearTimeout(submitTimer.current);
    notifications.hide("pemantauan-submit-undo");
  }, []);
  const [actionModal, setActionModal] = useState<"return" | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmModal, setConfirmModal] = useState<
    | null
    | {
        type: "ASSESSMENT_CHANGED" | "RECONCILIATION_REQUIRED";
        monitoringId: number;
        successorId?: number;
        successorStatus?: string;
        options?: string[];
      }
  >(null);
  const [reconcileDecision, setReconcileDecision] = useState("KEEP_ACTIVE_CHAIN");
  const [reconcileNote, setReconcileNote] = useState("");

  const lkList = useList({ resource: "level-kemungkinan", pagination: { mode: "off" } });
  const ldList = useList({ resource: "level-dampak", pagination: { mode: "off" } });
  const matriksList = useList({ resource: "matriks-analisis-risiko", pagination: { pageSize: 1000 } });
  const seleraList = useList({
    resource: "selera-risiko",
    pagination: { pageSize: 1 },
    sorters: [{ field: "updatedAt", order: "desc" }],
  });

  const lkData: any[] = lkList.result?.data ?? [];
  const ldData: any[] = ldList.result?.data ?? [];
  const matriksData: any[] = matriksList.result?.data ?? [];
  const selera: number | null =
    (seleraList.result?.data ?? [])[0]?.nilai ?? null;

  const assessment = useMemo(
    () =>
      assessRisk(
        matriksData,
        Number(form.levelKemungkinanId) || null,
        Number(form.levelDampakId) || null
      ),
    [matriksData, form.levelKemungkinanId, form.levelDampakId]
  );
  const effectiveSelera = monitoringId
    ? (selected?.monitoring?.seleraSnapshot ?? selera)
    : selera;
  const comparison = compareResidualToTolerance(
    assessment.besaran,
    effectiveSelera
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/pemantauan-risiko?tahun=${tahun}&triwulan=${triwulan === "all" ? "all" : triwulan}`
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || "Gagal memuat pemantauan");
      setData(payload);
    } catch (e: any) {
      setError(e?.message ?? "Gagal memuat pemantauan");
    } finally {
      setLoading(false);
    }
  }, [tahun, triwulan]);

  useEffect(() => {
    load();
  }, [load]);

  const openForm = async (row: MonitoringRow) => {
    reviewRequest.current++;
    setReviewLoading(false);
    setReviewError("");
    setSelected(row);
    setIntelligenceReview("");
    setReviewExpanded(false);
    setRtpSuggestion("");
    setActionModal(null);
    setActionReason("");
    setHistory([]);
    setEvents([]);
    setShowHistory(false);
    setMeetingKeyword("");
    setMeetingResults([]);
    setEvidenceSource(null);
    if (row.monitoring) {
      const res = await fetch(`/api/pemantauan-risiko/${row.monitoring.id}`);
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const m = payload.monitoring;
        setSelected({ ...row, monitoring: m, statusPemantauan: m.status });
        setMonitoringId(m.id);
        setVersion(m.version);
        setIntelligenceReview(m.aiEvidenceReview ?? "");
        setHistory(payload.history ?? []);
        setEvents(payload.events ?? []);
        setForm({
          realisasiWaktu: m.realisasiWaktu ?? "",
          realisasiOutput: m.realisasiOutput ?? "",
          keterjadianRisiko: m.keterjadianRisiko ?? "",
          levelKemungkinanId: m.levelKemungkinanId ? String(m.levelKemungkinanId) : "",
          levelDampakId: m.levelDampakId ? String(m.levelDampakId) : "",
        });
        setDocs(
          (m.dokumens ?? []).map((doc: any) => ({
            id: doc.id,
            title: doc.title,
            url: doc.url,
            uploadedName: doc.title,
            kind: doc.url?.startsWith("http") ? "link" : "file",
          }))
        );
      } else {
        notifications.show({ title: "Gagal", message: payload?.error ?? "Gagal memuat detail", color: "red" });
        return;
      }
    } else {
      setMonitoringId(null);
      setVersion(0);
      setForm({ ...emptyForm });
      setDocs([]);
    }
    setOpened(true);
  };

  const canEdit =
    triwulan !== "all" &&
    (monitoringId == null ||
      ["DRAFT", "RETURNED"].includes(
        String(selected?.monitoring?.status ?? "")
      ));

  const payloadBody = (evidenceDocs: DocForm[] = docs) => ({
    realisasiWaktu: form.realisasiWaktu || null,
    realisasiOutput: form.realisasiOutput || null,
    keterjadianRisiko: form.keterjadianRisiko || null,
    levelKemungkinanId: form.levelKemungkinanId ? Number(form.levelKemungkinanId) : null,
    levelDampakId: form.levelDampakId ? Number(form.levelDampakId) : null,
    dokumens: evidenceDocs
      .filter((doc) => doc.url.trim())
      .map((doc) => ({ title: doc.title.trim() || "Bukti Dukung", url: doc.url.trim() })),
  });

  const reviewEvidence = async (evidenceDocs: DocForm[] = docs) => {
    if (!selected) return;
    const request = ++reviewRequest.current;
    setReviewLoading(true);
    setReviewError("");
    try {
      // Persist the evidence as a draft first, so the review can be attached to
      // the same monitoring revision and recovered by both user and admin.
      const saved = selected.monitoring?.status === "SUBMITTED" && monitoringId
        ? { id: monitoringId, version }
        : await saveDraft(evidenceDocs, true);
      if (!saved || request !== reviewRequest.current) return;
      const response = await fetch("/api/risk-intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evidence", riskId: selected.riskId, monitoringId: saved.id,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal menelaah bukti");
      if (!result.available) throw new Error(result.text || "Layanan AI tidak tersedia");
      if (request !== reviewRequest.current) return;
      setIntelligenceReview(result.reviewText || result.text);
    } catch (cause) {
      if (request === reviewRequest.current) setReviewError(cause instanceof Error ? cause.message : "Telaah gagal. Coba lagi.");
    } finally {
      if (request === reviewRequest.current) setReviewLoading(false);
    }
  };

  const saveDraft = async (evidenceDocs: DocForm[] = docs, silent = false): Promise<{ id: number; version: number } | null> => {
    if (!selected) return null;
    setSaving(true);
    try {
      const isCreate = monitoringId == null;
      const res = await fetch(
        isCreate ? "/api/pemantauan-risiko" : `/api/pemantauan-risiko/${monitoringId}`,
        {
          method: isCreate ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payloadBody(evidenceDocs),
            ...(isCreate
              ? { riskId: selected.riskId, tahun, triwulan }
              : { version }),
          }),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = Array.isArray(payload?.details)
          ? ` ${payload.details.join("; ")}`
          : "";
        throw new Error((payload?.error || "Gagal menyimpan") + details);
      }
      setMonitoringId(payload.id);
      setVersion(payload.version);
      setSelected((current) => current ? { ...current, monitoring: { ...current.monitoring, id: payload.id, status: "DRAFT", version: payload.version } } : current);
      if (!silent) notifications.show({ title: "Tersimpan", message: "Draf pemantauan tersimpan", color: "green" });
      await load();
      return { id: payload.id as number, version: payload.version as number };
    } catch (e: any) {
      notifications.show({ title: "Gagal", message: e?.message ?? "Gagal menyimpan", color: "red" });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (
    id: number,
    action: string,
    reason?: string,
    versionOverride?: number,
    extra?: Record<string, unknown>
  ) => {
    const res = await fetch(`/api/pemantauan-risiko/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        version: versionOverride ?? version,
        reason: reason ?? null,
        ...(extra ?? {}),
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const details = Array.isArray(payload?.details)
        ? ` ${payload.details.join("; ")}`
        : "";
      const error = new Error(
        (payload?.error || "Aksi gagal") + details
      ) as Error & { payload?: Record<string, unknown> };
      error.payload = payload;
      throw error;
    }
    return payload;
  };

  const submit = () => {
    if (!selected || submitPending.current || reviewLoading || uploading || saving) return;
    const requestBody = {
      ...payloadBody(),
      monitoringId,
      version: monitoringId == null ? undefined : version,
      riskId: selected.riskId,
      tahun,
      triwulan: typeof triwulan === "number" ? triwulan : null,
    };
    submitPending.current = true;
    setPendingSubmit(true);
    setOpened(false);
    notifications.show({
      id: "pemantauan-submit-undo",
      title: "Pengajuan dijadwalkan",
      message: (
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm">Pemantauan akan diajukan dalam 5 detik.</Text>
          <Button size="compact-sm" variant="light" onClick={() => {
            if (submitTimer.current) clearTimeout(submitTimer.current);
            submitTimer.current = null;
            submitPending.current = false;
            setPendingSubmit(false);
            setOpened(true);
            notifications.hide("pemantauan-submit-undo");
          }}>Batalkan</Button>
        </Group>
      ),
      color: "blue",
      autoClose: false,
      withCloseButton: false,
    });
    submitTimer.current = setTimeout(async () => {
      submitTimer.current = null;
      notifications.hide("pemantauan-submit-undo");
      setSaving(true);
    try {
      const res = await fetch("/api/pemantauan-risiko/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = Array.isArray(result.details) ? ` ${result.details.join("; ")}` : "";
        throw new Error((result.error ?? "Gagal mengajukan") + details);
      }
      notifications.show({ title: result.autoDecision === "approved" ? "Disetujui otomatis" : result.autoDecision === "returned" ? "Dikembalikan otomatis" : "Diajukan",
        message: result.autoDecision === "approved" ? "Bukti memenuhi ambang telaah otomatis. Keputusan tercatat di riwayat." : result.autoDecision === "returned" ? "Lihat alasan dan perbaiki pengajuan." : "Pemantauan menunggu pemeriksaan Admin.",
        color: result.autoDecision === "returned" ? "orange" : "green" });
      await load();
    } catch (e: any) {
      notifications.show({ title: "Gagal", message: e?.message ?? "Gagal mengajukan", color: "red" });
      setOpened(true);
    } finally {
      submitPending.current = false;
      setPendingSubmit(false);
      setSaving(false);
    }
    }, 5000);
  };

  const finalize = async (
    extra?: Record<string, unknown>
  ) => {
    if (!monitoringId) return;
    try {
      const result = await runAction(monitoringId, "finalize", undefined, version, extra);
      notifications.show({
        title: "Final",
        message: result?.reconciliationDecision
          ? `Pemantauan difinalisasi (rekonsiliasi: ${result.reconciliationDecision})`
          : "Pemantauan difinalisasi",
        color: "green",
      });
      setConfirmModal(null);
      setOpened(false);
      await load();
    } catch (e: any) {
      const details = e?.payload?.details;
      if (details?.code === "ASSESSMENT_CHANGED") {
        setConfirmModal({
          type: "ASSESSMENT_CHANGED",
          monitoringId: monitoringId as number,
        });
        return;
      }
      if (details?.code === "RECONCILIATION_REQUIRED") {
        setConfirmModal({
          type: "RECONCILIATION_REQUIRED",
          monitoringId: monitoringId as number,
          successorId: details.successorId,
          successorStatus: details.successorStatus,
          options: details.options,
        });
        return;
      }
      if (details?.code === "OPEN_OBLIGATION") {
        notifications.show({
          title: "Kewajiban sebelumnya masih terbuka",
          message: `Selesaikan kewajiban TW ${details.triwulan} ${details.tahun} terlebih dahulu sebelum membuat penerus kedua.`,
          color: "red",
        });
        return;
      }
      notifications.show({ title: "Gagal", message: e?.message ?? "Gagal finalisasi", color: "red" });
    }
  };

  const confirmFinalize = async () => {
    if (!confirmModal) return;
    if (confirmModal.type === "ASSESSMENT_CHANGED") {
      await finalize({ acknowledgeChanges: true });
      return;
    }
    if (!reconcileNote.trim()) {
      notifications.show({
        title: "Catatan wajib",
        message: "Isi catatan rekonsiliasi sebelum melanjutkan.",
        color: "orange",
      });
      return;
    }
    await finalize({
      reconciliation: {
        decision: reconcileDecision,
        note: reconcileNote.trim(),
      },
    });
  };

  const submitActionModal = async () => {
    if (!monitoringId || !actionModal || actionSubmitting) return;
    if (!actionReason.trim()) {
      notifications.show({ title: "Alasan wajib", message: "Isi alasan terlebih dahulu", color: "orange" });
      return;
    }
    setActionSubmitting(true);
    try {
      await runAction(monitoringId, actionModal, actionReason.trim());
      notifications.show({ title: "Berhasil", message: "Pemantauan ditolak dan catatan disimpan", color: "green" });
      setActionModal(null);
      setActionReason("");
      setOpened(false);
      await load();
    } catch (e: any) {
      notifications.show({ title: "Gagal", message: e?.message ?? "Aksi gagal", color: "red" });
    } finally {
      setActionSubmitting(false);
    }
  };

  const uploadDoc = async (file: File | null, index: number) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", headers: { "x-upload-purpose": "pemantauan-risiko" }, body: fd });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || "Gagal upload");
      const updatedDocs = docs.map((doc, docIndex) => docIndex === index ? {
          ...doc,
          id: undefined,
          title: doc.title || payload.filename,
          url: payload.url,
          uploadedName: payload.filename,
        } : doc);
      setDocs(updatedDocs);
      setIntelligenceReview("");
      setReviewError("");
      void reviewEvidence(updatedDocs);
    } catch (e: any) {
      notifications.show({ title: "Gagal upload", message: e?.message ?? "Gagal upload", color: "red" });
    } finally {
      setUploading(false);
    }
  };

  const searchOfficeMeetings = async () => {
    if (meetingKeyword.trim().length < 2) {
      notifications.show({ title: "Kata kunci terlalu pendek", message: "Masukkan minimal 2 karakter untuk mencari rapat.", color: "orange" });
      return;
    }
    setMeetingSearching(true);
    try {
      const res = await fetch(`/api/gojags-office/rapat?keyword=${encodeURIComponent(meetingKeyword.trim())}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || "Gagal mencari rapat di GOJAGS Office");
      setMeetingResults(payload.data ?? []);
      if (!(payload.data ?? []).length) notifications.show({ title: "Tidak ada rapat", message: "Tidak ditemukan rapat yang cocok.", color: "gray" });
    } catch (e: any) {
      notifications.show({ title: "Pencarian gagal", message: e?.message ?? "Gagal mencari rapat", color: "red" });
    } finally {
      setMeetingSearching(false);
    }
  };

  const importMeetingAttendance = async (meeting: any) => {
    setImportingMeetingId(meeting.id);
    try {
      const title = `Daftar Hadir - ${meeting.agenda || `Rapat ${meeting.id}`}`;
      const res = await fetch(`/api/gojags-office/rapat/${meeting.id}/presensi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || "Gagal mengambil presensi dari GOJAGS Office");
      const updatedDocs: DocForm[] = [...docs, { title: payload.title || title, url: payload.url, uploadedName: payload.filename || `${title}.pdf`, kind: "file" }];
      setDocs(updatedDocs);
      setIntelligenceReview("");
      setReviewError("");
      void reviewEvidence(updatedDocs);
      notifications.show({ title: "Presensi ditambahkan", message: "PDF daftar hadir GOJAGS Office masuk ke Bukti Pendukung.", color: "green" });
    } catch (e: any) {
      notifications.show({ title: "Gagal mengambil presensi", message: e?.message ?? "Gagal mengambil PDF", color: "red" });
    } finally {
      setImportingMeetingId(null);
    }
  };

  if (loading && !data) {
    return <Center h={300}><Loader /></Center>;
  }
  if (error) {
    return <Alert color="red" icon={<IconAlertTriangle />} title="Gagal memuat">{error}</Alert>;
  }

  const rows = data?.rows ?? [];
  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={3}>Pemantauan Risiko</Title>
          <Text size="xs" c="dimmed" mt={4}>
            {triwulan === "all"
              ? "Ringkasan catatan pemantauan yang tersimpan pada setiap triwulan tahun ini. Pilih satu triwulan untuk mengisi atau memperbarui pemantauan."
              : "Pemantauan triwulanan atas pelaksanaan rencana tindak penanganan risiko."}
          </Text>
        </div>
        <Group gap="xs" align="flex-end">
          <Select
            size="xs"
            label="Tahun"
            value={String(tahun)}
            onChange={(v) => setTahun(Number(v) || tahun)}
            data={[tahun - 1, tahun, tahun + 1].map((y) => ({ value: String(y), label: String(y) }))}
            w={100}
          />
          <Select
            size="xs"
            label="Triwulan"
            value={String(triwulan)}
            onChange={(v) => setTriwulan(v === "all" ? "all" : Number(v) || initial.triwulan)}
            data={[{ value: "all", label: "Semua" }, ...[1, 2, 3, 4].map((q) => ({ value: String(q), label: `TW ${q}` }))]}
            w={100}
          />
          <Button variant="light" leftSection={<IconRefresh size={14} />} onClick={load} loading={loading}>
            Muat Ulang
          </Button>
          <Button
            variant="default"
            leftSection={<IconDownload size={14} />}
            component="a"
            href={`/api/pemantauan-risiko/laporan/export?tahun=${tahun}&triwulan=${triwulan}`}
            download
          >
            Ekspor Historis
          </Button>
        </Group>
      </Group>

      <Card withBorder padding="0" radius="md" style={{ overflowX: "auto" }}>
        <Table
          striped
          highlightOnHover
          withTableBorder
          withColumnBorders
          style={{
            fontSize: 13,
            minWidth: 2180,
            tableLayout: "fixed",
          }}
          styles={{
            th: {
              whiteSpace: "normal",
              lineHeight: 1.35,
              verticalAlign: "middle",
              padding: "12px 10px",
            },
            td: {
              verticalAlign: "top",
              whiteSpace: "normal",
              wordBreak: "break-word",
              lineHeight: 1.45,
              padding: "12px 10px",
            },
          }}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th rowSpan={2} style={{ width: 360 }}>Risiko</Table.Th>
              <Table.Th rowSpan={2} style={{ width: 190 }}>Tim</Table.Th>
              <Table.Th rowSpan={2} ta="center" style={{ width: 110 }}>Periode</Table.Th>
              <Table.Th rowSpan={2} style={{ width: 370 }}>Rencana Tindak Penanganan</Table.Th>
              <Table.Th colSpan={2} ta="center">Target</Table.Th>
              <Table.Th colSpan={4} ta="center">Realisasi</Table.Th>
              <Table.Th colSpan={2} ta="center">Risiko Residual Harapan</Table.Th>
              <Table.Th rowSpan={2} ta="center" style={{ width: 160 }}>Status Pemantauan</Table.Th>
              <Table.Th rowSpan={2} ta="center" style={{ width: 100 }}>Aksi</Table.Th>
            </Table.Tr>
            <Table.Tr>
              <Table.Th ta="center" style={{ width: 150 }}>Waktu</Table.Th>
              <Table.Th ta="center" style={{ width: 340 }}>Output</Table.Th>
              <Table.Th ta="center" style={{ width: 190 }}>Keterjadian Risiko</Table.Th>
              <Table.Th ta="center" style={{ width: 150 }}>Waktu</Table.Th>
              <Table.Th style={{ width: 340 }}>Output</Table.Th>
              <Table.Th style={{ width: 300 }}>Dokumen Pendukung</Table.Th>
              <Table.Th ta="center" style={{ width: 230 }}>Level Kemungkinan</Table.Th>
              <Table.Th ta="center" style={{ width: 200 }}>Level Dampak</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={14} ta="center" c="dimmed" py="md">
                  {triwulan === "all"
                    ? "Belum ada catatan pemantauan pada tahun ini."
                    : "Tidak ada risiko aktif dengan RTP pada periode ini."}
                </Table.Td>
              </Table.Tr>
            )}
            {rows.map((row) => {
              const m = row.monitoring;
              return (
                <Table.Tr key={`${row.riskId}-${row.triwulan ?? "none"}`}>
                  <Table.Td style={{ minWidth: 240 }}>
                    <Text size="sm" fw={600}>{row.risiko}</Text>
                    <Group gap={4} mt={4}>
                      <Badge size="xs" variant="light">{RISK_CYCLE_LABEL[row.statusSiklus] ?? row.statusSiklus}</Badge>
                      <Text size="10px" c="dimmed">ID {row.riskId}</Text>
                    </Group>
                  </Table.Td>
                  <Table.Td>{row.team?.nama ?? row.teamLabel ?? row.rtp?.penanggungJawab ?? "-"}</Table.Td>
                  <Table.Td ta="center">{row.triwulan ? `TW ${row.triwulan}` : "-"}</Table.Td>
                  <Table.Td style={{ maxWidth: 260 }}>{row.rtp?.uraian ?? "-"}</Table.Td>
                  <Table.Td ta="center">{m?.targetWaktu ?? row.rtp?.targetWaktu ?? "-"}</Table.Td>
                  <Table.Td>{m?.targetOutput ?? row.rtp?.targetOutput ?? "-"}</Table.Td>
                  <Table.Td ta="center">
                    {m?.keterjadianRisiko ? (
                      <Badge color={m.keterjadianRisiko === "Terjadi" ? "red" : "green"} variant="light">
                        {m.keterjadianRisiko}
                      </Badge>
                    ) : "-"}
                  </Table.Td>
                  <Table.Td ta="center">{m?.realisasiWaktu ?? "-"}</Table.Td>
                  <Table.Td style={{ whiteSpace: "pre-wrap" }}>{m?.realisasiOutput ?? "-"}</Table.Td>
                  <Table.Td>
                    {m?.dokumens?.length ? (
                      <Stack gap={4}>
                        {m.dokumens.map((doc: any) => (
                          <Text
                            key={doc.id}
                            component="a"
                            href={getSafeDocumentHref(doc.url) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            size="xs"
                            c="blue"
                            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                          >
                            <IconFileText size={14} />
                            {doc.title}
                            <IconExternalLink size={12} />
                          </Text>
                        ))}
                      </Stack>
                    ) : "-"}
                  </Table.Td>
                  <Table.Td ta="center">
                    <Stack gap={2} align="center">
                      <Text size="sm">{m?.kemungkinanLabel ?? "-"}</Text>
                      {m?.besaran != null && <Badge size="xs" color={warnaToMantine(m.levelRisikoWarna)}>Nilai {m.besaran}</Badge>}
                    </Stack>
                  </Table.Td>
                  <Table.Td ta="center">{m?.dampakLabel ?? "-"}</Table.Td>
                  <Table.Td ta="center">
                    <Stack gap={4} align="center">
                      <Badge color={statusColor(row.statusPemantauan)} variant="light">
                        {PEMANTAUAN_STATUS_LABEL[row.statusPemantauan] ?? row.statusPemantauan}
                      </Badge>
                      {wasAutomatedMonitoringDecision(m) && <Text size="xs" c="dimmed">Otomatis oleh AI</Text>}
                    </Stack>
                  </Table.Td>
                  <Table.Td ta="center">
                    <Group gap={4} justify="center" wrap="nowrap">
                      {triwulan !== "all" ? (
                        <ActionIcon variant="light" onClick={() => openForm(row)} title="Isi pemantauan">
                          <IconPencil size={15} />
                        </ActionIcon>
                      ) : (
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openForm(row)}
                          title="Lihat hasil historis"
                        >
                          <IconFileText size={15} />
                        </ActionIcon>
                      )}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Card>

      <Drawer opened={reviewExpanded && !!intelligenceReview} onClose={() => setReviewExpanded(false)} title="Telaah bukti AI" position="right" size="lg" zIndex={310}>
        <Group justify="space-between" align="flex-start" gap="sm" mb="md" wrap="wrap">
          <Text size="sm" c="dimmed" style={{ flex: "1 1 220px" }}>Telaah ini menjelaskan kecocokan bukti dengan target. Keputusan pengajuan tercatat secara terpisah.</Text>
          {selected && (canEdit || selected.monitoring?.status === "SUBMITTED") &&
            <Button size="xs" variant="default" loading={reviewLoading}
              disabled={uploading || saving || !form.realisasiOutput.trim() || !docs.some((doc) => doc.url.trim())}
              onClick={() => void reviewEvidence()}>Periksa ulang</Button>}
        </Group>
        {reviewLoading && <Group gap="xs" mb="sm" aria-live="polite"><Loader size="xs" /><Text size="sm">Memperbarui telaah bukti...</Text></Group>}
        <AiFormattedText text={intelligenceReview} />
      </Drawer>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={
          selected ? (
            <Stack gap={2} maw="calc(100% - 28px)">
              <Text fw={700} size="lg">Pemantauan Risiko</Text>
              <Text size="sm" c="dimmed" lineClamp={2} fw={400}>
                ID {selected.riskId} · TW {selected.triwulan ?? "-"} · {selected.risiko}
              </Text>
            </Stack>
          ) : "Pemantauan Risiko"
        }
        size="xl"
        centered
        styles={{
          title: { flex: 1, minWidth: 0 },
          body: { maxHeight: "78vh", overflowY: "auto", paddingTop: 8 },
        }}
      >
        <Stack gap="md">
          {selected && (
            <Card withBorder padding="sm">
              <Text size="sm" fw={700}>Rencana tindak penanganan yang dipantau</Text>
              <Text size="sm">{selected.rtp?.uraian ?? "-"}</Text>
              <Group gap="lg" mt="md" wrap="wrap">
                <Text size="xs">Target waktu: {selected.rtp?.targetWaktu ?? "-"}</Text>
                <Text size="xs">Target output: {selected.rtp?.targetOutput ?? "-"}</Text>
                <Text size="xs">PJ: {selected.rtp?.penanggungJawab ?? "-"}</Text>
              </Group>
              <Button mt="sm" size="xs" variant="subtle" loading={rtpLoading} onClick={async () => {
                setRtpLoading(true);
                try {
                  const response = await fetch("/api/risk-intelligence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "rtp", riskId: selected.riskId }) });
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error || "Gagal membuat saran RTP");
                  setRtpSuggestion(result.text);
                } catch (cause) { notifications.show({ title: "Saran tidak tersedia", message: cause instanceof Error ? cause.message : "Coba lagi", color: "orange" }); }
                finally { setRtpLoading(false); }
              }}>Lihat alternatif RTP dari AI</Button>
              {rtpSuggestion && <Alert mt="sm" color="blue" title="Alternatif tindakan untuk ditinjau"><AiFormattedText text={rtpSuggestion} /></Alert>}
            </Card>
          )}

          <Divider label="Realisasi" labelPosition="left" />
          <Grid>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Select
                label="Keterjadian risiko"
                value={form.keterjadianRisiko}
                onChange={(v) => setForm({ ...form, keterjadianRisiko: v ?? "" })}
                data={[{ value: "Terjadi", label: "Terjadi" }, { value: "Tidak Terjadi", label: "Tidak Terjadi" }]}
                clearable
                disabled={!canEdit}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <TextInput
                type="date"
                label="Realisasi waktu"
                value={form.realisasiWaktu}
                onChange={(e) => setForm({ ...form, realisasiWaktu: e.currentTarget.value })}
                disabled={!canEdit}
              />
            </Grid.Col>
          </Grid>
          <Textarea
            label="Realisasi output"
            description="Tulis satu atau beberapa hasil. Gunakan baris baru, tanda •, atau nomor untuk membuat daftar."
            placeholder={"1. Hasil pertama\n2. Hasil berikutnya"}
            value={form.realisasiOutput}
            onChange={(e) => { setIntelligenceReview(""); setReviewError(""); setForm({ ...form, realisasiOutput: e.currentTarget.value }); }}
            minRows={3}
            autosize
            disabled={!canEdit}
          />
          <Divider label="Bukti pendukung" labelPosition="left" />
          <Stack gap="sm">
            {docs.map((doc, idx) => (
              <Card key={idx} withBorder padding="sm">
                <Group justify="space-between" mb={6}>
                  <Text size="xs" fw={700} c="dimmed">Bukti pendukung #{idx + 1} · {doc.kind === "link" ? "Tautan" : "Berkas"}</Text>
                  <Button size="compact-xs" variant="subtle" color="red" disabled={!canEdit} onClick={() => { setIntelligenceReview(""); setReviewError(""); setDocs((p) => p.filter((_, i) => i !== idx)); }}>Hapus</Button>
                </Group>
                <TextInput label="Judul" value={doc.title} onChange={(e) => { const v = e.currentTarget.value; setIntelligenceReview(""); setReviewError(""); setDocs((p) => p.map((d, i) => i === idx ? { ...d, title: v } : d)); }} disabled={!canEdit} />
                {doc.kind === "link" ? <TextInput mt="xs" label="URL" value={doc.url} onChange={(e) => { const v = e.currentTarget.value; setIntelligenceReview(""); setReviewError(""); setDocs((p) => p.map((d, i) => i === idx ? { ...d, url: v } : d)); }} disabled={!canEdit} /> : <Stack mt="xs" gap={4}>
                  {canEdit && <FileDropUpload size="sm" loading={uploading} currentFileName={doc.uploadedName || undefined} onFileSelect={(file) => uploadDoc(file, idx)} />}
                  {doc.url && <Text size="xs" component="a" href={getSafeDocumentHref(doc.url) ?? undefined} target="_blank" rel="noopener noreferrer" c="blue"><IconFileText size={12} /> {doc.uploadedName || "Buka dokumen"} <IconExternalLink size={10} /></Text>}
                </Stack>}
              </Card>
            ))}
          </Stack>
          {canEdit && <Menu shadow="md" width={250} position="bottom-start" withinPortal>
            <Menu.Target><Button variant="outline">+ Tambah bukti pendukung</Button></Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Pilih sumber bukti</Menu.Label>
              <Menu.Item onClick={() => { setDocs((p) => [...p, { title: "", url: "", uploadedName: "", kind: "link" }]); setEvidenceSource(null); }}>Tautan</Menu.Item>
              <Menu.Item onClick={() => { setDocs((p) => [...p, { title: "", url: "", uploadedName: "", kind: "file" }]); setEvidenceSource(null); }}>Unggah berkas</Menu.Item>
              <Menu.Item onClick={() => setEvidenceSource("office")}>Ambil dari GOJAGS Office</Menu.Item>
            </Menu.Dropdown>
          </Menu>}
          {evidenceSource === "office" && <Card withBorder padding="sm">
            <Stack gap="sm">
              <Text size="sm" fw={700}>Ambil bukti dari GOJAGS Office</Text>
              <Group align="flex-end" wrap="nowrap">
                <TextInput label="Cari rapat" placeholder="Agenda atau nama rapat" value={meetingKeyword} onChange={(e) => setMeetingKeyword(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void searchOfficeMeetings(); } }} style={{ flex: 1 }} disabled={!canEdit} />
                <Button variant="light" loading={meetingSearching} onClick={searchOfficeMeetings} disabled={!canEdit}>Cari</Button>
              </Group>
              {meetingResults.map((meeting) => (
                <Card key={meeting.id} withBorder padding="xs">
                  <Group justify="space-between" align="center" wrap="wrap">
                    <Stack gap={2}>
                      <Text size="sm" fw={600}>{meeting.agenda}</Text>
                      <Text size="xs" c="dimmed">{meeting.tanggal} · {meeting.waktuMulai || ""} · {meeting.pesertaCount} peserta</Text>
                    </Stack>
                    <Button size="xs" loading={importingMeetingId === meeting.id} disabled={!canEdit || importingMeetingId !== null} onClick={() => void importMeetingAttendance(meeting)}>Ambil PDF presensi</Button>
                  </Group>
                </Card>
              ))}
            </Stack>
          </Card>}
          {selected && (canEdit || selected.monitoring?.status === "SUBMITTED" || intelligenceReview) && (
            <Card withBorder padding="sm" style={{ borderInlineStart: "3px solid var(--mantine-color-blue-6)" }}>
              <Group justify="space-between" align="center" gap="md" wrap="wrap">
                <Stack gap={2} style={{ flex: "1 1 260px" }}>
                  <Group gap="xs"><Text size="sm" fw={600}>Telaah bukti</Text><Badge size="xs" color="blue" variant="light">AI</Badge></Group>
                  <Text size="xs" c="dimmed" aria-live="polite">
                    {reviewLoading ? "AI sedang membandingkan bukti dengan target dan realisasi."
                      : intelligenceReview ? "Hasil telaah AI tersedia. Buka untuk melihat alasan dan hal yang perlu diverifikasi."
                      : "Periksa kesesuaian berkas dan realisasi sebelum mengajukan pemantauan."}
                  </Text>
                  {reviewError && <Text size="xs" c="red" role="alert">Telaah belum berhasil: {reviewError}</Text>}
                </Stack>
                <Group gap="xs" wrap="wrap">
                  {intelligenceReview ? <Button size="sm" variant="light" onClick={() => setReviewExpanded(true)}>Lihat hasil</Button>
                    : (canEdit || selected.monitoring?.status === "SUBMITTED") && (
                    <Button size="sm" variant="light" loading={reviewLoading}
                      disabled={uploading || saving || !form.realisasiOutput.trim() || !docs.some((doc) => doc.url.trim())}
                      onClick={() => void reviewEvidence()}>Periksa dengan AI</Button>
                  )}
                </Group>
              </Group>
              {!intelligenceReview && !reviewLoading && (!form.realisasiOutput.trim() || !docs.some((doc) => doc.url.trim())) &&
                <Text size="xs" c="dimmed" mt="xs">Isi realisasi output dan tambahkan bukti untuk menjalankan telaah.</Text>}
            </Card>
          )}

          <Divider label="Risiko Residual Harapan" labelPosition="left" />
          <Grid>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Select
                label="Level kemungkinan harapan"
                value={form.levelKemungkinanId}
                onChange={(v) => setForm({ ...form, levelKemungkinanId: v ?? "" })}
                data={lkData.map((x) => ({ value: String(x.id), label: x.nama }))}
                disabled={!canEdit}
                searchable
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Select
                label="Level dampak harapan"
                value={form.levelDampakId}
                onChange={(v) => setForm({ ...form, levelDampakId: v ?? "" })}
                data={ldData.map((x) => ({ value: String(x.id), label: x.nama }))}
                disabled={!canEdit}
                searchable
              />
            </Grid.Col>
            <Grid.Col span={12}>
              <Group gap="sm">
                {assessment.status === "OK" ? (
                  <>
                    <Badge color={warnaToMantine(assessment.warna)}>Besaran {assessment.besaran}</Badge>
                    <Badge variant="light">{assessment.level}</Badge>
                    <Text size="xs" c="dimmed">
                      Selera risiko: {monitoringId ? (selected?.monitoring?.seleraSnapshot ?? selera ?? "-") : (selera ?? "belum tersedia")}
                    </Text>
                    <Badge color={comparison === "BELUM_DI_BAWAH" ? "red" : comparison === "DI_BAWAH" ? "green" : "gray"} variant="light">
                      {comparison === "BELUM_DI_BAWAH"
                        ? "Belum di bawah selera"
                        : comparison === "DI_BAWAH"
                        ? "Sudah di bawah selera"
                        : "Belum dapat dinilai"}
                    </Badge>
                  </>
                ) : (
                  <Text size="sm" c="dimmed">{assessment.label}</Text>
                )}
              </Group>
            </Grid.Col>
          </Grid>

          {selected?.monitoring?.status === "FINAL" && wasAutomatedMonitoringDecision(selected.monitoring) &&
            <Alert color="blue" title="Disetujui otomatis oleh AI">Alasan keputusan tercatat di riwayat pengajuan.</Alert>}
          {selected?.monitoring?.status === "RETURNED" && selected.monitoring.returnReason && (
            <Alert color="orange" title={wasAutomatedMonitoringDecision(selected.monitoring) ? "Dikembalikan otomatis oleh AI" : "Catatan penolakan dari Admin"}>
              {selected.monitoring.returnReason}
            </Alert>
          )}

          {(events.length > 0 || history.length > 0) && (
            <>
              <Button variant="subtle" size="xs" onClick={() => setShowHistory((v) => !v)}>
                {showHistory ? "Sembunyikan riwayat" : "Lihat riwayat pengajuan"}
              </Button>
              <Collapse in={showHistory}>
                <Stack gap="sm" mt="sm">
                  {events.length === 0 && <Text size="sm" c="dimmed">Riwayat pengajuan lama belum memiliki salinan isi dan bukti pendukung.</Text>}
                  {events.map((event) => {
                    const details = event.details ?? {};
                    const snapshot = details.snapshot;
                    const label = event.action === "REJECT" ? "Ditolak" : event.action === "APPROVE" ? "Disetujui" : "Diajukan";
                    return <Card key={event.id} withBorder padding="sm">
                      <Group justify="space-between" gap="xs" wrap="wrap">
                        <Group gap="xs"><Text fw={700}>{label}</Text>{details.automated === true && <Badge size="xs" variant="outline">Otomatis oleh AI</Badge>}</Group>
                        <Text size="xs" c="dimmed">{new Date(event.timestamp).toLocaleString("id-ID")}</Text>
                      </Group>
                      <Text size="xs" c="dimmed">Oleh {event.userName}</Text>
                      {(details.alasan || details.reason) && <Text size="sm" mt="xs">Alasan: {details.alasan || details.reason}</Text>}
                      {snapshot && <Stack gap={4} mt="xs">
                        <Text size="sm">Target waktu: {snapshot.targetWaktu || "-"}</Text>
                        <Text size="sm">Target output: {snapshot.targetOutput || "-"}</Text>
                        <Text size="sm">Penanggung jawab: {snapshot.penanggungJawab || "-"}</Text>
                        <Text size="sm">Kejadian risiko: {snapshot.keterjadianRisiko || "-"}</Text>
                        <Text size="sm">Realisasi waktu: {snapshot.realisasiWaktu || "-"}</Text>
                        <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>Realisasi output: {snapshot.realisasiOutput || "-"}</Text>
                        <Text size="sm">Risiko residual harapan: {snapshot.kemungkinanLabel || "-"} · {snapshot.dampakLabel || "-"} (besaran {snapshot.besaran ?? "-"})</Text>
                        <Text size="sm" fw={600}>Bukti pendukung</Text>
                        {(snapshot.dokumens ?? []).length === 0 ? <Text size="sm" c="dimmed">Tidak ada</Text> : snapshot.dokumens.map((doc: { title: string; url: string }, index: number) => <Text key={index} size="sm" component="a" href={getSafeDocumentHref(doc.url) ?? undefined} target="_blank" rel="noopener noreferrer" c="blue">{doc.title}</Text>)}
                      </Stack>}
                    </Card>;
                  })}
                </Stack>
              </Collapse>
            </>
          )}

          {actionModal === "return" && <Card withBorder padding="md">
            <Stack gap="sm">
              <Stack gap={2}>
                <Text fw={700}>Kembalikan pengajuan untuk diperbaiki</Text>
                <Text size="sm" c="dimmed">Catatan ini akan dilihat pengirim saat membuka kembali pemantauan.</Text>
              </Stack>
              <Textarea
                label="Catatan untuk pengirim *"
                placeholder="Jelaskan bagian yang perlu diperbaiki"
                minRows={4}
                autosize
                value={actionReason}
                onChange={(e) => setActionReason(e.currentTarget.value)}
                disabled={actionSubmitting}
                autoFocus
              />
              <Group justify="flex-end">
                <Button variant="default" disabled={actionSubmitting} onClick={() => { setActionModal(null); setActionReason(""); }}>Batal</Button>
                <Button color="orange" variant="light" loading={actionSubmitting} onClick={submitActionModal}>Kembalikan ke pengirim</Button>
              </Group>
            </Stack>
          </Card>}
          {actionModal !== "return" && <Group justify="space-between" mt="md">
              <Group>
                {isAdmin && monitoringId && selected?.monitoring?.status === "SUBMITTED" && (
                  <>
                    <Button color="green" onClick={() => finalize()}>Setujui</Button>
                    <Button color="orange" variant="light" onClick={() => { setActionReason(""); setActionModal("return"); }}>Tolak &amp; beri catatan</Button>
                  </>
                )}
              </Group>
              <Group>
                <Button variant="default" onClick={() => setOpened(false)}>Tutup</Button>
                {canEdit && <Button loading={saving} disabled={pendingSubmit || reviewLoading || uploading} onClick={submit}>Ajukan</Button>}
              </Group>
            </Group>}
        </Stack>
      </Modal>

      <Modal
        opened={confirmModal !== null}
        onClose={() => setConfirmModal(null)}
        title={
          confirmModal?.type === "ASSESSMENT_CHANGED"
            ? "Hasil Resmi Berubah"
            : "Rekonsiliasi Koreksi"
        }
      >
        {confirmModal?.type === "ASSESSMENT_CHANGED" ? (
          <Stack>
            <Alert color="orange" variant="light">
              Matriks atau selera berubah sejak hasil diajukan. Nilai final akan
              dihitung ulang dari konfigurasi terbaru. Tinjau perubahan sebelum
              melanjutkan.
            </Alert>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setConfirmModal(null)}>Batal</Button>
              <Button onClick={confirmFinalize}>Tinjau &amp; Finalisasi</Button>
            </Group>
          </Stack>
        ) : (
          <Stack>
            <Alert color="red" variant="light">
              Penerus #{confirmModal?.successorId} berstatus{" "}
              {confirmModal?.successorStatus}. Pilih keputusan rekonsiliasi dan
              tuliskan alasannya. Sistem tidak akan mengubah penerus yang sudah
              disahkan secara otomatis.
            </Alert>
            <Select
              label="Keputusan rekonsiliasi *"
              value={reconcileDecision}
              onChange={(value) => setReconcileDecision(value ?? "KEEP_ACTIVE_CHAIN")}
              data={(confirmModal?.options ?? ["KEEP_ACTIVE_CHAIN", "MARK_FOR_REVIEW"]).map(
                (option) => ({
                  value: option,
                  label:
                    option === "KEEP_ACTIVE_CHAIN"
                      ? "Pertahankan rantai aktif"
                      : option === "MARK_FOR_REVIEW"
                      ? "Tandai untuk ditinjau"
                      : option,
                })
              )}
            />
            <Textarea
              label="Catatan rekonsiliasi *"
              minRows={3}
              value={reconcileNote}
              onChange={(event) => setReconcileNote(event.currentTarget.value)}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setConfirmModal(null)}>Batal</Button>
              <Button onClick={confirmFinalize}>Simpan &amp; Finalisasi</Button>
            </Group>
          </Stack>
        )}
      </Modal>

    </Stack>
  );
}

function warnaToMantine(warna?: string | null) {
  switch (String(warna ?? "").toLowerCase()) {
    case "biru":
    case "blue":
      return "blue";
    case "hijau":
    case "green":
      return "green";
    case "kuning":
    case "yellow":
      return "yellow";
    case "jingga":
    case "oranye":
    case "orange":
      return "orange";
    case "merah":
    case "red":
      return "red";
    default:
      return "gray";
  }
}

function statusColor(status: string) {
  switch (status) {
    case "SUBMITTED":
      return "blue";
    case "RETURNED":
      return "red";
    case "FINAL":
      return "green";
    case "SUPERSEDED":
      return "gray";
    case "BELUM_DIISI":
      return "orange";
    default:
      return "yellow";
  }
}

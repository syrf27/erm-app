"use client";

import { useState, useMemo, useEffect } from "react";
import { useCustom, useCreate, useDelete, useUpdate, useGetIdentity } from "@refinedev/core";
import { useDebouncedValue } from "@mantine/hooks";
import {
  Title,
  Button,
  Group,
  Loader,
  Center,
  Stack,
  Text,
  Card,
  Modal,
  TextInput,
  Select,
  Table,
  Badge,
  ActionIcon,
  SegmentedControl,
  ScrollArea,
  SimpleGrid,
  ThemeIcon,
  Tooltip,
  Anchor,
  Progress,
  CloseButton,
  Divider,
  Box,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconSearch,
  IconFileText,
  IconPlus,
  IconLink,
  IconExternalLink,
  IconTrash,
  IconCalendar,
  IconPencil,
  IconSparkles,
  IconBulb,
  IconFolders,
  IconBook,
  IconFileCheck,
  IconReport,
  IconFileSearch,
  IconAlertCircle,
  IconRefresh,
} from "@tabler/icons-react";
import { useYear } from "@/lib/year-context";
import { FileDropUpload } from "@/components/file-drop-upload";
import { Pagination } from "@/components/pagination";
import { getSafeDocumentHref, isSafeAppUrl } from "@/lib/safe-url";

interface RepositoryFile {
  id: string; // e.g. "manual-1" or "bukti-12"
  title: string;
  url: string;
  category: "pedoman" | "bukti_dukung" | "laporan";
  tahun: number;
  uploader: string;
  createdAt: string;
  relatedRisk?: string;
  summary?: string | null;
  searchMethod?: "browse" | "semantic" | "text";
  matchReason?: string;
  matchScore?: number;
}

interface RepositoryResponse {
  data: RepositoryFile[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const AI_FEATURES_ENABLED = true;

const categoryMeta: Record<RepositoryFile["category"], { label: string; color: string }> = {
  pedoman: { label: "Pedoman", color: "grape" },
  bukti_dukung: { label: "Mitigasi", color: "teal" },
  laporan: { label: "Laporan", color: "orange" },
};

const folders = [
  { key: "all", label: "Semua Berkas", description: "Seluruh dokumen repositori", color: "blue", icon: IconFolders },
  { key: "pedoman", label: "Pedoman & Kebijakan", description: "SOP, kebijakan, dan panduan", color: "grape", icon: IconBook },
  { key: "bukti_dukung", label: "Bukti Dukung Mitigasi", description: "Bukti pelaksanaan mitigasi", color: "teal", icon: IconFileCheck },
  { key: "laporan", label: "Laporan & Risalah", description: "Laporan dan risalah rapat", color: "orange", icon: IconReport },
] as const;

export default function RepositoryPage() {
  const { tahunDari } = useYear();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [selectedYear, setSelectedYear] = useState<string>(String(tahunDari || new Date().getFullYear()));
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Upload Modal State
  const [uploadOpened, setUploadOpened] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCat, setUploadCat] = useState("pedoman");
  const [uploadYear, setUploadYear] = useState(String(tahunDari || new Date().getFullYear()));
  const [uploadDocType, setUploadDocType] = useState<"link" | "upload">("link");
  const [uploadDocLink, setUploadDocLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string } | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Summary State
  const [summaryOpened, setSummaryOpened] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState<string | null>(null);
  const [summaryDocTitle, setSummaryDocTitle] = useState("");

  // Custom Delete Modal State
  const [deleteConfirmOpened, setDeleteConfirmOpened] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<{ id: number; title: string } | null>(null);

  const handleViewSummary = async (file: RepositoryFile) => {
    setSummaryDocTitle(file.title);
    setSummaryOpened(true);

    if (file.summary && file.summary.trim().length > 0) {
      setSelectedSummary(file.summary);
      return;
    }

    setSummaryLoading(true);
    setSelectedSummary(null);

    try {
      const res = await fetch("/api/custom-repository/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: file.id }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Gagal meringkas dokumen");
      }

      const data = await res.json();
      setSelectedSummary(data.summary);
      refetch();
    } catch (e: any) {
      notifications.show({
        title: "Gagal Meringkas",
        message: e?.message ?? "Terjadi kesalahan saat memproses dokumen",
        color: "red",
      });
      setSummaryOpened(false);
    } finally {
      setSummaryLoading(false);
    }
  };

  // Queries
  const { data: identity } = useGetIdentity<any>();
  const result = useCustom<RepositoryResponse>({
    url: "/api/custom-repository",
    method: "get",
    config: {
      query: {
        search: debouncedSearch,
        tahun: selectedYear,
        category: selectedCategory === "all" ? "" : selectedCategory,
        page: currentPage,
        pageSize,
      },
    },
  });

  const { mutate: createMutate } = useCreate();
  const { mutate: deleteMutate } = useDelete();
  const { mutate: updateMutate } = useUpdate();

  const repositoryResult = result.result?.data as unknown as RepositoryResponse | RepositoryFile[] | undefined;
  const files = Array.isArray(repositoryResult) ? repositoryResult : repositoryResult?.data ?? [];
  const totalFiles = Array.isArray(repositoryResult) ? repositoryResult.length : repositoryResult?.total ?? 0;
  const isLoading = result.query.isLoading;
  const isError = result.query.isError;
  const searchPending = debouncedSearch.trim().length > 0 && (isLoading || result.query.isFetching);
  const refetch = result.query.refetch;
  const isSearching = debouncedSearch.trim().length > 0;
  const hasActiveFilter = isSearching || selectedCategory !== "all";
  const [selectedSearchFileId, setSelectedSearchFileId] = useState<string | null>(null);
  const selectedSearchFile = useMemo(() => {
    if (!isSearching || files.length === 0) return null;
    return files.find((file) => file.id === selectedSearchFileId) ?? files[0];
  }, [files, isSearching, selectedSearchFileId]);

  useEffect(() => {
    if (!result.query.isFetching && !Array.isArray(repositoryResult) && repositoryResult?.page && repositoryResult.page !== currentPage) {
      setCurrentPage(repositoryResult.page);
    }
  }, [currentPage, repositoryResult, result.query.isFetching]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, selectedYear, selectedCategory]);

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  // File Upload Logic
  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Gagal mengunggah berkas");
      const data = await res.json();

      setUploadedFile({ name: data.filename, url: data.url });
      notifications.show({
        title: "Berhasil",
        message: "Berkas berhasil diunggah",
        color: "green",
      });
    } catch (e: any) {
      notifications.show({
        title: "Gagal",
        message: e?.message ?? "Gagal mengunggah berkas",
        color: "red",
      });
    } finally {
      setUploading(false);
    }
  };

  // Save manual document upload or edit
  const handleSaveUpload = () => {
    if (!uploadTitle.trim()) {
      notifications.show({ title: "Validasi Gagal", message: "Judul dokumen harus diisi", color: "orange" });
      return;
    }

    const docUrl = uploadDocType === "upload" ? uploadedFile?.url : uploadDocLink;
    if (!docUrl) {
      notifications.show({ title: "Validasi Gagal", message: "Dokumen atau tautan harus disediakan", color: "orange" });
      return;
    }

    if (!isSafeAppUrl(docUrl)) {
      notifications.show({
        title: "Tautan Tidak Aman",
        message: "Gunakan tautan http://, https://, atau berkas internal aplikasi.",
        color: "orange",
      });
      return;
    }

    const payload = {
      title: uploadTitle.trim(),
      url: docUrl.trim(),
      category: uploadCat,
      tahun: parseInt(uploadYear, 10),
      uploader: identity?.name || identity?.email || "Administrator",
    };

    if (editingId !== null) {
      updateMutate(
        {
          resource: "repositori",
          id: editingId,
          values: {
            title: payload.title,
            url: payload.url,
            category: payload.category,
            tahun: payload.tahun,
          },
          successNotification: {
            message: "Dokumen berhasil diperbarui",
            type: "success" as const,
          },
          errorNotification: {
            message: "Gagal memperbarui dokumen",
            type: "error" as const,
          },
        },
        {
          onSuccess: () => {
            setUploadOpened(false);
            setUploadTitle("");
            setUploadDocLink("");
            setUploadedFile(null);
            setEditingId(null);
            refetch();
          },
        }
      );
    } else {
      createMutate(
        {
          resource: "repositori",
          values: payload,
          successNotification: {
            message: "Dokumen berhasil ditambahkan ke repositori",
            type: "success" as const,
          },
          errorNotification: {
            message: "Gagal menambahkan dokumen",
            type: "error" as const,
          },
        },
        {
          onSuccess: () => {
            setUploadOpened(false);
            setUploadTitle("");
            setUploadDocLink("");
            setUploadedFile(null);
            refetch();
          },
        }
      );
    }
  };

  // Edit manual document
  const handleEditFile = (file: RepositoryFile) => {
    const realId = parseInt(file.id.replace("manual-", ""), 10);
    setEditingId(realId);
    setUploadTitle(file.title);
    setUploadCat(file.category);
    setUploadYear(String(file.tahun));
    const isLocalUpload = file.url.startsWith("/uploads/") || file.url.startsWith("/api/uploads/");
    if (isLocalUpload) {
      setUploadDocType("upload");
      const cleanName = file.url.replace("/api/uploads/", "").replace("/uploads/", "").split("_").slice(1).join("_");
      setUploadedFile({ name: cleanName || "File Terunggah", url: file.url });
      setUploadDocLink("");
    } else {
      setUploadDocType("link");
      setUploadDocLink(file.url);
      setUploadedFile(null);
    }
    setUploadOpened(true);
  };

  // Delete manual document
  const handleDeleteFile = (file: RepositoryFile) => {
    if (!file.id.startsWith("manual-")) return;
    const realId = parseInt(file.id.replace("manual-", ""), 10);
    setFileToDelete({ id: realId, title: file.title });
    setDeleteConfirmOpened(true);
  };

  const confirmDeleteFile = () => {
    if (fileToDelete === null) return;
    deleteMutate(
      {
        resource: "repositori",
        id: fileToDelete.id,
        successNotification: {
          message: "Dokumen berhasil dihapus",
          type: "success" as const,
        },
        errorNotification: {
          message: "Gagal menghapus dokumen",
          type: "error" as const,
        },
      },
      {
        onSuccess: () => {
          refetch();
          setDeleteConfirmOpened(false);
          setFileToDelete(null);
        },
      }
    );
  };

  const openUploadModal = () => {
    setEditingId(null);
    setUploadTitle("");
    setUploadCat("pedoman");
    setUploadDocType("link");
    setUploadDocLink("");
    setUploadedFile(null);
    setUploadYear(selectedYear);
    setUploadOpened(true);
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("all");
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <div>
          <Title order={3}>Repositori Dokumen</Title>
          <Text size="xs" c="dimmed" mt={4}>
            Pusat penyimpanan, pengarsipan, dan pencarian berkas kebijakan serta bukti dukung mitigasi risiko.
          </Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={openUploadModal}>
          Upload Dokumen
        </Button>
      </Group>

      {/* Folders Navigation Bar */}
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
        {folders.map((f) => {
          const active = selectedCategory === f.key;
          const FolderIcon = f.icon;
          return (
            <Button
              key={f.key}
              variant={active ? "light" : "default"}
              color={f.color}
              onClick={() => setSelectedCategory(f.key)}
              aria-pressed={active}
              h="auto"
              py="sm"
              px="md"
              radius="md"
              justify="flex-start"
              leftSection={<FolderIcon size={20} />}
              styles={{ inner: { justifyContent: "flex-start" }, label: { width: "100%", textAlign: "left" } }}
            >
              <Stack gap={0} align="flex-start">
                <Text size="sm" fw={active ? 700 : 600}>{f.label}</Text>
                <Text size="xs" c="dimmed">{f.description}</Text>
              </Stack>
            </Button>
          );
        })}
      </SimpleGrid>

      <div
        className="repository-search-layout"
        style={{
          gridTemplateColumns: AI_FEATURES_ENABLED && isSearching && (files.length > 0 || searchPending) ? "minmax(0, 1fr) minmax(280px, 360px)" : "1fr",
          gap: 16,
          alignItems: "start",
        }}
      >
        <Card withBorder padding="0" radius="md" style={{ overflow: "hidden", minWidth: 0 }}>
          <Group p="md" gap="sm" align="flex-end" justify="space-between" wrap="wrap">
            <Group gap="xs" align="center" wrap="nowrap">
              <ThemeIcon color="blue" variant="light" size="md" radius="md">
                <IconFileSearch size={18} />
              </ThemeIcon>
              <div>
                <Group gap="xs" wrap="nowrap">
                  <Text size="sm" fw={700}>Cari Dokumen</Text>
                  {!isLoading && !isError && hasActiveFilter && (
                    <Badge size="xs" variant="light" color={searchPending ? "gray" : "blue"}>
                      {searchPending ? "Mencari..." : `${totalFiles} hasil`}
                    </Badge>
                  )}
                </Group>
                <Text size="xs" c="dimmed">Judul, risiko, atau isi berkas</Text>
              </div>
            </Group>

            <Group gap="sm" align="flex-end" wrap="wrap">
              <TextInput
                label="Kata kunci"
                placeholder="Cari dokumen"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                leftSection={<IconSearch size={16} />}
                rightSection={
                  search ? <CloseButton aria-label="Hapus kata kunci" onClick={() => setSearch("")} /> : undefined
                }
                style={{ width: 300, maxWidth: "100%" }}
              />
              <Select
                label="Tahun"
                value={selectedYear}
                onChange={(val) => setSelectedYear(val || String(tahunDari))}
                data={[
                  { value: "2024", label: "Tahun 2024" },
                  { value: "2025", label: "Tahun 2025" },
                  { value: "2026", label: "Tahun 2026" },
                ]}
                style={{ width: 140 }}
              />
              {hasActiveFilter && (
                <Tooltip label="Reset pencarian dan kategori">
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label="Reset pencarian dan kategori"
                    onClick={resetFilters}
                  >
                    <IconRefresh size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
          </Group>

          <Divider />

          <div className="repository-desktop-table">
            {isLoading || searchPending ? (
              <Center h={200}>
                <Loader />
              </Center>
            ) : isError ? (
              <Center h={220}>
                <Stack gap="xs" align="center" style={{ maxWidth: 380 }}>
                  <IconAlertCircle size={36} color="var(--mantine-color-red-6)" />
                  <Text fw={600}>Gagal memuat dokumen</Text>
                  <Text size="sm" c="dimmed" ta="center">
                    Terjadi kesalahan saat mengambil data repositori. Periksa koneksi lalu coba lagi.
                  </Text>
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={<IconRefresh size={14} />}
                    onClick={() => refetch()}
                  >
                    Coba lagi
                  </Button>
                </Stack>
              </Center>
            ) : files.length === 0 ? (
              <Center h={220}>
                <Stack gap="xs" align="center" style={{ maxWidth: 400 }}>
                  <IconFileText size={40} color="var(--mantine-color-gray-4)" />
                  <Text fw={600}>
                    {hasActiveFilter ? "Tidak ada dokumen yang cocok" : "Repositori masih kosong"}
                  </Text>
                  <Text size="sm" c="dimmed" ta="center">
                    {hasActiveFilter
                      ? "Coba kata kunci lain, ganti kategori, atau reset filter."
                      : "Unggah dokumen pertama untuk mulai membangun repositori."}
                  </Text>
                  {hasActiveFilter ? (
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconRefresh size={14} />}
                      onClick={resetFilters}
                    >
                      Reset filter
                    </Button>
                  ) : (
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconPlus size={14} />}
                      onClick={openUploadModal}
                    >
                      Upload Dokumen
                    </Button>
                  )}
                </Stack>
              </Center>
            ) : (
              <ScrollArea type="auto">
                <Table
                  striped
                  highlightOnHover
                  withTableBorder
                  verticalSpacing="sm"
                  horizontalSpacing="sm"
                  miw={980}
                  style={{ fontSize: 13 }}
                >
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th style={{ width: 40, textAlign: "center" }}>No</Table.Th>
                      <Table.Th>Nama Dokumen / Berkas</Table.Th>
                      <Table.Th style={{ width: 150 }}>Kategori</Table.Th>
                      <Table.Th>Risiko Terkait</Table.Th>
                      <Table.Th style={{ width: 140 }}>Tanggal Upload</Table.Th>
                      <Table.Th style={{ width: 130 }}>Uploader</Table.Th>
                      <Table.Th style={{ width: 160, textAlign: "center" }}>Aksi</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {files.map((file: RepositoryFile, idx: number) => {
                      const documentUrl = getSafeDocumentHref(file.url);
                      const meta = categoryMeta[file.category];
                      const isCreator =
                        file.id.startsWith("manual-") &&
                        (file.uploader === identity?.name ||
                          file.uploader === identity?.email ||
                          identity?.role?.name?.toLowerCase() === "admin" ||
                          identity?.roleName?.toLowerCase() === "admin");

                      return (
                        <Table.Tr
                          key={file.id}
                          onClick={() => {
                            if (AI_FEATURES_ENABLED && isSearching) setSelectedSearchFileId(file.id);
                          }}
                          style={{
                            cursor: AI_FEATURES_ENABLED && isSearching ? "pointer" : undefined,
                            outline:
                              AI_FEATURES_ENABLED && isSearching && selectedSearchFile?.id === file.id
                                ? "2px solid color-mix(in srgb, var(--mantine-color-blue-filled), transparent 35%)"
                                : undefined,
                            outlineOffset: -2,
                          }}
                        >
                          <Table.Td align="center">{(currentPage - 1) * pageSize + idx + 1}</Table.Td>
                          <Table.Td>
                            <Group gap="xs" wrap="nowrap" align="flex-start">
                              <IconFileText
                                size={18}
                                color="var(--mantine-color-blue-5)"
                                style={{ flexShrink: 0, marginTop: 2 }}
                              />
                              {documentUrl ? (
                                <Anchor
                                  href={documentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  underline="hover"
                                  size="sm"
                                  fw={600}
                                  onClick={(event) => event.stopPropagation()}
                                  style={{ overflowWrap: "anywhere" }}
                                >
                                  {file.title}
                                </Anchor>
                              ) : (
                                <Text size="sm" fw={600} style={{ overflowWrap: "anywhere" }}>
                                  {file.title}
                                </Text>
                              )}
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Badge size="sm" color={meta.color} variant="light">
                              {meta.label}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            {file.relatedRisk ? (
                              <Text size="xs" c="dimmed">
                                {file.relatedRisk}
                              </Text>
                            ) : (
                              <Text size="xs" c="dimmed" fs="italic">
                                Dokumen umum, tidak terkait risiko spesifik
                              </Text>
                            )}
                          </Table.Td>
                          <Table.Td>
                            <Group gap="xs" wrap="nowrap">
                              <IconCalendar size={14} color="var(--mantine-color-dimmed)" />
                              <Text size="xs">
                                {new Date(file.createdAt).toLocaleDateString("id-ID", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </Text>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs" fw={500}>
                              {file.uploader}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Group gap={2} justify="center" wrap="nowrap">
                              <Tooltip label="Buka dokumen">
                                <ActionIcon
                                  component="a"
                                  href={documentUrl ?? undefined}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  color="blue"
                                  variant="subtle"
                                  aria-label="Buka dokumen"
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  <IconExternalLink size={16} />
                                </ActionIcon>
                              </Tooltip>
                              {AI_FEATURES_ENABLED && isSearching && (
                                <Tooltip label="Alasan rekomendasi">
                                  <ActionIcon
                                    color="blue"
                                    variant="subtle"
                                    aria-label="Lihat alasan rekomendasi"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setSelectedSearchFileId(file.id);
                                    }}
                                  >
                                    <IconBulb size={16} />
                                  </ActionIcon>
                                </Tooltip>
                              )}
                              {AI_FEATURES_ENABLED && (
                                <Tooltip label="Ringkasan AI">
                                  <ActionIcon
                                    color="grape"
                                    variant="subtle"
                                    aria-label="Lihat ringkasan AI"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      handleViewSummary(file);
                                    }}
                                  >
                                    <IconSparkles size={16} />
                                  </ActionIcon>
                                </Tooltip>
                              )}
                              {isCreator && (
                                <>
                                  <Tooltip label="Edit dokumen">
                                    <ActionIcon
                                      color="yellow"
                                      variant="subtle"
                                      aria-label="Edit dokumen"
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        handleEditFile(file);
                                      }}
                                    >
                                      <IconPencil size={16} />
                                    </ActionIcon>
                                  </Tooltip>
                                  <Tooltip label="Hapus dokumen">
                                    <ActionIcon
                                      color="red"
                                      variant="subtle"
                                      aria-label="Hapus dokumen"
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        handleDeleteFile(file);
                                      }}
                                    >
                                      <IconTrash size={16} />
                                    </ActionIcon>
                                  </Tooltip>
                                </>
                              )}
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            )}
          </div>

          <Stack className="repository-mobile-list" gap="sm" p="sm">
            {isLoading || searchPending ? (
              <Card withBorder padding="md" radius="md">
                <Center h={120}>
                  <Loader />
                </Center>
              </Card>
            ) : isError ? (
              <Card withBorder padding="md" radius="md">
                <Stack gap="xs" align="center">
                  <IconAlertCircle size={34} color="var(--mantine-color-red-6)" />
                  <Text size="sm" fw={600} ta="center">Gagal memuat dokumen</Text>
                  <Text size="xs" c="dimmed" ta="center">
                    Terjadi kesalahan saat mengambil data repositori.
                  </Text>
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={<IconRefresh size={14} />}
                    onClick={() => refetch()}
                  >
                    Coba lagi
                  </Button>
                </Stack>
              </Card>
            ) : files.length === 0 ? (
              <Card withBorder padding="md" radius="md">
                <Stack gap="xs" align="center">
                  <IconFileText size={34} color="var(--mantine-color-gray-4)" />
                  <Text size="sm" fw={600} ta="center">
                    {hasActiveFilter ? "Tidak ada dokumen yang cocok" : "Repositori masih kosong"}
                  </Text>
                  <Text size="sm" c="dimmed" ta="center">
                    {hasActiveFilter
                      ? "Coba kata kunci lain atau reset filter."
                      : "Unggah dokumen pertama untuk mulai membangun repositori."}
                  </Text>
                  {hasActiveFilter ? (
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconRefresh size={14} />}
                      onClick={resetFilters}
                    >
                      Reset filter
                    </Button>
                  ) : (
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconPlus size={14} />}
                      onClick={openUploadModal}
                    >
                      Upload Dokumen
                    </Button>
                  )}
                </Stack>
              </Card>
            ) : (
              files.map((file: RepositoryFile, idx: number) => {
                const meta = categoryMeta[file.category];
                const documentUrl = getSafeDocumentHref(file.url);
                const isCreator =
                  file.id.startsWith("manual-") &&
                  (file.uploader === identity?.name ||
                    file.uploader === identity?.email ||
                    identity?.role?.name?.toLowerCase() === "admin" ||
                    identity?.roleName?.toLowerCase() === "admin");

                return (
                  <Card
                    key={file.id}
                    withBorder
                    padding="sm"
                    radius="md"
                    style={{
                      borderColor:
                        AI_FEATURES_ENABLED && isSearching && selectedSearchFile?.id === file.id
                          ? "var(--mantine-color-blue-filled)"
                          : "var(--mantine-color-default-border)",
                    }}
                  >
                    <Stack gap="sm">
                      <Group justify="space-between" align="flex-start" wrap="nowrap">
                        <Group gap="xs" align="flex-start" wrap="nowrap" style={{ minWidth: 0 }}>
                          <IconFileText size={18} color="var(--mantine-color-blue-5)" style={{ flexShrink: 0, marginTop: 2 }} />
                          <Stack gap={4} style={{ minWidth: 0 }}>
                            {documentUrl ? (
                              <Anchor
                                href={documentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                underline="hover"
                                size="sm"
                                fw={700}
                                style={{ wordBreak: "break-word" }}
                              >
                                {file.title}
                              </Anchor>
                            ) : (
                              <Text size="sm" fw={700} style={{ wordBreak: "break-word" }}>
                                {file.title}
                              </Text>
                            )}
                            <Text size="xs" c="dimmed">
                              No. {(currentPage - 1) * pageSize + idx + 1}
                            </Text>
                          </Stack>
                        </Group>
                        <Badge color={meta.color} variant="light" size="sm">
                          {meta.label}
                        </Badge>
                      </Group>

                      <Stack gap={4}>
                        <Text size="xs" c="dimmed" fw={600}>
                          Risiko Terkait
                        </Text>
                        <Text size="xs" c="dimmed" fs={file.relatedRisk ? undefined : "italic"}>
                          {file.relatedRisk || "Dokumen umum, tidak terkait risiko spesifik"}
                        </Text>
                      </Stack>

                      <Group gap="xs">
                        <Badge variant="outline" color="gray" leftSection={<IconCalendar size={12} />}>
                          {new Date(file.createdAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </Badge>
                        <Badge variant="outline" color="gray">
                          {file.uploader}
                        </Badge>
                      </Group>

                      {AI_FEATURES_ENABLED && isSearching && (
                        <Text size="xs" c="dimmed">
                          Pilih Alasan untuk melihat kenapa dokumen ini muncul di hasil pencarian.
                        </Text>
                      )}

                      <Group gap="xs" wrap="wrap">
                        {AI_FEATURES_ENABLED && isSearching && (
                          <Button
                            variant="light"
                            color="blue"
                            size="sm"
                            h={44}
                            leftSection={<IconBulb size={16} />}
                            onClick={() => setSelectedSearchFileId(file.id)}
                          >
                            Alasan
                          </Button>
                        )}
                        <Button
                          component="a"
                          href={documentUrl ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          variant="light"
                          size="sm"
                          h={44}
                          leftSection={<IconExternalLink size={16} />}
                        >
                          Buka
                        </Button>
                        {AI_FEATURES_ENABLED && (
                          <Button
                            variant="light"
                            color="grape"
                            size="sm"
                            h={44}
                            leftSection={<IconSparkles size={16} />}
                            onClick={() => handleViewSummary(file)}
                          >
                            Ringkasan
                          </Button>
                        )}
                        {isCreator && (
                          <>
                            <Tooltip label="Edit dokumen">
                              <ActionIcon
                                size={44}
                                color="yellow"
                                variant="light"
                                aria-label="Edit dokumen"
                                onClick={() => handleEditFile(file)}
                              >
                                <IconPencil size={18} />
                              </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Hapus dokumen">
                              <ActionIcon
                                size={44}
                                color="red"
                                variant="light"
                                aria-label="Hapus dokumen"
                                onClick={() => handleDeleteFile(file)}
                              >
                                <IconTrash size={18} />
                              </ActionIcon>
                            </Tooltip>
                          </>
                        )}
                      </Group>
                    </Stack>
                  </Card>
                );
              })
            )}
          </Stack>

          {totalFiles > 0 && (
            <Box p="sm" style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}>
              <Pagination
                current={currentPage}
                total={totalFiles}
                pageSize={pageSize}
                onChange={setCurrentPage}
                onPageSizeChange={handlePageSizeChange}
                showSizeChanger
                showTotal
                totalText={(total, range) =>
                  `Menampilkan ${range[0]}-${range[1]} dari ${total} dokumen`
                }
              />
            </Box>
          )}
        </Card>

        {AI_FEATURES_ENABLED && isSearching && (searchPending || selectedSearchFile) && (
          <Card
            className="repository-search-insight-pane"
            withBorder
            padding="md"
            radius="md"
            style={{
              position: "sticky",
              top: 88,
              borderColor: "color-mix(in srgb, var(--mantine-color-blue-filled), transparent 70%)",
            }}
          >
            {searchPending ? <Center h={160}><Stack align="center" gap="sm"><Loader size="sm" /><Text size="sm" c="dimmed">Mencari dokumen dan menyiapkan alasan rekomendasi...</Text></Stack></Center> : selectedSearchFile && <Stack gap="md">
              <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Group gap="xs" align="flex-start" wrap="nowrap">
                  <ThemeIcon color="blue" size="lg" radius="md">
                    <IconBulb size={18} />
                  </ThemeIcon>
                  <div>
                    <Text size="sm" fw={700}>
                      Alasan Rekomendasi
                    </Text>
                    <Text size="xs" c="dimmed">
                      Kenapa dokumen ini masuk hasil pencarian
                    </Text>
                  </div>
                </Group>
                <Badge color={selectedSearchFile.searchMethod === "semantic" ? "blue" : "gray"} variant="light">
                  {selectedSearchFile.searchMethod === "semantic" ? "Makna" : "Kata kunci"}
                </Badge>
              </Group>

              <Stack gap={4}>
                <Text size="xs" c="dimmed" fw={600}>
                  Dokumen terpilih
                </Text>
                <Text size="sm" fw={700} style={{ lineHeight: 1.35 }}>
                  {selectedSearchFile.title}
                </Text>
              </Stack>

              {selectedSearchFile.searchMethod === "semantic" && typeof selectedSearchFile.matchScore === "number" && (
                <Card withBorder padding="sm" radius="md">
                  <Group justify="space-between" mb={6}>
                    <Text size="xs" c="dimmed">Tingkat relevansi</Text>
                    <Text size="sm" fw={700}>{selectedSearchFile.matchScore}%</Text>
                  </Group>
                  <Progress
                    value={selectedSearchFile.matchScore}
                    color={
                      selectedSearchFile.matchScore >= 75
                        ? "teal"
                        : selectedSearchFile.matchScore >= 50
                        ? "blue"
                        : "gray"
                    }
                    size="sm"
                    radius="xl"
                    aria-label={`Tingkat relevansi ${selectedSearchFile.matchScore}%`}
                  />
                </Card>
              )}

              <Text size="sm" style={{ lineHeight: 1.55 }}>
                {selectedSearchFile.matchReason || "Dokumen ini cocok dengan pencarian berdasarkan data yang tersedia."}
              </Text>

              <Stack gap="xs">
                <Group gap="xs">
                  <Badge color={categoryMeta[selectedSearchFile.category].color} variant="light">
                    {categoryMeta[selectedSearchFile.category].label}
                  </Badge>
                  <Badge variant="outline">{selectedSearchFile.tahun}</Badge>
                </Group>
                {selectedSearchFile.relatedRisk && (
                  <Text size="xs" c="dimmed">
                    Risiko terkait: {selectedSearchFile.relatedRisk}
                  </Text>
                )}
              </Stack>

              <Group gap="xs" grow>
                <Button
                  component="a"
                  href={getSafeDocumentHref(selectedSearchFile.url) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="light"
                  size="xs"
                  leftSection={<IconExternalLink size={14} />}
                >
                  Buka
                </Button>
                <Button
                  variant="light"
                  color="grape"
                  size="xs"
                  leftSection={<IconSparkles size={14} />}
                  onClick={() => handleViewSummary(selectedSearchFile)}
                >
                  Ringkasan
                </Button>
              </Group>
            </Stack>}
          </Card>
        )}
      </div>

      {/* Manual Upload Modal */}
      <Modal opened={uploadOpened} onClose={() => setUploadOpened(false)} title={editingId !== null ? "Edit Dokumen" : "Unggah Dokumen Baru"} radius="md">
        <Stack gap="md">
          <TextInput
            label="Judul Dokumen"
            placeholder="Contoh: Pedoman Manajemen Risiko Pusdiklat"
            required
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.currentTarget.value)}
          />

          <Select
            label="Folder Kategori"
            value={uploadCat}
            onChange={(val) => setUploadCat(val || "pedoman")}
            data={[
              { value: "pedoman", label: "Pedoman & Kebijakan" },
              { value: "bukti_dukung", label: "Bukti Dukung Mitigasi" },
              { value: "laporan", label: "Laporan & Risalah" },
            ]}
          />

          <Select
            label="Tahun Risiko"
            value={uploadYear}
            onChange={(val) => setUploadYear(val || String(tahunDari || new Date().getFullYear()))}
            data={[
              { value: "2024", label: "Tahun 2024" },
              { value: "2025", label: "Tahun 2025" },
              { value: "2026", label: "Tahun 2026" },
            ]}
          />

          <Stack gap={2}>
            <Text size="xs" fw={500}>
              Metode Input Dokumen
            </Text>
            <SegmentedControl
              value={uploadDocType}
              onChange={(val: any) => setUploadDocType(val)}
              data={[
                { label: "Tautan Link", value: "link" },
                { label: "Upload Berkas", value: "upload" },
              ]}
            />
          </Stack>

          {uploadDocType === "link" ? (
            <TextInput
              label="Tautan (Link)"
              placeholder="https://drive.google.com/..."
              value={uploadDocLink}
              onChange={(e) => setUploadDocLink(e.currentTarget.value)}
              rightSection={<IconLink size={16} color="var(--mantine-color-dimmed)" />}
            />
          ) : (
            <Stack gap="xs">
              <Text size="xs" fw={500} c="dimmed">
                Pilih berkas sesuai folder kategori yang dipilih
              </Text>
              <FileDropUpload
                loading={uploading}
                currentFileName={uploadedFile?.name}
                helperText="Klik area ini atau tarik berkas dokumen dari komputer Anda"
                onFileSelect={handleFileUpload}
              />
            </Stack>
          )}

          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={() => setUploadOpened(false)}>
              Batal
            </Button>
            <Button
              onClick={handleSaveUpload}
              disabled={uploadDocType === "upload" && uploading}
            >
              {editingId !== null ? "Simpan Perubahan" : "Simpan Berkas"}
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Document Summary Modal */}
      <Modal opened={AI_FEATURES_ENABLED && summaryOpened} onClose={() => setSummaryOpened(false)} title="Ringkasan Dokumen AI" size="lg" radius="md">
        <Stack gap="md">
          <Text fw={600} size="sm">{summaryDocTitle}</Text>
          {summaryLoading ? (
            <Center h={150}>
              <Stack align="center" gap="sm">
                <Loader size="md" color="grape" />
                <Text size="xs" c="dimmed">Sedang membaca dan menganalisis berkas menggunakan AI...</Text>
              </Stack>
            </Center>
          ) : (
            <Card withBorder padding="md" radius="md" style={{ lineHeight: 1.6, fontSize: 13.5 }}>
              <div style={{ wordBreak: "break-word" }}>
                {renderMarkdownToReact(selectedSummary || "")}
              </div>
            </Card>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setSummaryOpened(false)}>Tutup</Button>
          </Group>
        </Stack>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal 
        opened={deleteConfirmOpened} 
        onClose={() => setDeleteConfirmOpened(false)} 
        title={<Text fw={600} size="md">Konfirmasi Hapus</Text>}
        centered
        size="sm"
        radius="md"
      >
        <Stack gap="md">
          {fileToDelete?.title && (
            <Text size="sm" fw={600}>
              {fileToDelete.title}
            </Text>
          )}
          <Text size="sm" c="dimmed">
            Apakah Anda yakin ingin menghapus dokumen ini dari repositori? Tindakan ini tidak dapat dibatalkan.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={() => setDeleteConfirmOpened(false)}>
              Batal
            </Button>
            <Button color="red" onClick={confirmDeleteFile}>
              Hapus Dokumen
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

// Custom Markdown formatter to render headers, lists, bold text, and tables cleanly in light/dark themes
function renderMarkdownToReact(text: string) {
  if (!text) return "Ringkasan kosong.";
  
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    
    // 1. Table Detection
    if (line.trim().startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      
      if (tableLines.length >= 2) {
        // Extract headers
        const headerCells = tableLines[0]
          .split("|")
          .map(c => c.trim())
          .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
          
        // Skip separator line (tableLines[1])
        const bodyLines = tableLines.slice(2);
        
        elements.push(
          <div key={`table-${i}`} style={{ overflowX: "auto", marginTop: 12, marginBottom: 12 }}>
            <Table withTableBorder withColumnBorders highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  {headerCells.map((cell, idx) => (
                    <Table.Th key={idx} style={{ padding: "6px 10px" }}>
                      {parseInlineBold(cell)}
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {bodyLines.map((bLine, rIdx) => {
                  const cells = bLine
                    .split("|")
                    .map(c => c.trim())
                    .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
                  return (
                    <Table.Tr key={rIdx}>
                      {cells.map((cell, cIdx) => (
                        <Table.Td key={cIdx} style={{ padding: "6px 10px" }}>
                          {parseInlineBold(cell)}
                        </Table.Td>
                      ))}
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </div>
        );
        continue;
      }
    }
    
    // 2. Horizontal Rule
    if (line.trim() === "---") {
      elements.push(<hr key={i} style={{ border: 0, borderTop: "1px solid var(--mantine-color-default-border)", margin: "12px 0" }} />);
      i++;
      continue;
    }
    
    // 3. Headings (### or ## or #)
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = parseInlineBold(headingMatch[2]);
      const fontSize = level === 1 ? 19 : level === 2 ? 16 : level === 3 ? 14.5 : 13.5;
      elements.push(
        <Text key={i} fw={700} style={{ fontSize, marginTop: 14, marginBottom: 8, display: "block" }}>
          {content}
        </Text>
      );
      i++;
      continue;
    }
    
    // 4. Unordered list (* or -)
    const listMatch = line.match(/^(\s*)[*\-]\s+(.*)$/);
    if (listMatch) {
      const indentSpace = listMatch[1].length;
      const indent = indentSpace * 8 + 14;
      const content = parseInlineBold(listMatch[2]);
      elements.push(
        <div key={i} style={{ paddingLeft: indent, textIndent: -10, marginBottom: 4, display: "block" }}>
          • {content}
        </div>
      );
      i++;
      continue;
    }

    // 5. Ordered list (1. or 2.)
    const orderedListMatch = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (orderedListMatch) {
      const indentSpace = orderedListMatch[1].length;
      const indent = indentSpace * 8 + 18;
      const num = orderedListMatch[2];
      const content = parseInlineBold(orderedListMatch[3]);
      elements.push(
        <div key={i} style={{ paddingLeft: indent, textIndent: -14, marginBottom: 4, display: "block" }}>
          {num}. {content}
        </div>
      );
      i++;
      continue;
    }
    
    // Default Paragraph line
    elements.push(
      <div key={i} style={{ minHeight: line.trim() === "" ? 8 : "auto", marginBottom: 6, display: "block" }}>
        {parseInlineBold(line)}
      </div>
    );
    i++;
  }
  
  return elements;
}

function parseInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

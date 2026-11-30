"use client";

import { useState, useMemo, useEffect } from "react";
import { useCustom, useCreate, useDelete, useUpdate, useGetIdentity } from "@refinedev/core";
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
  UnstyledButton,
  ScrollArea,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconSearch,
  IconFolder,
  IconFileText,
  IconPlus,
  IconLink,
  IconExternalLink,
  IconTrash,
  IconCalendar,
  IconPencil,
  IconSparkles,
  IconBulb,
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

export default function RepositoryPage() {
  const { tahunDari } = useYear();
  const [search, setSearch] = useState("");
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
  const [fileToDelete, setFileToDelete] = useState<number | null>(null);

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
        search,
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
  const searchPending = search.trim().length > 0 && (isLoading || result.query.isFetching);
  const refetch = result.query.refetch;
  const isSearching = search.trim().length > 0;
  const activeSearchMethod = files.find((file) => file.searchMethod)?.searchMethod;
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
  }, [search, selectedYear, selectedCategory]);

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
  const handleDeleteFile = (idStr: string) => {
    if (!idStr.startsWith("manual-")) return;
    const realId = parseInt(idStr.replace("manual-", ""), 10);
    setFileToDelete(realId);
    setDeleteConfirmOpened(true);
  };

  const confirmDeleteFile = () => {
    if (fileToDelete === null) return;
    deleteMutate(
      {
        resource: "repositori",
        id: fileToDelete,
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

  // Folders layout components
  const folders = [
    { key: "all", label: "Semua Berkas", color: "blue" },
    { key: "pedoman", label: "Pedoman & Kebijakan", color: "grape" },
    { key: "bukti_dukung", label: "Bukti Dukung Mitigasi", color: "teal" },
    { key: "laporan", label: "Laporan & Risalah", color: "orange" },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <div>
          <Title order={3}>Repositori Dokumen</Title>
          <Text size="xs" c="dimmed" mt={4}>
            Pusat penyimpanan, pengarsipan, dan pencarian berkas kebijakan serta bukti dukung mitigasi risiko.
          </Text>
        </div>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => {
            setEditingId(null);
            setUploadTitle("");
            setUploadDocLink("");
            setUploadedFile(null);
            setUploadYear(selectedYear);
            setUploadOpened(true);
          }}
        >
          Upload Dokumen
        </Button>
      </Group>

      {/* Folders Navigation Bar */}
      <Group gap="md">
        {folders.map((f) => (
          <UnstyledButton
            key={f.key}
            onClick={() => setSelectedCategory(f.key)}
            style={{
              flex: "1 1 200px",
              padding: "16px",
              borderRadius: "8px",
              border: `1px solid ${selectedCategory === f.key ? `var(--mantine-color-${f.color}-filled)` : "var(--mantine-color-default-border)"}`,
              backgroundColor: selectedCategory === f.key ? `var(--mantine-color-${f.color}-light)` : "transparent",
              transition: "all 0.2s ease",
            }}
          >
            <Group gap="md" wrap="nowrap">
              <ThemeIcon color={f.color} size="lg" radius="md">
                <IconFolder size={20} />
              </ThemeIcon>
              <div>
                <Text size="sm" fw={600} c={selectedCategory === f.key ? undefined : "dimmed"}>
                  {f.label}
                </Text>
              </div>
            </Group>
          </UnstyledButton>
        ))}
      </Group>

      {/* Search and filters, including AI-assisted document tools. */}
      <Card
        withBorder
        padding="md"
        radius="md"
      >
        <Group align="flex-end" gap="md">
          <Group gap="sm" wrap="nowrap" style={{ flex: "0 1 280px", alignSelf: "center" }}>
            {AI_FEATURES_ENABLED && (
              <ThemeIcon color="blue" size="md" radius="md">
                <IconSparkles size={18} />
              </ThemeIcon>
            )}
            <div>
              <Group gap="xs" wrap="nowrap">
                <Text size="sm" fw={700}>
                  Cari Dokumen
                </Text>
                {AI_FEATURES_ENABLED && isSearching && !searchPending && (
                  <Badge size="xs" variant="light" color="blue">
                    {totalFiles} hasil
                  </Badge>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                Judul dokumen atau risiko terkait
              </Text>
            </div>
          </Group>

          <TextInput
            label="Kata kunci"
            placeholder="Cari dokumen"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            leftSection={<IconSearch size={16} />}
            style={{ flex: "1 1 360px" }}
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
            style={{ flex: "0 0 140px" }}
          />
        </Group>
      </Card>

      <div
        className="repository-search-layout"
        style={{
          gridTemplateColumns: AI_FEATURES_ENABLED && isSearching && (files.length > 0 || searchPending) ? "minmax(0, 1fr) minmax(280px, 360px)" : "1fr",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Documents Explorer Table */}
        <Stack gap="sm">
          <Card
            className="repository-desktop-table"
            withBorder
            padding="0"
            radius="md"
            style={{ overflow: "hidden" }}
          >
            {isLoading || searchPending ? (
              <Center h={200}>
                <Loader />
              </Center>
            ) : files.length === 0 ? (
              <Center h={200}>
                <Stack gap="xs" align="center">
                  <IconFileText size={40} color="var(--mantine-color-gray-4)" />
                  <Text size="sm" c="dimmed">
                    Tidak ada berkas ditemukan di repositori untuk tahun/kategori ini.
                  </Text>
                </Stack>
              </Center>
            ) : (
              <ScrollArea type="auto">
                <Table
                  striped
                  highlightOnHover
                  withTableBorder
                  withColumnBorders
                  verticalSpacing="xs"
                  horizontalSpacing="sm"
                  miw={920}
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
                      <Table.Th style={{ width: 90, textAlign: "center" }}>Aksi</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {files.map((file: RepositoryFile, idx: number) => (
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
                          <Group gap="xs" wrap="nowrap">
                            <IconFileText size={18} color="var(--mantine-color-blue-5)" style={{ flexShrink: 0 }} />
                            <div>
                              <Text size="sm" fw={600}>
                                {file.title}
                              </Text>
                              {AI_FEATURES_ENABLED && isSearching && (
                                <Text size="xs" c="dimmed" mt={4}>
                                  Klik baris untuk melihat alasan rekomendasi
                                </Text>
                              )}
                            </div>
                          </Group>
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            size="sm"
                            color={
                              file.category === "pedoman"
                                ? "grape"
                                : file.category === "bukti_dukung"
                                ? "teal"
                                : "orange"
                            }
                            variant="light"
                          >
                            {file.category === "pedoman"
                              ? "Pedoman"
                              : file.category === "bukti_dukung"
                              ? "Mitigasi"
                              : "Laporan"}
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
                          <Group gap="xs" justify="center" wrap="nowrap">
                            <ActionIcon
                              component="a"
                              href={getSafeDocumentHref(file.url) ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              color="blue"
                              variant="subtle"
                              title="Buka Dokumen"
                            >
                              <IconExternalLink size={16} />
                            </ActionIcon>
                            {AI_FEATURES_ENABLED && <ActionIcon
                              color="grape"
                              variant="subtle"
                              onClick={() => handleViewSummary(file)}
                              title="Lihat Ringkasan AI"
                            >
                              <IconSparkles size={16} />
                            </ActionIcon>}
                            {(() => {
                              const isCreator = file.id.startsWith("manual-") && (
                                file.uploader === identity?.name ||
                                file.uploader === identity?.email ||
                                identity?.role?.name?.toLowerCase() === "admin" ||
                                identity?.roleName?.toLowerCase() === "admin"
                              );
                              if (!isCreator) return null;

                              return (
                                <>
                                  <ActionIcon
                                    color="yellow"
                                    variant="subtle"
                                    onClick={() => handleEditFile(file)}
                                    title="Edit Dokumen"
                                  >
                                    <IconPencil size={16} />
                                  </ActionIcon>
                                  <ActionIcon
                                    color="red"
                                    variant="subtle"
                                    onClick={() => handleDeleteFile(file.id)}
                                    title="Hapus Dokumen"
                                  >
                                    <IconTrash size={16} />
                                  </ActionIcon>
                                </>
                              );
                            })()}
                          </Group>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            )}
          </Card>

          <Stack className="repository-mobile-list" gap="sm">
            {isLoading || searchPending ? (
              <Card withBorder padding="md" radius="md">
                <Center h={120}>
                  <Loader />
                </Center>
              </Card>
            ) : files.length === 0 ? (
              <Card withBorder padding="md" radius="md">
                <Stack gap="xs" align="center">
                  <IconFileText size={34} color="var(--mantine-color-gray-4)" />
                  <Text size="sm" c="dimmed" ta="center">
                    Tidak ada berkas ditemukan di repositori untuk tahun/kategori ini.
                  </Text>
                </Stack>
              </Card>
            ) : (
              files.map((file: RepositoryFile, idx: number) => {
                const categoryColor =
                  file.category === "pedoman"
                    ? "grape"
                    : file.category === "bukti_dukung"
                    ? "teal"
                    : "orange";
                const categoryLabel =
                  file.category === "pedoman"
                    ? "Pedoman"
                    : file.category === "bukti_dukung"
                    ? "Mitigasi"
                    : "Laporan";
                const documentUrl = getSafeDocumentHref(file.url);
                const isCreator = file.id.startsWith("manual-") && (
                  file.uploader === identity?.name ||
                  file.uploader === identity?.email ||
                  identity?.role?.name?.toLowerCase() === "admin" ||
                  identity?.roleName?.toLowerCase() === "admin"
                );

                return (
                  <Card
                    key={file.id}
                    withBorder
                    padding="sm"
                    radius="md"
                    onClick={() => {
                      if (AI_FEATURES_ENABLED && isSearching) setSelectedSearchFileId(file.id);
                    }}
                    style={{
                      borderColor:
                        AI_FEATURES_ENABLED && isSearching && selectedSearchFile?.id === file.id
                          ? "var(--mantine-color-blue-filled)"
                          : "var(--mantine-color-default-border)",
                      cursor: AI_FEATURES_ENABLED && isSearching ? "pointer" : undefined,
                    }}
                  >
                    <Stack gap="sm">
                      <Group justify="space-between" align="flex-start" wrap="nowrap">
                        <Group gap="xs" align="flex-start" wrap="nowrap" style={{ minWidth: 0 }}>
                          <IconFileText size={18} color="var(--mantine-color-blue-5)" style={{ flexShrink: 0, marginTop: 2 }} />
                          <Stack gap={4} style={{ minWidth: 0 }}>
                            <Text size="sm" fw={700} style={{ wordBreak: "break-word" }}>
                              {file.title}
                            </Text>
                            <Text size="xs" c="dimmed">
                              No. {(currentPage - 1) * pageSize + idx + 1}
                            </Text>
                          </Stack>
                        </Group>
                        <Badge color={categoryColor} variant="light" size="sm">
                          {categoryLabel}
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
                          Tap kartu untuk melihat alasan rekomendasi.
                        </Text>
                      )}

                      <Group gap="xs">
                        <Button
                          component="a"
                          href={documentUrl ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          variant="light"
                          size="xs"
                          leftSection={<IconExternalLink size={14} />}
                          onClick={(event) => event.stopPropagation()}
                        >
                          Buka
                        </Button>
                        {AI_FEATURES_ENABLED && <Button
                          variant="light"
                          color="grape"
                          size="xs"
                          leftSection={<IconSparkles size={14} />}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleViewSummary(file);
                          }}
                        >
                          Ringkasan
                        </Button>}
                        {isCreator && (
                          <>
                            <ActionIcon
                              color="yellow"
                              variant="subtle"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleEditFile(file);
                              }}
                              title="Edit Dokumen"
                            >
                              <IconPencil size={16} />
                            </ActionIcon>
                            <ActionIcon
                              color="red"
                              variant="subtle"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleDeleteFile(file.id);
                              }}
                              title="Hapus Dokumen"
                            >
                              <IconTrash size={16} />
                            </ActionIcon>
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
          )}
        </Stack>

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
                <Card withBorder padding="sm" radius="md" bg="var(--mantine-color-blue-light)">
                  <Text size="xs" c="dimmed">
                    Tingkat relevansi
                  </Text>
                  <Text size="xl" fw={800} c="blue">
                    {selectedSearchFile.matchScore}%
                  </Text>
                </Card>
              )}

              <Text size="sm" style={{ lineHeight: 1.55 }}>
                {selectedSearchFile.matchReason || "Dokumen ini cocok dengan pencarian berdasarkan data yang tersedia."}
              </Text>

              <Stack gap="xs">
                <Group gap="xs">
                  <Badge
                    color={
                      selectedSearchFile.category === "pedoman"
                        ? "grape"
                        : selectedSearchFile.category === "bukti_dukung"
                        ? "teal"
                        : "orange"
                    }
                    variant="light"
                  >
                    {selectedSearchFile.category === "pedoman"
                      ? "Pedoman"
                      : selectedSearchFile.category === "bukti_dukung"
                      ? "Mitigasi"
                      : "Laporan"}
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
            <Button onClick={handleSaveUpload}>Simpan Berkas</Button>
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

// Inline helper for layout
function ThemeIcon({ children, color, size, radius }: any) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size === "lg" ? 36 : 28,
        height: size === "lg" ? 36 : 28,
        borderRadius: radius === "md" ? "6px" : "3px",
        backgroundColor: `var(--mantine-color-${color}-light)`,
        color: `var(--mantine-color-${color}-filled)`,
      }}
    >
      {children}
    </div>
  );
}

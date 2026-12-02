"use client";

import { useState, useMemo } from "react";
import {
  useTable,
  useCreate,
  useUpdate,
  useDelete,
  useList,
} from "@refinedev/core";
import type { CrudSort, Pagination as RefinePagination } from "@refinedev/core";
import {
  Table,
  Button,
  TextInput,
  Textarea,
  Group,
  Stack,
  ActionIcon,
  Modal,
  NumberInput,
  Loader,
  Text,
  Select,
  ScrollArea,
  Alert,
  Box,
  Divider,
  SimpleGrid,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconEdit,
  IconTrash,
  IconPlus,
  IconCheck,
  IconAlertTriangle,
  IconDatabase,
  IconRefresh,
} from "@tabler/icons-react";
import { Pagination } from "@/components/pagination";

interface FieldConfig {
  key: string;
  label: string;
  type: "text" | "number" | "select";
  required?: boolean;
  relationResource?: string;
  relationField?: string;
  relationLabelField?: string;
  options?: { value: string; label: string }[];
  defaultValue?: string | number;
}

interface CrudTableProps {
  resource: string;
}

const resourceLabels: Record<string, string> = {
  "unit-kerja": "Unit Kerja",
  teams: "Tim Kerja",
  kegiatan: "Kegiatan",
  sasaran: "Sasaran",
  "proses-bisnis": "Proses Bisnis",
  "pemangku-kepentingan": "Pemangku Kepentingan",
  "peraturan-perundangan": "Peraturan Perundangan",
  "jenis-risiko": "Jenis Risiko",
  "sumber-risiko": "Sumber Risiko",
  "kategori-risiko": "Kategori Risiko",
  "area-dampak": "Area Dampak",
  "level-kemungkinan": "Level Kemungkinan",
  "level-dampak": "Level Dampak",
  "kriteria-kemungkinan": "Kriteria Kemungkinan",
  "kriteria-dampak": "Kriteria Dampak",
  "level-risiko": "Level Risiko",
  "matriks-risiko": "Matriks Risiko",
  "selera-risiko": "Selera Risiko",
  "opsi-penanganan": "Opsi Penanganan",
  kri: "Key Risk Indicator",
};

const fieldConfigs: Record<string, FieldConfig[]> = {
  "unit-kerja": [
    { key: "kode", label: "Kode", type: "text", required: true },
    { key: "nama", label: "Unit Kerja", type: "text", required: true },
  ],
  teams: [
    { key: "kode", label: "Kode", type: "text", required: true },
    { key: "nama", label: "Tim Kerja", type: "text", required: true },
    { key: "tahun", label: "Tahun", type: "number", required: true, defaultValue: 2026 },
    { key: "ketuaTim", label: "Ketua Tim", type: "text" },
    { key: "whatsappNumber", label: "Nomor WhatsApp Ketua Tim", type: "text" },
  ],
  kegiatan: [
    { key: "nama", label: "Kegiatan", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  sasaran: [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "proses-bisnis": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "pemangku-kepentingan": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "peraturan-perundangan": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "jenis-risiko": [
    { key: "nama", label: "Nama", type: "text", required: true },
  ],
  "sumber-risiko": [
    { key: "nama", label: "Nama", type: "text", required: true },
  ],
  "kategori-risiko": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "area-dampak": [
    { key: "kode", label: "Kode", type: "text", required: true },
    { key: "nama", label: "Dampak", type: "text", required: true },
  ],
  "level-kemungkinan": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "skala", label: "Skala", type: "number", required: true },
  ],
  "level-dampak": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "skala", label: "Skala", type: "number", required: true },
  ],
  "level-risiko": [
    { key: "nama", label: "Level Risiko", type: "text", required: true },
    { key: "rentang", label: "Rentang Besaran Risiko", type: "text" },
    { key: "tindakan", label: "Tindakan", type: "text" },
    {
      key: "warna",
      label: "Warna",
      type: "select",
      options: [
        { value: "Biru", label: "Biru" },
        { value: "Hijau", label: "Hijau" },
        { value: "Kuning", label: "Kuning" },
        { value: "Jingga", label: "Jingga" },
        { value: "Merah", label: "Merah" },
      ],
    },
  ],
  "opsi-penanganan": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "kriteria-kemungkinan": [
    { key: "kategoriRisikoId", label: "Kategori Risiko", type: "select", required: true, relationResource: "kategori-risiko", relationField: "kategoriRisiko" },
    { key: "levelKemungkinanId", label: "Level Kemungkinan", type: "select", required: true, relationResource: "level-kemungkinan", relationField: "levelKemungkinan" },
    { key: "persentaseKemungkinan", label: "Persentase Kemungkinan", type: "number", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "kriteria-dampak": [
    { key: "nama", label: "Nama", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "matriks-risiko": [
    { key: "kategoriRisikoId", label: "Kategori Risiko", type: "select", required: true, relationResource: "kategori-risiko", relationField: "kategoriRisiko" },
    { key: "besaranRisikoMinimum", label: "Besaran Risiko Minimum", type: "number", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
  ],
  "selera-risiko": [
    { key: "nilai", label: "Nilai Selera Risiko", type: "number", required: true },
  ],
  kri: [
    { key: "namaIndikator", label: "Nama Indikator", type: "text", required: true },
    { key: "deskripsi", label: "Deskripsi", type: "text" },
    { key: "batasHijau", label: "Batas Hijau", type: "number" },
    { key: "batasKuning", label: "Batas Kuning", type: "number" },
    { key: "batasMerah", label: "Batas Merah", type: "number" },
    { key: "nilaiAktual", label: "Nilai Aktual", type: "number" },
    { key: "frekuensiPemantauan", label: "Frekuensi Pemantauan", type: "text" },
    { key: "identifikasiRisikoId", label: "Risiko Terkait", type: "select", relationResource: "identifikasi-risiko", relationField: "identifikasiRisiko", relationLabelField: "risiko" },
    { key: "penanggungJawab", label: "Penanggung Jawab", type: "text" },
    { key: "targetNilaiHarapan", label: "Target/Nilai Harapan", type: "number" },
  ],
};

function getColumnWidth(field: FieldConfig) {
  if (field.key === "deskripsi") return 240;
  if (field.key === "kode") return 100;
  if (field.key === "tahun") return 90;
  if (field.key === "warna") return 110;
  if (field.type === "number") return 110;
  if (field.type === "select") return 170;
  return 180;
}

export function CrudTable({ resource }: CrudTableProps) {
  const [opened, { open, close }] = useDisclosure(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [modalKey, setModalKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [pageSize, setPageSize] = useState(20); // Default 20 items per page

  const pagination: RefinePagination = { currentPage: 1, pageSize, mode: "server" };
  const initialSort: CrudSort[] = [{ field: "id", order: "desc" }];

  const {
    result,
    currentPage,
    setCurrentPage,
    pageSize: currentPageSize,
    setPageSize: refineSetPageSize,
    tableQuery,
  } = useTable({
    resource,
    pagination,
    sorters: { initial: initialSort },
  });

  const { mutate: createMutate, mutation: { isPending: isCreating } } = useCreate();
  const { mutate: updateMutate, mutation: { isPending: isUpdating } } = useUpdate();
  const { mutate: deleteMutate, mutation: { isPending: isDeleting } } = useDelete();

  const data = result?.data ?? [];
  const total = result?.total ?? 0;
  const isLoading = tableQuery?.isPending ?? false;
  const label = resourceLabels[resource] ?? resource;
  const fields = fieldConfigs[resource] ?? [];

  const hasKategoriRelation = useMemo(() => fields.some(f => f.relationResource === "kategori-risiko"), [fields]);
  const hasLevelKemungkinanRelation = useMemo(() => fields.some(f => f.relationResource === "level-kemungkinan"), [fields]);
  const hasLevelDampakRelation = useMemo(() => fields.some(f => f.relationResource === "level-dampak"), [fields]);
  const hasIdentifikasiRisikoRelation = useMemo(() => fields.some(f => f.relationResource === "identifikasi-risiko"), [fields]);

  // Fetch relation options for select fields only if required by active fields config
  const kategoriRisikoQuery = useList({
    resource: "kategori-risiko",
    pagination: { mode: "off" },
    queryOptions: { enabled: hasKategoriRelation },
  });
  const levelKemungkinanQuery = useList({
    resource: "level-kemungkinan",
    pagination: { mode: "off" },
    queryOptions: { enabled: hasLevelKemungkinanRelation },
  });
  const levelDampakQuery = useList({
    resource: "level-dampak",
    pagination: { mode: "off" },
    queryOptions: { enabled: hasLevelDampakRelation },
  });
  const identifikasiRisikoQuery = useList({
    resource: "identifikasi-risiko",
    pagination: { mode: "server", pageSize: 200 },
    queryOptions: { enabled: hasIdentifikasiRisikoRelation },
  });

  const optionMap: Record<string, { value: string; label: string }[]> = useMemo(() => ({
    "kategori-risiko": (kategoriRisikoQuery.result?.data ?? []).map((i: any) => ({ value: String(i.id), label: i.nama })),
    "level-kemungkinan": (levelKemungkinanQuery.result?.data ?? []).map((i: any) => ({ value: String(i.id), label: i.nama })),
    "level-dampak": (levelDampakQuery.result?.data ?? []).map((i: any) => ({ value: String(i.id), label: i.nama })),
    "identifikasi-risiko": (identifikasiRisikoQuery.result?.data ?? []).map((i: any) => ({ value: String(i.id), label: i.risiko })),
  }), [
    kategoriRisikoQuery.result?.data,
    levelKemungkinanQuery.result?.data,
    levelDampakQuery.result?.data,
    identifikasiRisikoQuery.result?.data,
  ]);

  function getRelationOptions(relationResource?: string) {
    return relationResource ? optionMap[relationResource] ?? [] : [];
  }

  function getRelationLabel(item: any, field: FieldConfig) {
    if (field.type !== "select" || !field.relationField) return "";
    const rel = item[field.relationField];
    return rel?.[field.relationLabelField ?? "nama"] ?? "";
  }

  function openCreate() {
    setEditingItem(null);
    setModalKey((k) => k + 1);
    open();
  }

  function openEdit(item: any) {
    setEditingItem(item);
    setModalKey((k) => k + 1);
    open();
  }

  function handleSave(formData: Record<string, any>) {
    if (editingItem) {
      updateMutate(
        { resource, id: editingItem.id, values: formData },
        {
          onSuccess: async () => {
            await tableQuery.refetch();
            notifications.show({
              color: "green",
              message: `${label} berhasil diperbarui.`,
            });
            close();
          },
          onError: () => {
            notifications.show({
              color: "red",
              title: "Gagal menyimpan",
              message: `Perubahan ${label.toLocaleLowerCase("id")} tidak tersimpan. Coba lagi.`,
            });
          },
        },
      );
    } else {
      createMutate(
        { resource, values: formData },
        {
          onSuccess: async () => {
            setCurrentPage(1);
            await tableQuery.refetch();
            notifications.show({
              color: "green",
              message: `${label} berhasil ditambahkan.`,
            });
            close();
          },
          onError: () => {
            notifications.show({
              color: "red",
              title: "Gagal menyimpan",
              message: `${label} belum dapat ditambahkan. Coba lagi.`,
            });
          },
        },
      );
    }
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    deleteMutate(
      { resource, id: deleteTarget.id },
      {
        onSuccess: async () => {
          await tableQuery.refetch();
          notifications.show({
            color: "green",
            message: `${label} berhasil dihapus.`,
          });
          setDeleteTarget(null);
        },
        onError: () => {
          notifications.show({
            color: "red",
            title: "Gagal menghapus",
            message: `${label} tidak dapat dihapus. Coba lagi.`,
          });
          setDeleteTarget(null);
        },
      },
    );
  }

  function handlePageSizeChange(newSize: number) {
    setPageSize(newSize);
    refineSetPageSize(newSize);
    setCurrentPage(1); // Reset to first page when changing page size
  }

  const isSaving = isCreating || isUpdating;

  return (
    <Stack>
      <Group justify="space-between" align="center">
        <Group gap="sm" align="center">
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
            Tambah {label}
          </Button>
          <Text size="sm" c="dimmed">
            {isLoading ? "Memuat data..." : `${total} data`}
          </Text>
        </Group>
        <Tooltip label="Muat ulang data">
          <ActionIcon
            variant="default"
            aria-label="Muat ulang data"
            loading={isLoading}
            onClick={() => tableQuery.refetch()}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>

      <ScrollArea type="auto">
        <Table
          striped
          highlightOnHover
          withTableBorder
          verticalSpacing="xs"
          style={{
            tableLayout: "fixed",
            width: "100%",
            minWidth: fields.reduce((total, field) => total + getColumnWidth(field), 0) + 120,
            whiteSpace: "nowrap",
          }}
        >
          <Table.Thead>
            <Table.Tr>
              {fields.map((f) => (
                <Table.Th
                  key={f.key}
                  style={{
                    width: getColumnWidth(f),
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  <Tooltip label={f.label} withArrow openDelay={300}>
                    <span
                      style={{
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {f.label}
                    </span>
                  </Tooltip>
                </Table.Th>
              ))}
              <Table.Th w={120}>Aksi</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {isLoading ? (
              <Table.Tr>
                <Table.Td colSpan={fields.length + 1} style={{ whiteSpace: "normal" }}>
                  <Group justify="center" gap="xs" py="md" c="dimmed">
                    <Loader size="sm" />
                    <Text size="sm">Memuat data...</Text>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ) : tableQuery?.isError ? (
              <Table.Tr>
                <Table.Td colSpan={fields.length + 1} style={{ whiteSpace: "normal" }}>
                  <Alert
                    color="red"
                    variant="light"
                    title="Gagal memuat data"
                    icon={<IconAlertTriangle size={18} />}
                  >
                    <Group justify="space-between" align="center" gap="sm" wrap="wrap">
                      <Text size="sm">
                        Terjadi kesalahan saat mengambil data {label.toLocaleLowerCase("id")}.
                      </Text>
                      <Button
                        size="xs"
                        variant="light"
                        color="red"
                        leftSection={<IconRefresh size={14} />}
                        onClick={() => tableQuery.refetch()}
                      >
                        Coba lagi
                      </Button>
                    </Group>
                  </Alert>
                </Table.Td>
              </Table.Tr>
            ) : data.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={fields.length + 1} style={{ whiteSpace: "normal" }}>
                  <Stack align="center" gap="xs" py="lg">
                    <IconDatabase size={28} color="var(--mantine-color-dimmed)" />
                    <Text size="sm" fw={600}>
                      Belum ada data {label.toLocaleLowerCase("id")}
                    </Text>
                    <Text size="xs" c="dimmed" ta="center" maw={360}>
                      Tambahkan data pertama agar dapat dipakai pada proses manajemen risiko.
                    </Text>
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconPlus size={14} />}
                      onClick={openCreate}
                    >
                      Tambah {label}
                    </Button>
                  </Stack>
                </Table.Td>
              </Table.Tr>
            ) : (
              data.map((item: any) => (
                <Table.Tr key={item.id}>
                  {fields.map((f) => {
                    const text =
                      f.type === "select"
                        ? f.relationField
                          ? getRelationLabel(item, f)
                          : f.options?.find((option) => option.value === String(item[f.key] ?? ""))?.label ??
                            String(item[f.key] ?? "")
                        : String(item[f.key] ?? "");

                    return (
                      <Table.Td key={f.key}>
                        {f.key === "warna" ? (
                          <Tooltip
                            label={text}
                            withArrow
                            multiline
                            maw={320}
                            openDelay={300}
                            disabled={!text}
                          >
                            <Group gap="xs" wrap="nowrap">
                              <span
                                style={{
                                  display: "inline-block",
                                  flexShrink: 0,
                                  width: 14,
                                  height: 14,
                                  borderRadius: "50%",
                                  backgroundColor:
                                    item[f.key] === "Biru" || item[f.key] === "blue" ? "#228be6" :
                                    item[f.key] === "Hijau" || item[f.key] === "green" ? "#40c057" :
                                    item[f.key] === "Kuning" || item[f.key] === "yellow" ? "#fab005" :
                                    item[f.key] === "Jingga" || item[f.key] === "orange" ? "#fd7e14" :
                                    item[f.key] === "Merah" || item[f.key] === "red" ? "#fa5252" :
                                    item[f.key] || "#ccc",
                                  border: "1px solid rgba(0, 0, 0, 0.15)",
                                }}
                              />
                              <span
                                style={{
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {item[f.key]}
                              </span>
                            </Group>
                          </Tooltip>
                        ) : (
                          <Tooltip
                            label={text}
                            withArrow
                            multiline
                            maw={320}
                            openDelay={300}
                            disabled={!text}
                          >
                            <span
                              style={{
                                display: "block",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {text}
                            </span>
                          </Tooltip>
                        )}
                      </Table.Td>
                    );
                  })}
                  <Table.Td>
                    <Group gap="xs">
                      <Tooltip label={`Edit ${label}`}>
                        <ActionIcon
                          variant="light"
                          color="blue"
                          aria-label={`Edit ${label}`}
                          onClick={() => openEdit(item)}
                        >
                          <IconEdit size={16} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label={`Hapus ${label}`}>
                        <ActionIcon
                          variant="light"
                          color="red"
                          aria-label={`Hapus ${label}`}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {total > 0 && (
        <Pagination
          current={currentPage}
          total={total}
          pageSize={currentPageSize}
          onChange={setCurrentPage}
          onPageSizeChange={handlePageSizeChange}
          showSizeChanger
          showTotal
        />
      )}

      <CrudModal
        key={modalKey}
        opened={opened}
        onClose={close}
        onSave={handleSave}
        editingItem={editingItem}
        fields={fields}
        label={label}
        loading={isSaving}
        getRelationOptions={getRelationOptions}
      />

      <Modal
        opened={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={`Hapus ${label}?`}
        centered
        closeOnClickOutside={!isDeleting}
      >
        <Stack gap="md">
          <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />}>
            Data yang dihapus tidak dapat dikembalikan.
          </Alert>
          <Text size="sm">
            Anda akan menghapus{" "}
            <b>{deleteTarget?.nama ?? deleteTarget?.namaIndikator ?? deleteTarget?.id}</b>.
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              color="red"
              onClick={confirmDelete}
              loading={isDeleting}
              leftSection={<IconTrash size={16} />}
            >
              Hapus
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

interface CrudModalProps {
  opened: boolean;
  onClose: () => void;
  onSave: (data: Record<string, any>) => void;
  editingItem: any;
  fields: FieldConfig[];
  label: string;
  loading: boolean;
  getRelationOptions: (relationResource?: string) => { value: string; label: string }[];
}

function CrudModal({
  opened,
  onClose,
  onSave,
  editingItem,
  fields,
  label,
  loading,
  getRelationOptions,
}: CrudModalProps) {
  const [values, setValues] = useState<Record<string, any>>(() => {
    const initial: Record<string, any> = {};
    for (const f of fields) {
      if (f.type === "select") {
        initial[f.key] = editingItem ? String(editingItem[f.key] ?? "") : "";
      } else {
        initial[f.key] = editingItem?.[f.key] ?? f.defaultValue ?? "";
      }
    }
    return initial;
  });

  const title = editingItem ? `Edit ${label}` : `Tambah ${label}`;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data: Record<string, any> = {};
    for (const f of fields) {
      if (f.type === "number") {
        data[f.key] = Number(values[f.key]);
      } else if (f.type === "select") {
        data[f.key] = f.relationResource ? Number(values[f.key]) : values[f.key];
      } else {
        data[f.key] = values[f.key];
      }
    }
    onSave(data);
  }

  function handleChange(key: string, value: any) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      size="lg"
      centered
      closeOnClickOutside={!loading}
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            {fields.map((f) => {
              const fullWidth = f.key === "deskripsi";
              let control: React.ReactNode;

              if (f.type === "number") {
                control = (
                  <NumberInput
                    label={f.label}
                    value={values[f.key]}
                    onChange={(val) => handleChange(f.key, val)}
                    required={f.required}
                    placeholder="0"
                  />
                );
              } else if (f.type === "select") {
                control = (
                  <Select
                    label={f.label}
                    value={values[f.key]}
                    onChange={(val) => handleChange(f.key, val)}
                    data={f.options ?? getRelationOptions(f.relationResource)}
                    required={f.required}
                    searchable
                    clearable
                    placeholder={`Pilih ${f.label.toLocaleLowerCase("id")}`}
                  />
                );
              } else if (f.key === "deskripsi") {
                control = (
                  <Textarea
                    label={f.label}
                    value={values[f.key]}
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    required={f.required}
                    rows={4}
                    placeholder={`Tulis ${f.label.toLocaleLowerCase("id")}`}
                  />
                );
              } else {
                control = (
                  <TextInput
                    label={f.label}
                    value={values[f.key]}
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    required={f.required}
                    placeholder={`Masukkan ${f.label.toLocaleLowerCase("id")}`}
                  />
                );
              }

              return (
                <Box key={f.key} style={fullWidth ? { gridColumn: "1 / -1" } : undefined}>
                  {control}
                </Box>
              );
            })}
          </SimpleGrid>

          <Divider />

          <Group justify="space-between" align="center" gap="sm">
            <Text size="xs" c="dimmed">
              Kolom bertanda * wajib diisi.
            </Text>
            <Group gap="sm">
              <Button variant="default" onClick={onClose} disabled={loading}>
                Batal
              </Button>
              <Button type="submit" loading={loading} leftSection={<IconCheck size={16} />}>
                {editingItem ? "Simpan Perubahan" : "Simpan"}
              </Button>
            </Group>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from "react";

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Center,
  CloseButton,
  Divider,
  Group,
  Loader,
  ScrollArea,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import {
  IconBuildingSkyscraper,
  IconFolders,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconListSearch,
  IconRulerMeasure,
  IconScale,
  IconSearch,
  IconTags,
  IconTool,
} from "@tabler/icons-react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { CrudTable } from "./crud-table";

interface ReferenceItem {
  value: string;
  label: string;
  description: string;
}

interface ReferenceGroup {
  label: string;
  icon: ComponentType<{ size?: number | string }>;
  items: ReferenceItem[];
}

const groups: ReferenceGroup[] = [
  {
    label: "Konteks Organisasi",
    icon: IconBuildingSkyscraper,
    items: [
      {
        value: "teams",
        label: "Tim Kerja",
        description: "Unit atau tim yang bertanggung jawab atas risiko.",
      },
      {
        value: "sasaran",
        label: "Sasaran",
        description: "Hasil yang ingin dicapai dan menjadi acuan penilaian risiko.",
      },
      {
        value: "kegiatan",
        label: "Kegiatan",
        description: "Aktivitas kerja yang mendukung pencapaian sasaran.",
      },
      {
        value: "proses-bisnis",
        label: "Proses Bisnis",
        description: "Rangkaian proses operasional tempat risiko dapat muncul.",
      },
      {
        value: "pemangku-kepentingan",
        label: "Pemangku Kepentingan",
        description: "Pihak yang memengaruhi atau terdampak oleh risiko.",
      },
      {
        value: "peraturan-perundangan",
        label: "Peraturan Perundangan",
        description: "Dasar hukum dan ketentuan yang harus dipatuhi.",
      },
    ],
  },
  {
    label: "Taksonomi Risiko",
    icon: IconTags,
    items: [
      {
        value: "jenis-risiko",
        label: "Jenis Risiko",
        description: "Klasifikasi umum untuk mengelompokkan risiko.",
      },
      {
        value: "sumber-risiko",
        label: "Sumber Risiko",
        description: "Asal atau penyebab munculnya risiko.",
      },
      {
        value: "kategori-risiko",
        label: "Kategori Risiko",
        description: "Kelompok risiko untuk analisis dan pelaporan.",
      },
      {
        value: "area-dampak",
        label: "Area Dampak",
        description: "Bidang yang terdampak ketika risiko terjadi.",
      },
    ],
  },
  {
    label: "Skala dan Kriteria",
    icon: IconRulerMeasure,
    items: [
      {
        value: "level-kemungkinan",
        label: "Level Kemungkinan",
        description: "Tingkatan peluang terjadinya risiko.",
      },
      {
        value: "level-dampak",
        label: "Level Dampak",
        description: "Tingkatan besarnya dampak risiko.",
      },
      {
        value: "kriteria-kemungkinan",
        label: "Kriteria Kemungkinan",
        description: "Ambang persentase untuk menilai kemungkinan risiko.",
      },
      {
        value: "kriteria-dampak",
        label: "Kriteria Dampak",
        description: "Uraian dampak untuk menetapkan tingkat dampak.",
      },
    ],
  },
  {
    label: "Evaluasi Risiko",
    icon: IconScale,
    items: [
      {
        value: "level-risiko",
        label: "Level Risiko",
        description: "Peringkat risiko beserta rentang, warna, dan tindakannya.",
      },
      {
        value: "matriks-risiko",
        label: "Matriks Risiko",
        description: "Pemetaan kombinasi kemungkinan dan dampak per kategori.",
      },
      {
        value: "selera-risiko",
        label: "Selera Risiko",
        description: "Batas nilai risiko yang dapat diterima organisasi.",
      },
    ],
  },
  {
    label: "Penanganan Risiko",
    icon: IconTool,
    items: [
      {
        value: "opsi-penanganan",
        label: "Opsi Penanganan",
        description: "Pilihan respon risiko seperti mitigasi, transfer, atau hindari.",
      },
    ],
  },
];

const tabs = groups.flatMap((group) => group.items);

const selectData = groups.map((group) => ({
  group: group.label,
  items: group.items.map((item) => ({ value: item.value, label: item.label })),
}));

function PageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [menuSearch, setMenuSearch] = useState("");
  const [navCollapsed, setNavCollapsed] = useLocalStorage<boolean>({
    key: "penetapan-konteks-nav-collapsed",
    defaultValue: false,
  });
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const requestedTab = searchParams.get("tab");
  const activeTab = tabs.find((tab) => tab.value === requestedTab) ?? tabs[0];
  const activeGroup =
    groups.find((group) => group.items.some((item) => item.value === activeTab.value)) ?? groups[0];
  const ActiveIcon = activeGroup.icon;

  const normalizedSearch = menuSearch.trim().toLocaleLowerCase("id");
  const visibleGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          items: group.items.filter(
            (item) =>
              !normalizedSearch ||
              item.label.toLocaleLowerCase("id").includes(normalizedSearch) ||
              item.description.toLocaleLowerCase("id").includes(normalizedSearch),
          ),
        }))
        .filter((group) => group.items.length > 0),
    [normalizedSearch],
  );
  const visibleCount = visibleGroups.reduce((count, group) => count + group.items.length, 0);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeTab.value, navCollapsed]);

  const goToTab = (value: string | null) => {
    if (!value) return;
    router.push(`${pathname}?tab=${value}`, { scroll: false });
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" gap="md">
        <div>
          <Group gap="xs" align="center">
            <ThemeIcon size="lg" radius="md" variant="light" color="blue">
              <IconFolders size={20} />
            </ThemeIcon>
            <Title order={3}>Penetapan Konteks</Title>
          </Group>
          <Text size="sm" c="dimmed" mt={6}>
            Kelola data referensi yang menjadi dasar identifikasi, penilaian, dan penanganan risiko.
          </Text>
        </div>
        <Badge variant="light" size="lg" leftSection={<IconFolders size={12} />}>
          {tabs.length} jenis data
        </Badge>
      </Group>

      <Box className={`risk-reference-layout${navCollapsed ? " risk-reference-layout--collapsed" : ""}`}>
        {!navCollapsed && (
          <Card withBorder radius="md" p="sm" className="risk-reference-nav" visibleFrom="sm">
            <Stack gap="sm">
              <Group justify="space-between" align="center">
                <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                  Jenis Data
                </Text>
                <Group gap={4} align="center">
                  <Badge size="xs" variant="light" color="gray">
                    {visibleCount === tabs.length ? tabs.length : `${visibleCount}/${tabs.length}`}
                  </Badge>
                  <Tooltip label="Sembunyikan menu">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      aria-label="Sembunyikan menu"
                      onClick={() => setNavCollapsed(true)}
                    >
                      <IconLayoutSidebarLeftCollapse size={16} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Group>

            <TextInput
              aria-label="Cari jenis data referensi"
              placeholder="Cari jenis data..."
              leftSection={<IconSearch size={16} />}
              rightSection={
                menuSearch ? (
                  <CloseButton aria-label="Hapus pencarian" onClick={() => setMenuSearch("")} />
                ) : undefined
              }
              value={menuSearch}
              onChange={(event) => setMenuSearch(event.currentTarget.value)}
            />

            <ScrollArea type="auto" className="risk-reference-nav-scroll">
              <nav aria-label="Jenis data referensi">
                <Stack gap="md">
                  {visibleGroups.map((group) => {
                    const GroupIcon = group.icon;
                    return (
                      <div key={group.label}>
                        <Group gap={6} mb={4} px={6} align="center">
                          <GroupIcon size={14} />
                          <Text size="xs" fw={700} c="dimmed">
                            {group.label}
                          </Text>
                        </Group>
                        <Stack gap={2}>
                          {group.items.map((item) => {
                            const selected = item.value === activeTab.value;
                            return (
                              <UnstyledButton
                                key={item.value}
                                ref={selected ? activeItemRef : undefined}
                                className={`risk-reference-nav-item${selected ? " risk-reference-nav-item--active" : ""}`}
                                aria-current={selected ? "page" : undefined}
                                onClick={() => goToTab(item.value)}
                              >
                                {item.label}
                              </UnstyledButton>
                            );
                          })}
                        </Stack>
                      </div>
                    );
                  })}

                  {visibleGroups.length === 0 && (
                    <Stack gap="xs" align="center" py="md">
                      <Text size="sm" c="dimmed" ta="center">
                        Tidak ada jenis data yang cocok.
                      </Text>
                      <Button variant="subtle" size="xs" onClick={() => setMenuSearch("")}>
                        Hapus pencarian
                      </Button>
                    </Stack>
                  )}
                </Stack>
              </nav>
            </ScrollArea>

            <Text size="xs" c="dimmed" px="xs">
              Menampilkan {visibleCount} dari {tabs.length} jenis data
            </Text>
            </Stack>
          </Card>
        )}

        <Stack gap="md" className="risk-reference-content">
          <Card withBorder radius="md" p="sm" hiddenFrom="sm">
            <Select
              label="Jenis data"
              placeholder="Pilih jenis data"
              searchable
              value={activeTab.value}
              onChange={goToTab}
              data={selectData}
              leftSection={<IconListSearch size={16} />}
            />
          </Card>

          <Card withBorder radius="md" p="md">
            <Stack gap="md">
              <Group justify="space-between" align="flex-start" gap="sm" wrap="wrap">
                <Group gap="sm" align="flex-start" wrap="nowrap">
                  <ThemeIcon size="lg" radius="md" variant="light" color="blue">
                    <ActiveIcon size={20} />
                  </ThemeIcon>
                  <div>
                    <Group gap="xs" align="center" wrap="wrap">
                      <Title order={4}>{activeTab.label}</Title>
                      <Badge size="xs" variant="light" color="gray">
                        {activeGroup.label}
                      </Badge>
                    </Group>
                    <Text size="sm" c="dimmed" mt={2}>
                      {activeTab.description}
                    </Text>
                  </div>
                </Group>

                {navCollapsed && (
                  <Button
                    variant="light"
                    size="xs"
                    leftSection={<IconLayoutSidebarLeftExpand size={14} />}
                    onClick={() => setNavCollapsed(false)}
                    visibleFrom="sm"
                  >
                    Tampilkan menu
                  </Button>
                )}
              </Group>

              <Divider />

              <CrudTable key={activeTab.value} resource={activeTab.value} />
            </Stack>
          </Card>
        </Stack>
      </Box>
    </Stack>
  );
}

export default function PenetapanKonteksPage() {
  return (
    <Suspense
      fallback={
        <Center h={240}>
          <Loader />
        </Center>
      }
    >
      <PageContent />
    </Suspense>
  );
}

"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useGetIdentity } from "@refinedev/core";
import { notifications } from "@mantine/notifications";
import {
  Stack,
  Title,
  Card,
  Text,
  Group,
  Button,
  ActionIcon,
  Modal,
  Accordion,
  Loader,
  Center,
  Tooltip,
  UnstyledButton,
  ScrollArea,
  Kbd,
  Divider,
  Box,
} from "@mantine/core";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExtension from "@tiptap/extension-link";
import { RichTextEditor, Link } from "@mantine/tiptap";
import { IconPlus, IconEdit, IconTrash, IconSearch, IconX } from "@tabler/icons-react";
import { Pagination } from "@/components/pagination";
import { hasClientPermission } from "@/lib/client-permissions";
import { sanitizeRichText } from "@/lib/sanitize";

interface FaqItem {
  id: number;
  question: string;
  answer: string;
  createdAt: string;
  updatedAt: string;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText({ text, term }: { text: string; term: string }) {
  const trimmed = term.trim();
  if (!trimmed) {
    return <>{text}</>;
  }

  const parts = text.split(new RegExp(`(${escapeRegExp(trimmed)})`, "gi"));

  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark
            key={index}
            style={{
              backgroundColor: "var(--mantine-color-yellow-light)",
              color: "var(--mantine-color-yellow-light-color)",
              borderRadius: 3,
              padding: "0 2px",
              fontWeight: 700,
            }}
          >
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}

function buildAnswerSnippet(text: string, term: string) {
  const trimmed = term.trim();
  if (!trimmed) {
    return text.slice(0, 180) + (text.length > 180 ? "…" : "");
  }

  const index = text.toLowerCase().indexOf(trimmed.toLowerCase());
  if (index === -1) {
    return text.slice(0, 180) + (text.length > 180 ? "…" : "");
  }

  const start = Math.max(0, index - 70);
  const end = Math.min(text.length, index + trimmed.length + 110);

  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${
    end < text.length ? "…" : ""
  }`;
}

function FaqSearchSpotlight({
  opened,
  onClose,
  faqs,
  onSelect,
}: {
  opened: boolean;
  onClose: () => void;
  faqs: FaqItem[];
  onSelect: (term: string) => void;
}) {
  const [term, setTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!opened) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [opened]);

  const handleClose = () => {
    setTerm("");
    onClose();
  };

  const trimmed = term.trim();

  const results = useMemo(() => {
    const search = trimmed.toLowerCase();
    const matches: { faq: FaqItem; questionText: string; answerSnippet: string }[] = [];

    faqs.forEach((faq) => {
      const questionText = stripHtml(faq.question);
      const answerText = stripHtml(faq.answer);
      if (
        !search ||
        questionText.toLowerCase().includes(search) ||
        answerText.toLowerCase().includes(search)
      ) {
        matches.push({
          faq,
          questionText,
          answerSnippet: buildAnswerSnippet(answerText, trimmed),
        });
      }
    });

    return matches;
  }, [faqs, trimmed]);

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      withCloseButton={false}
      yOffset={72}
      size={720}
      padding={0}
      radius="lg"
      overlayProps={{ backgroundOpacity: 0.55, blur: 4 }}
      styles={{
        content: {
          overflow: "hidden",
          border: "1px solid var(--mantine-color-gray-3)",
          boxShadow: "0 24px 80px rgba(0, 0, 0, 0.35)",
        },
        body: { padding: 0 },
      }}
    >
      <Stack gap={0}>
        <Group gap="sm" px="md" py="sm" wrap="nowrap">
          <IconSearch size={18} color="var(--mantine-color-dimmed)" />
          <input
            ref={inputRef}
            value={term}
            onChange={(event) => setTerm(event.currentTarget.value)}
            placeholder="Cari pertanyaan atau jawaban..."
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              background: "transparent",
              fontSize: 16,
              color: "inherit",
            }}
          />
          {term && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              onClick={() => {
                setTerm("");
                inputRef.current?.focus();
              }}
              aria-label="Bersihkan pencarian"
            >
              <IconX size={16} />
            </ActionIcon>
          )}
          <Kbd size="xs">Esc</Kbd>
        </Group>

        <Divider />

        <ScrollArea.Autosize mah="60vh">
          {results.length === 0 ? (
            <Center py="xl" px="md">
              <Text size="sm" c="dimmed" ta="center">
                Tidak ada FAQ yang cocok dengan &quot;{trimmed}&quot;.
              </Text>
            </Center>
          ) : (
            <Stack gap={2} p="xs">
              {results.slice(0, 100).map(({ faq, questionText, answerSnippet }) => (
                <UnstyledButton
                  key={faq.id}
                  onClick={() => {
                    setTerm("");
                    onSelect(trimmed);
                  }}
                  px="sm"
                  py="xs"
                  style={{ borderRadius: "var(--mantine-radius-md)" }}
                  styles={{
                    root: {
                      "&:hover": {
                        backgroundColor: "var(--mantine-color-gray-light)",
                      },
                    },
                  }}
                >
                  <Text size="sm" fw={700} lineClamp={2}>
                    <HighlightedText text={questionText} term={trimmed} />
                  </Text>
                  <Text size="xs" c="dimmed" mt={4} lineClamp={2}>
                    <HighlightedText text={answerSnippet} term={trimmed} />
                  </Text>
                </UnstyledButton>
              ))}
            </Stack>
          )}
        </ScrollArea.Autosize>

        {results.length > 0 && (
          <>
            <Divider />
            <Group px="md" py="xs" justify="space-between">
              <Text size="11px" c="dimmed">
                {trimmed
                  ? `${results.length} hasil ditemukan`
                  : `${results.length} FAQ`}
              </Text>
              <Text size="11px" c="dimmed">
                Tekan Esc untuk menutup
              </Text>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
}

export default function FaqPage() {
  const { data: identity, isPending: isIdentityLoading } = useGetIdentity<any>();

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpened, setModalOpened] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FaqItem | null>(null);
  const [editingItem, setEditingItem] = useState<FaqItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpened, setSearchOpened] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const canCreate = hasClientPermission(identity, "faq:create");
  const canUpdate = hasClientPermission(identity, "faq:update");
  const canDelete = hasClientPermission(identity, "faq:delete");

  const questionEditor = useEditor({
    extensions: [StarterKit, Underline, LinkExtension.configure({ openOnClick: false })],
    content: "",
    immediatelyRender: false,
  });

  const answerEditor = useEditor({
    extensions: [StarterKit, Underline, LinkExtension.configure({ openOnClick: false })],
    content: "",
    immediatelyRender: false,
  });

  const fetchFaqs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/faq?_start=0&_end=1000&_sort=order&_order=asc");
      if (!res.ok) throw new Error("Gagal mengambil data FAQ");
      const data = await res.json();
      setFaqs(
        (data || []).map((faq: FaqItem) => ({
          ...faq,
          question: sanitizeRichText(faq.question),
          answer: sanitizeRichText(faq.answer),
        }))
      );
    } catch (err: any) {
      notifications.show({
        title: "Gagal",
        message: err.message || "Gagal memuat FAQ",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isIdentityLoading) fetchFaqs();
  }, [isIdentityLoading]);

  const resetEditorContent = (question: string, answer: string) => {
    if (questionEditor) questionEditor.commands.setContent(sanitizeRichText(question || ""));
    if (answerEditor) answerEditor.commands.setContent(sanitizeRichText(answer || ""));
  };

  const openCreate = () => {
    setEditingItem(null);
    resetEditorContent("", "");
    setModalOpened(true);
  };

  const openEdit = (item: FaqItem) => {
    setEditingItem(item);
    resetEditorContent(item.question, item.answer);
    setModalOpened(true);
  };

  const handleSave = async () => {
    const questionHtml = questionEditor?.getHTML() || "";
    const answerHtml = answerEditor?.getHTML() || "";
    const questionText = questionEditor?.getText() || "";
    const answerText = answerEditor?.getText() || "";

    if (!questionText.trim() || !answerText.trim()) {
      notifications.show({ message: "Pertanyaan dan jawaban harus diisi", color: "orange" });
      return;
    }

    setSaving(true);
    try {
      const body = {
        question: sanitizeRichText(questionHtml),
        answer: sanitizeRichText(answerHtml),
      };
      const url = editingItem ? `/api/faq/${editingItem.id}` : "/api/faq";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal menyimpan FAQ");
      }

      notifications.show({
        title: "Berhasil",
        message: editingItem ? "FAQ berhasil diperbarui" : "FAQ berhasil ditambahkan",
        color: "green",
      });
      setModalOpened(false);
      fetchFaqs();
    } catch (err: any) {
      notifications.show({
        title: "Gagal",
        message: err.message || "Gagal menyimpan FAQ",
        color: "red",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/faq/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal menghapus FAQ");
      }
      notifications.show({
        title: "Berhasil",
        message: "FAQ berhasil dihapus",
        color: "green",
      });
      setDeleteTarget(null);
      fetchFaqs();
    } catch (err: any) {
      notifications.show({
        title: "Gagal",
        message: err.message || "Gagal menghapus FAQ",
        color: "red",
      });
    }
  };

  const filteredFaqs = useMemo(() => {
    if (!searchTerm) return faqs;
    const search = searchTerm.toLowerCase();
    return faqs.filter((faq) => {
      const qText = stripHtml(faq.question).toLowerCase();
      const aText = stripHtml(faq.answer).toLowerCase();
      return qText.includes(search) || aText.includes(search);
    });
  }, [faqs, searchTerm]);

  const totalFiltered = filteredFaqs.length;
  const paginatedFaqs = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredFaqs.slice(start, start + pageSize);
  }, [filteredFaqs, page, pageSize]);

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const handleSelectSearchResult = (term: string) => {
    setSearchTerm(term);
    setPage(1);
    setSearchOpened(false);
  };

  if (isIdentityLoading) {
    return (
      <Center h={300}>
        <Loader />
      </Center>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>FAQ</Title>
        {canCreate && (
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
            Tambah FAQ
          </Button>
        )}
      </Group>

      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Stack gap="md">
          <Box
            role="button"
            tabIndex={0}
            onClick={() => setSearchOpened(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSearchOpened(true);
              }
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              width: "100%",
              padding: "10px 14px",
              borderRadius: "var(--mantine-radius-md)",
              border: "1px solid var(--mantine-color-gray-4)",
              backgroundColor: "var(--mantine-color-body)",
              cursor: "pointer",
            }}
          >
            <IconSearch size={16} color="var(--mantine-color-dimmed)" />
            <Text size="sm" c={searchTerm ? "inherit" : "dimmed"} fw={searchTerm ? 500 : 400} style={{ flex: 1 }}>
              {searchTerm
                ? `Menampilkan hasil untuk "${searchTerm}"`
                : "Cari pertanyaan atau jawaban..."}
            </Text>
            {searchTerm ? (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label="Bersihkan pencarian"
                onClick={(event) => {
                  event.stopPropagation();
                  setSearchTerm("");
                  setPage(1);
                }}
              >
                <IconX size={14} />
              </ActionIcon>
            ) : (
              <Kbd size="xs">Enter</Kbd>
            )}
          </Box>

          {loading ? (
            <Center h={200}>
              <Loader />
            </Center>
          ) : paginatedFaqs.length === 0 ? (
            <Center h={150}>
              <Text c="dimmed" size="sm">
                {searchTerm ? "Tidak ada hasil yang cocok." : "Belum ada data FAQ."}
              </Text>
            </Center>
          ) : (
            <Accordion variant="separated" radius="md" multiple>
              {paginatedFaqs.map((faq) => (
                <Accordion.Item key={faq.id} value={String(faq.id)}>
                  <Accordion.Control>
                    <Text fw={600} lineClamp={1} dangerouslySetInnerHTML={{ __html: faq.question }} />
                  </Accordion.Control>
                  <Accordion.Panel>
                    <div
                      className="tiptap-content"
                      dangerouslySetInnerHTML={{ __html: faq.answer }}
                      style={{ lineHeight: 1.7, color: "var(--mantine-color-dimmed)" }}
                    />
                    {(canUpdate || canDelete) && (
                      <Group gap="xs" mt="lg" pt="md" style={{ borderTop: "1px solid var(--mantine-color-gray-3)" }}>
                        {canUpdate && (
                          <Tooltip label="Edit FAQ">
                            <ActionIcon variant="light" color="blue" size="md" onClick={() => openEdit(faq)}>
                              <IconEdit size={16} />
                            </ActionIcon>
                          </Tooltip>
                        )}
                        {canDelete && (
                          <Tooltip label="Hapus FAQ">
                            <ActionIcon variant="light" color="red" size="md" onClick={() => setDeleteTarget(faq)}>
                              <IconTrash size={16} />
                            </ActionIcon>
                          </Tooltip>
                        )}
                      </Group>
                    )}
                  </Accordion.Panel>
                </Accordion.Item>
              ))}
            </Accordion>
          )}

          {totalFiltered > 0 && (
            <Pagination
              current={page}
              total={totalFiltered}
              pageSize={pageSize}
              onChange={setPage}
              onPageSizeChange={handlePageSizeChange}
              showSizeChanger
              showTotal
            />
          )}
        </Stack>
      </Card>

      <FaqSearchSpotlight
        opened={searchOpened}
        onClose={() => setSearchOpened(false)}
        faqs={faqs}
        onSelect={handleSelectSearchResult}
      />

      <Modal
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        title={editingItem ? "Edit FAQ" : "Tambah FAQ"}
        size="xl"
        radius="md"
        closeOnClickOutside={false}
      >
        <Stack gap="md">
          <div>
            <Text size="sm" fw={500} mb={4}>
              Pertanyaan <span style={{ color: "red" }}>*</span>
            </Text>
            <RichTextEditor editor={questionEditor} style={{ border: "1px solid var(--mantine-color-gray-3)" }}>
              <RichTextEditor.Toolbar sticky stickyOffset={0}>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Bold />
                  <RichTextEditor.Italic />
                  <RichTextEditor.Underline />
                </RichTextEditor.ControlsGroup>
              </RichTextEditor.Toolbar>
              <RichTextEditor.Content style={{ minHeight: 60 }} />
            </RichTextEditor>
          </div>

          <div>
            <Text size="sm" fw={500} mb={4}>
              Jawaban <span style={{ color: "red" }}>*</span>
            </Text>
            <RichTextEditor editor={answerEditor} style={{ border: "1px solid var(--mantine-color-gray-3)" }}>
              <RichTextEditor.Toolbar sticky stickyOffset={0}>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Bold />
                  <RichTextEditor.Italic />
                  <RichTextEditor.Underline />
                  <RichTextEditor.Strikethrough />
                  <RichTextEditor.ClearFormatting />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.H1 />
                  <RichTextEditor.H2 />
                  <RichTextEditor.H3 />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.BulletList />
                  <RichTextEditor.OrderedList />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Link />
                  <RichTextEditor.Unlink />
                </RichTextEditor.ControlsGroup>
              </RichTextEditor.Toolbar>
              <RichTextEditor.Content style={{ minHeight: 200 }} />
            </RichTextEditor>
          </div>

          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={() => setModalOpened(false)}>
              Batal
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Simpan
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Konfirmasi Hapus"
        size="sm"
        radius="md"
      >
        <Stack gap="md">
          <Text size="sm">Apakah Anda yakin ingin menghapus FAQ berikut?</Text>
          {deleteTarget && (
            <Card withBorder padding="sm" radius="sm" bg="gray.0">
              <Text size="sm" fw={500} lineClamp={2} dangerouslySetInnerHTML={{ __html: deleteTarget.question }} />
            </Card>
          )}
          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button color="red" onClick={handleDelete}>
              Hapus
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

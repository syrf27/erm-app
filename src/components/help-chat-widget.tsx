"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  Tooltip,
} from "@mantine/core";
import { IconSend, IconX } from "@tabler/icons-react";

type ChatRole = "assistant" | "user";

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  citations?: TutorCitation[];
}

interface TutorCitation {
  title?: string;
  pdf_pages?: { start?: number; end?: number };
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Halo, saya Tutor Risiko. Tanyakan konsep MR, istilah seperti UMR dan RTP, pedoman BPS, atau cara menggunakan gojags risk.",
};

function renderTutorText(content: string) {
  return content.split("\n").map((line, index) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
    return (
      <Text key={`${index}-${line}`} size="sm" component="div" mb={line ? 4 : 0}>
        {parts.length === 0
          ? "\u00a0"
          : parts.map((part, partIndex) => {
              if (part.startsWith("**") && part.endsWith("**")) {
                return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith("*") && part.endsWith("*")) {
                return <em key={partIndex}>{part.slice(1, -1)}</em>;
              }
              return <span key={partIndex}>{part}</span>;
            })}
      </Text>
    );
  });
}

export function HelpChatWidget({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);

  useEffect(() => {
    if (!opened) return;

    fetch(`/api/help-chat?path=${encodeURIComponent(pathname)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (Array.isArray(data?.suggestions)) {
          setSuggestions(data.suggestions);
        }
      })
      .catch(() => {
        setSuggestions([]);
      });
  }, [opened, pathname]);

  useEffect(() => {
    if (!opened) return;
    window.setTimeout(() => {
      viewportRef.current?.scrollTo({
        top: viewportRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 0);
  }, [messages, opened]);

  const askQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setInput("");
    setLoading(true);
    setMessages((current) => [
      ...current,
      { id: createId(), role: "user", content: trimmed },
    ]);

    try {
      const response = await fetch("/api/help-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, path: pathname }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Gagal memuat bantuan.");
      }

      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: "assistant",
          content:
            data?.answer ||
            "Saya belum menemukan panduan yang sesuai. Coba gunakan kata kunci lain ya.",
          citations: Array.isArray(data?.citations) ? data.citations : undefined,
        },
      ]);

      if (Array.isArray(data?.suggestions)) {
        setSuggestions(data.suggestions);
      }
    } catch (error: any) {
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: "assistant",
          content:
            error?.message ||
            "Maaf, bantuan belum bisa dibuka sekarang. Silakan coba lagi sebentar.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper
      withBorder={false}
      radius={0}
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <Group justify="space-between" px="md" py="sm" bg="var(--mantine-color-blue-light)">
        <Stack gap={0}>
          <Text fw={700} size="sm">
            Tutor Risiko
          </Text>
          <Text size="xs" c="dimmed">
            Belajar dari pedoman dan panduan aplikasi
          </Text>
        </Stack>
        <ActionIcon
          variant="subtle"
          color="gray"
          onClick={onClose}
          aria-label="Tutup Tutor Risiko"
        >
          <IconX size={18} />
        </ActionIcon>
      </Group>

      <ScrollArea viewportRef={viewportRef} px="md" py="sm" style={{ flex: 1 }}>
        <Stack gap="sm">
          {messages.map((message) => (
            <Box
              key={message.id}
              style={{
                display: "flex",
                justifyContent: message.role === "user" ? "flex-end" : "flex-start",
              }}
            >
              <Paper
                radius="md"
                px="sm"
                py={8}
                bg={
                  message.role === "user"
                    ? "var(--mantine-color-blue-filled)"
                    : "var(--mantine-color-gray-light)"
                }
                c={message.role === "user" ? "white" : undefined}
                style={{
                  maxWidth: "86%",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.45,
                }}
              >
                {renderTutorText(message.content)}
                {message.citations && message.citations.length > 0 && (
                  <Stack gap={2} mt="xs">
                    <Text size="xs" fw={600} c="dimmed">
                      Sumber
                    </Text>
                    {message.citations.slice(0, 3).map((citation, citationIndex) => {
                      const pages = citation.pdf_pages;
                      const pageLabel = pages?.start
                        ? pages.end && pages.end !== pages.start
                          ? `hal. ${pages.start}-${pages.end}`
                          : `hal. ${pages.start}`
                        : null;
                      return (
                        <Text key={`${citation.title}-${citationIndex}`} size="xs" c="dimmed">
                          {citation.title || "Dokumen rujukan"}
                          {pageLabel ? `, ${pageLabel}` : ""}
                        </Text>
                      );
                    })}
                  </Stack>
                )}
              </Paper>
            </Box>
          ))}
          {loading && (
            <Text size="sm" c="dimmed">
              Sedang mencari panduan yang paling sesuai...
            </Text>
          )}
        </Stack>
      </ScrollArea>

      {suggestions.length > 0 && (
        <Stack gap={6} px="md" pb="xs">
          <Text size="xs" c="dimmed">
            Pertanyaan yang bisa dicoba
          </Text>
          <Group gap={6}>
            {suggestions.slice(0, 3).map((suggestion) => (
              <Button
                key={suggestion}
                size="compact-xs"
                variant="light"
                onClick={() => askQuestion(suggestion)}
                disabled={loading}
              >
                {suggestion}
              </Button>
            ))}
          </Group>
        </Stack>
      )}

      <Box
        component="form"
        px="md"
        pb="md"
        onSubmit={(event) => {
          event.preventDefault();
          askQuestion(input);
        }}
      >
        <Group align="flex-end" gap="xs" wrap="nowrap">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.currentTarget.value)}
            placeholder="Tanyakan konsep atau penggunaan aplikasi..."
            autosize
            minRows={1}
            maxRows={3}
            maxLength={500}
            style={{ flex: 1 }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                askQuestion(input);
              }
            }}
          />
          <ActionIcon
            type="submit"
            size="lg"
            variant="filled"
            disabled={!input.trim() || loading}
            aria-label="Kirim pertanyaan"
          >
            <IconSend size={18} />
          </ActionIcon>
        </Group>
      </Box>
    </Paper>
  );
}

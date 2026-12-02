"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { IconMicrophone, IconSend, IconVolume, IconVolumeOff, IconX } from "@tabler/icons-react";
import { useTutorVoice } from "@/components/use-tutor-voice";
import { TutorVoiceStage } from "@/components/tutor-voice-stage";

type ChatRole = "assistant" | "user";

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  citations?: TutorCitation[];
  voiceReply?: boolean;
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
    "Halo, saya Riska—teman belajar manajemen risikomu.",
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

export function HelpChatWidget({ opened, onClose, surface = "dock" }: { opened: boolean; onClose?: () => void; surface?: "dock" | "page" }) {
  const pathname = usePathname();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceQuestion, setVoiceQuestion] = useState<string | null>(null);
  const [voiceAnswer, setVoiceAnswer] = useState<string | null>(null);
  const voiceModeRef = useRef(false);
  const voiceSessionRef = useRef(0);
  const askQuestionRef = useRef<(question: string, speakResponse: boolean) => Promise<void>>(async () => {});
  const activePathRef = useRef(pathname);
  useEffect(() => { activePathRef.current = pathname; }, [pathname]);
  const onTranscript = useCallback((text: string) => {
    setVoiceQuestion(text);
    void askQuestionRef.current(text, true);
  }, []);
  const voice = useTutorVoice(opened, pathname, onTranscript);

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

  const askQuestion = async (question: string, speakResponse = false) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    voice.stopSpeech();
    const requestPath = pathname;
    const requestVoiceSession = voiceSessionRef.current;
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

      const answer = data?.answer || "Saya belum menemukan panduan yang sesuai. Coba gunakan kata kunci lain ya.";
      const answerId = createId();
      setMessages((current) => [
        ...current,
        {
          id: answerId,
          role: "assistant",
          content: answer,
          citations: Array.isArray(data?.citations) ? data.citations : undefined,
          voiceReply: speakResponse,
        },
      ]);
      if (speakResponse && activePathRef.current === requestPath && voiceModeRef.current && voiceSessionRef.current === requestVoiceSession) {
        setVoiceAnswer(answer);
        voice.speak(answerId, answer);
      }

      if (Array.isArray(data?.suggestions)) {
        setSuggestions(data.suggestions);
      }
    } catch (error: any) {
      const message = error?.message || "Maaf, bantuan belum bisa dibuka sekarang. Silakan coba lagi sebentar.";
      if (speakResponse && voiceModeRef.current && voiceSessionRef.current === requestVoiceSession) setVoiceAnswer(message);
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: "assistant",
          content: message,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { askQuestionRef.current = askQuestion; });

  const leaveVoice = () => {
    voiceModeRef.current = false;
    voiceSessionRef.current += 1;
    voice.cancelRecording();
    voice.stopSpeech();
    setVoiceMode(false);
  };

  const startVoice = () => {
    voiceModeRef.current = true;
    voiceSessionRef.current += 1;
    setVoiceMode(true);
    setVoiceQuestion(null);
    setVoiceAnswer(null);
    void voice.startRecording();
  };

  const voicePhase = voice.state === "requesting" ? "requesting"
    : voice.state === "recording" ? "recording"
    : voice.state === "transcribing" ? "transcribing"
    : loading ? "thinking"
    : voice.speakingId ? "speaking" : "ready";

  return (
    <Paper
      withBorder={surface === "page"}
      radius={surface === "page" ? "md" : 0}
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
            {surface === "page" ? "Riska" : "AI Tutor"}
          </Text>
          <Text size="xs" c="dimmed">
            Belajar dari pedoman dan panduan aplikasi
          </Text>
        </Stack>
        {surface === "dock" && (
          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={() => { leaveVoice(); onClose?.(); }}
            aria-label="Tutup AI Tutor"
          >
            <IconX size={18} />
          </ActionIcon>
        )}
      </Group>

      {voiceMode ? (
        <TutorVoiceStage
          phase={voicePhase}
          stream={voice.mediaStream}
          question={voiceQuestion}
          answer={voiceAnswer}
          error={voice.error}
          canSpeak={voice.hasSpeechSupport}
          onStart={startVoice}
          onStop={voice.stopRecording}
          onSilence={voice.stopSpeech}
          onReplay={() => { if (voiceAnswer) voice.speak(createId(), voiceAnswer); }}
          onBack={leaveVoice}
        />
      ) : <>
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
                {message.voiceReply && voice.hasSpeechSupport && (
                  <Tooltip label={voice.speakingId === message.id ? "Hentikan suara" : "Bacakan lagi"}>
                    <ActionIcon
                      size="sm"
                      mt={4}
                      variant="subtle"
                      onClick={() => voice.speakingId === message.id ? voice.stopSpeech() : voice.speak(message.id, message.content)}
                      aria-label={voice.speakingId === message.id ? "Hentikan suara Riska" : "Bacakan lagi jawaban Riska"}
                    >
                      {voice.speakingId === message.id ? <IconVolumeOff size={16} /> : <IconVolume size={16} />}
                    </ActionIcon>
                  </Tooltip>
                )}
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
            aria-label="Pertanyaan untuk AI Tutor"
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
            disabled={voice.state !== "idle"}
          />
          <Tooltip label="Mulai percakapan suara">
            <ActionIcon
              type="button"
              size="lg"
              variant="light"
              color="blue"
              onClick={startVoice}
              disabled={loading}
              aria-label="Mulai percakapan suara dengan Riska"
            >
              <IconMicrophone size={18} />
            </ActionIcon>
          </Tooltip>
          <ActionIcon
            type="submit"
            size="lg"
            variant="filled"
            disabled={!input.trim() || loading || voice.state !== "idle"}
            aria-label="Kirim pertanyaan"
          >
            <IconSend size={18} />
          </ActionIcon>
        </Group>
      </Box>
      </>}
    </Paper>
  );
}

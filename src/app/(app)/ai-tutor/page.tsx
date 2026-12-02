"use client";

import { Stack, Text, Title } from "@mantine/core";
import { HelpChatWidget } from "@/components/help-chat-widget";
import styles from "./page.module.css";

export default function AiTutorPage() {
  return (
    <div className={styles.page}>
      <Stack gap={4}>
        <Title order={2}>AI Tutor</Title>
        <Text c="dimmed" size="sm">
          Belajar manajemen risiko bersama Riska. Tanyakan konsep, contoh penerapan, atau cara menggunakan aplikasi melalui teks maupun suara.
        </Text>
      </Stack>
      <section className={styles.conversation} aria-label="Percakapan dengan AI Tutor Riska">
        <HelpChatWidget opened surface="page" />
      </section>
    </div>
  );
}

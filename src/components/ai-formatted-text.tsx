"use client";

import { ScrollArea, Table, Text } from "@mantine/core";

function normalize(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\\([\\`*_{}\[\]<>()#+.!-])/g, "$1")
    .replace(/\r\n?/g, "\n");
}

function inline(value: string) {
  return value.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part.replace(/(?<!\*)\*(?!\*)/g, "")
  );
}

function cells(line: string) {
  return line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

export function AiFormattedText({ text }: { text: string }) {
  const lines = normalize(text)
    .replace(/\s+(?=\*\*[^*]+\*\*\s*(?:[-•]|\d+\.|$))/g, "\n")
    .replace(/\s+(?=\*\*[^*]+\*\*\s+[A-Z])/g, "\n")
    .replace(/\s+(?=(?:[-•]|\d+\.)\s+)/g, "\n")
    .replace(/(\*\*[^*]+\*\*)\s*(?=\|)/g, "$1\n")
    .replace(/\|\s*\|/g, "|\n|")
    .replace(/\|\s*(?=\*\*Catatan\*\*)/gi, "|\n")
    .split(/\r?\n/);
  const blocks: React.ReactNode[] = [];

  for (let index = 0; index < lines.length;) {
    const line = lines[index].trim();
    if (!line) { index++; continue; }
    if (line.startsWith("|") && index + 1 < lines.length && /^\|?[\s:|-]+\|?$/.test(lines[index + 1].trim())) {
      const headers = cells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) rows.push(cells(lines[index++]));
      blocks.push(<ScrollArea key={blocks.length} type="auto"><Table striped withTableBorder miw={520} verticalSpacing="xs"><Table.Thead><Table.Tr>{headers.map((header, cellIndex) => <Table.Th key={cellIndex}>{inline(header)}</Table.Th>)}</Table.Tr></Table.Thead><Table.Tbody>{rows.map((row, rowIndex) => <Table.Tr key={rowIndex}>{headers.map((_, cellIndex) => <Table.Td key={cellIndex} style={{ whiteSpace: "pre-line", verticalAlign: "top" }}>{inline((row[cellIndex] || "").replace(/\s*•\s*/g, "\n• "))}</Table.Td>)}</Table.Tr>)}</Table.Tbody></Table></ScrollArea>);
      continue;
    }
    if (/^#{1,6}\s/.test(line) || /^\*\*[^*]+\*\*$/.test(line)) {
      blocks.push(<Text key={blocks.length} fw={700} size="sm" mt="xs">{inline(line.replace(/^#{1,6}\s+/, ""))}</Text>);
    } else if (/^(?:[-*•]|\d+\.)\s/.test(line)) {
      blocks.push(<Text key={blocks.length} size="sm" pl="sm">{inline(line.replace(/^[-*•]\s*/, "• "))}</Text>);
    } else {
      blocks.push(<Text key={blocks.length} size="sm" style={{ whiteSpace: "pre-wrap" }}>{inline(line)}</Text>);
    }
    index++;
  }
  return <div style={{ display: "grid", gap: 8, minWidth: 0 }}>{blocks}</div>;
}

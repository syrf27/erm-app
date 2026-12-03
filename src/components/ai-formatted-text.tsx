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
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        const row = cells(lines[index++]);
        // Some model responses emit a one-cell table row and put its
        // explanation on the following plain-text lines. Keep that content
        // in the explanation column instead of rendering it below the table.
        if (row.length < headers.length) {
          const continuation: string[] = [];
          while (index < lines.length) {
            const next = lines[index].trim();
            if (!next) { index++; continue; }
            if (next.startsWith("|") || /^#{1,6}\s/.test(next) || /^\*\*[^*]+\*\*$/.test(next)) break;
            continuation.push(next);
            index++;
          }
          while (row.length < headers.length) row.push("");
          row[headers.length - 1] = continuation.join("\n");
        }
        rows.push(row);
      }
      blocks.push(
        <ScrollArea key={blocks.length} type="auto">
          <Table striped withTableBorder miw={520} verticalSpacing="xs" style={{ width: "100%", tableLayout: "fixed" }}>
            <Table.Thead><Table.Tr>{headers.map((header, cellIndex) => <Table.Th key={cellIndex} style={cellIndex === 0 ? { width: "28%" } : undefined}>{inline(header)}</Table.Th>)}</Table.Tr></Table.Thead>
            <Table.Tbody>{rows.map((row, rowIndex) => <Table.Tr key={rowIndex}>{headers.map((_, cellIndex) => <Table.Td key={cellIndex} style={{ whiteSpace: "pre-line", verticalAlign: "top", lineHeight: 1.55 }}>{inline((row[cellIndex] || "").replace(/\s*•\s*/g, "\n• "))}</Table.Td>)}</Table.Tr>)}</Table.Tbody>
          </Table>
        </ScrollArea>,
      );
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

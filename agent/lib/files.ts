// A file the person added is one line in their message: [[file:ID:KIND:NAME]]. The app shows it as a file.
export type FileRef = { id: string; kind: "image" | "text"; name: string };

const line = /\[\[file:([0-9a-f]{32}):(image|text):([^\[\]\n]{1,80})\]\]/g;

export const cleanName = (name: string) => name.normalize("NFKC").replace(/[^\p{L}\p{N} ._()-]/gu, " ").replace(/\s+/g, " ").trim().slice(-80) || "file";
export const fileLines = (files: FileRef[]) => files.map(({ id, kind, name }) => `[[file:${id}:${kind}:${cleanName(name)}]]`).join("\n");

/** Splits a message into the person's words and their files. */
export function splitFiles(message: string): { text: string; files: FileRef[] } {
  const files = [...message.matchAll(line)].map(([, id, kind, name]) => ({ id: id!, kind: kind as FileRef["kind"], name: name! }));
  return { text: message.replace(line, "").trim(), files };
}

export const uploadLimits = { bytes: 3_000_000, textBytes: 120_000, waiting: 20, allBytes: 60_000_000 };

/** What a file really is, from its first bytes. The name and type that a browser sends are not proof. */
export function fileType(data: Uint8Array): "image/png" | "image/jpeg" | "text/plain" | undefined {
  const starts = (...bytes: number[]) => bytes.every((byte, i) => data[i] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (!data.length || data.length > uploadLimits.textBytes || data.includes(0)) return undefined;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return "text/plain";
  } catch {
    return undefined;
  }
}

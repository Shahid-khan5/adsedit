import { createSignal, untrack } from "solid-js";
import { cleanName, fileLines, type FileRef } from "../agent/lib/files";
import { accessToken } from "./auth";

export type Attached = { key: number; name: string; state: "processing" | "done" | "error"; note: string; preview?: string | undefined; ref?: FileRef | undefined; file: File };
export type Uploads = ReturnType<typeof createUploads>;

export const pictures = "image/*,.heic";
export const documents = ".pdf,.txt,.md,.csv";
const most = 5;
const mb = 1_000_000;

class Problem extends Error {}

type Ready = { body: Blob; size?: string };

/** Makes any picture this browser can open into a PNG or JPEG of a sensible size. */
async function readPicture(file: File): Promise<Ready> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Problem(/hei[cf]/i.test(file.name + file.type) ? "This browser cannot open HEIC. Save it as JPG first." : "I cannot open this picture.");
    });
    const drawing = /svg/.test(file.type);
    const [w, h] = [image.naturalWidth || 1000, image.naturalHeight || 1000];
    // A drawing has no pixels of its own, so it can be made large.
    let scale = drawing ? 1600 / Math.max(w, h) : Math.min(1, 1800 / Math.max(w, h));
    for (let tries = 0; tries < 4; tries++, scale *= 0.7) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const pen = canvas.getContext("2d", { willReadFrequently: true })!;
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      // A logo with a clear background must keep it.
      const clear = file.type !== "image/jpeg" && pen.getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value < 250);
      const body = await new Promise<Blob | null>((done) => canvas.toBlob(done, clear ? "image/png" : "image/jpeg", 0.9));
      if (body && body.size < 2.9 * mb) return { body, size: `${canvas.width}x${canvas.height}` };
    }
    throw new Problem("This picture is too big.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Takes the words out of a PDF, here in the browser. */
async function readPdf(file: File): Promise<string> {
  const [pdf, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdf.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const book = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(book.numPages, 30); n++) {
      const { items } = await (await book.getPage(n)).getTextContent();
      pages.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
    }
    return pages.join("\n\n");
  } catch (error) {
    throw new Problem(error instanceof Error && error.name === "PasswordException" ? "This PDF has a password." : "I cannot open this PDF.");
  } finally {
    await task.destroy();
  }
}

async function prepare(file: File): Promise<Ready> {
  if (file.size > 25 * mb) throw new Problem("This file is bigger than 25 MB.");
  if (/^image\//.test(file.type) || /\.hei[cf]$/i.test(file.name)) return await readPicture(file);
  const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!pdf && !/^text\//.test(file.type) && !/\.(txt|md|csv)$/i.test(file.name)) throw new Problem("Use a picture, a PDF or a text file.");
  const text = (pdf ? await readPdf(file) : await file.text()).replaceAll("\0", "").trim();
  if (text.replace(/\s/g, "").length < 10) throw new Problem(pdf ? "This PDF has no text, only pictures. Add a screenshot of it." : "This file is empty.");
  return { body: new Blob([text.slice(0, 30_000)], { type: "text/plain" }) };
}

async function send(file: File, { body, size }: Ready): Promise<FileRef> {
  const name = cleanName(file.name);
  const response = await fetch("/eve/v1/uploads", {
    method: "POST",
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": body.type, "x-file-name": encodeURIComponent(name), ...(size ? { "x-file-size": size } : {}) },
    body,
  }).catch(() => undefined);
  const answer = (await response?.json().catch(() => undefined)) as { id?: string; kind?: FileRef["kind"]; error?: string } | undefined;
  if (!response?.ok || !answer?.id || !answer.kind) throw new Problem(answer?.error ?? "The upload did not work. Please try again.");
  return { id: answer.id, kind: answer.kind, name };
}

let next = 0;

/** The files a person is adding to one message. later: they have no account yet, so the files stay here and are sent after they sign up. */
export function createUploads(later = false) {
  const [items, setItems] = createSignal<Attached[]>([]);
  const change = (key: number, now: Partial<Attached>) => setItems((all) => all.map((item) => (item.key === key ? { ...item, ...now } : item)));
  const forget = (gone: Attached[]) => gone.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));

  const add = (files: Iterable<File>) => {
    const room = most - untrack(items).length;
    for (const file of [...files].slice(0, Math.max(0, room))) {
      const key = next++;
      setItems((all) => [...all, { key, name: file.name, state: "processing", note: "Adding", file }]);
      void prepare(file)
        .then(async (ready) => {
          if (ready.size) change(key, { preview: URL.createObjectURL(ready.body) });
          const ref = later ? undefined : await send(file, ready);
          change(key, { state: "done", ref, note: ready.size ? "Picture" : "Document" });
        })
        .catch((error: unknown) => change(key, { state: "error", note: error instanceof Problem ? error.message : "That did not work. Please try again." }));
    }
  };
  const remove = (key: number) => {
    forget(untrack(items).filter((item) => item.key === key));
    setItems((all) => all.filter((item) => item.key !== key));
  };
  return {
    items,
    add,
    remove,
    full: () => items().length >= most,
    waiting: () => items().some((item) => item.state === "processing"),
    ready: () => items().some((item) => item.state === "done"),
    files: () => untrack(items).flatMap((item) => (item.state === "done" ? [item.file] : [])),
    /** The message with its files, and an empty list for the next one. */
    take: (text: string) => {
      const now = untrack(items);
      forget(now);
      setItems([]);
      return [text, fileLines(now.flatMap((item) => (item.ref ? [item.ref] : [])))].filter(Boolean).join("\n\n");
    },
  };
}

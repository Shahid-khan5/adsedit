// The browser runs as its own process next to eve. See server/browser.mjs.
const base = () => `http://127.0.0.1:${process.env.BROWSER_PORT ?? 4102}`;

export type SiteFile = { name: string; type: string; data: string; width?: number; height?: number; about: string };
export type FontFile = { family: string; weight: string; style: string; data: string };
export type Brand = {
  colours: { backgrounds: string[]; words: string[] };
  buttons: { background: string; text: string; corners: string }[];
  corners: string;
  fonts: { headings: string; headingWeight: string; text: string };
};
export type SiteReading = {
  url: string;
  title: string;
  description: string;
  text: string;
  pages: { url: string; title: string; text: string }[];
  brand: Brand;
  assets: SiteFile[];
  fonts: FontFile[];
  /** The whole home page as a picture, base64 jpeg. */
  whole: string;
};
export type AdDrawing = { jpeg: string; problems: string[]; words: string };
type AdFile = { name: string; type: string; data: string; font?: { family: string; weight: string; style: string } };

async function ask<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(base() + path, {
    method: "POST",
    body: JSON.stringify(body),
    signal: AbortSignal.any([AbortSignal.timeout(75_000), ...(signal ? [signal] : [])]),
  });
  const answer = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(answer.error ?? "The browser did not answer.");
  return answer;
}

export const openSite = (url: string, signal?: AbortSignal) => ask<SiteReading>("/site", { url }, signal);
export const drawCode = (html: string, files: AdFile[], signal?: AbortSignal) => ask<AdDrawing>("/ad", { html, files }, signal);
/** The finished picture in full quality. */
export const drawFinal = (html: string, files: AdFile[]) => ask<{ png: string }>("/ad", { html, files, final: true });

export type PythonResult = { ok: boolean; output: string; files: { name: string; type: string; data: string }[] };
/** Python runs in a Google Cloud Run sandbox: no internet, no keys, one folder. Without a sandbox it never runs. */
export const canRunPython = () => fetch(`${base()}/`).then(async (r) => ((await r.json()) as { python: boolean }).python, () => false);
export const runPython = (code: string, files: AdFile[], signal?: AbortSignal) => ask<PythonResult>("/python", { code, files }, signal);

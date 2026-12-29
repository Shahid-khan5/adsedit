import type { SupabaseClient } from "@supabase/supabase-js";

type Login = { email: string; password: string };
type Config = { supabaseUrl: string | null; supabaseKey: string | null; reviewer?: Login | null };

let settings: Promise<Config | null> | undefined;
const readConfig = () => (settings ??= fetch("/config.json").then((r) => (r.ok ? r.json() : null)).catch(() => null) as Promise<Config | null>);

/** The shared account for reviewers, or null when this server has none. */
export const reviewerLogin = async (): Promise<Login | null> => (await readConfig())?.reviewer ?? null;

let client: Promise<SupabaseClient | undefined> | undefined;

/** The login service, or undefined when this server has none set up (then everyone is a guest). */
export function getAuth(): Promise<SupabaseClient | undefined> {
  client ??= (async () => {
    const config = await readConfig();
    if (!config?.supabaseUrl || !config?.supabaseKey) return undefined;
    const { createClient } = await import("@supabase/supabase-js");
    return createClient(config.supabaseUrl, config.supabaseKey);
  })();
  return client;
}

/** A fresh access token. Supabase renews it when it is about to end. */
export async function accessToken(): Promise<string> {
  const { data } = (await (await getAuth())?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? "";
}

// What the person typed and added on the landing page waits here, in their own browser, while they sign up.
const PENDING = "campaign-studio:first-message";

function shelf<T>(mode: IDBTransactionMode, use: (files: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open("adsedit", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("files");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const action = opening.result.transaction("files", mode);
      const request = use(action.objectStore("files"));
      action.oncomplete = () => {
        opening.result.close();
        resolve(request.result);
      };
      action.onerror = action.onabort = () => reject(action.error);
    };
  });
}

export async function rememberFirst(text: string, files: File[]) {
  // Blocked storage only means they type it again.
  try {
    sessionStorage.setItem(PENDING, text);
  } catch {}
  await shelf("readwrite", (all) => all.put({ files, at: Date.now() }, PENDING)).catch(() => {});
}

export type First = { text: string; files: File[] };
export async function takeFirst(): Promise<First> {
  let text = "";
  try {
    text = sessionStorage.getItem(PENDING) ?? "";
    sessionStorage.removeItem(PENDING);
  } catch {}
  const kept = (await shelf("readonly", (all) => all.get(PENDING)).catch(() => undefined)) as { files: File[]; at: number } | undefined;
  if (kept) await shelf("readwrite", (all) => all.delete(PENDING)).catch(() => {});
  // Files from another day are not what they mean now.
  return { text, files: kept && Date.now() - kept.at < 60 * 60_000 ? kept.files : [] };
}

// Plain words for the errors people really meet.
export function explain(error: { code?: string | undefined; message: string }): string {
  switch (error.code) {
    case "invalid_credentials": return "The email or password is wrong.";
    case "email_not_confirmed": return "Please open the link we sent to your email first.";
    case "user_already_exists": case "email_exists": return "You already have an account. Log in instead.";
    case "weak_password": return "This password is too easy to guess. Use a longer one.";
    case "same_password": return "That is your old password. Choose a new one.";
    case "email_address_not_authorized": return "We cannot send emails to this address yet. Please try again later.";
    case "email_address_invalid": return "This email address does not look right.";
    case "over_email_send_rate_limit": case "over_request_rate_limit": return "Too many tries. Please wait a few minutes.";
    default: return /fetch|network/i.test(error.message) ? "I could not reach the server. Check your internet and try again." : error.message;
  }
}

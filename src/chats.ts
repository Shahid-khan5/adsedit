import type { Results } from "../agent/lib/results";
import type { SavedProject } from "../agent/lib/store";
import { accessToken } from "./auth";

const asMe = async () => ({ authorization: `Bearer ${await accessToken()}` });

export async function loadProjects(): Promise<SavedProject[] | undefined> {
  const response = await fetch("/eve/v1/projects", { headers: await asMe() }).catch(() => undefined);
  return response?.ok ? ((await response.json()) as SavedProject[]) : undefined;
}

export async function removeProject(id: string): Promise<boolean> {
  const response = await fetch(`/eve/v1/projects/${encodeURIComponent(id)}`, { method: "DELETE", headers: await asMe() }).catch(() => undefined);
  return response?.ok ?? false;
}

/** Reopens a project whose previous eve session ended, returning the new persistent session id. */
export async function continueProject(id: string): Promise<string | undefined> {
  const response = await fetch(`/eve/v1/projects/${encodeURIComponent(id)}/continue`, { method: "POST", headers: await asMe() }).catch(() => undefined);
  if (!response?.ok) return undefined;
  const body = (await response.json().catch(() => undefined)) as { sessionId?: string } | undefined;
  return body?.sessionId;
}

/** False when the server does not have this chat, or it belongs to someone else. */
export async function chatExists(id: string): Promise<boolean> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  try {
    const { status } = await fetch(`/eve/v1/session/${encodeURIComponent(id)}/stream`, { signal: stop.signal, headers: await asMe() });
    return ![401, 403, 404, 409].includes(status);
  } catch {
    // Offline or slow is not the same as gone.
    return true;
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}

export type ServiceState = { id: string; name: string; about: string; connected: boolean };

export async function loadServices(): Promise<ServiceState[]> {
  const response = await fetch("/eve/v1/accounts", { headers: await asMe() }).catch(() => undefined);
  return response?.ok ? ((await response.json()) as ServiceState[]) : [];
}

export async function connectService(id: string): Promise<{ url?: string; error?: string }> {
  const response = await fetch(`/eve/v1/accounts/${id}`, { method: "POST", headers: await asMe() }).catch(() => undefined);
  return ((await response?.json().catch(() => undefined)) as { url?: string; error?: string } | undefined) ?? {};
}

export async function disconnectService(id: string): Promise<void> {
  await fetch(`/eve/v1/accounts/${id}`, { method: "DELETE", headers: await asMe() }).catch(() => undefined);
}

/** Returns what went wrong, or nothing when the account is gone. */
export async function deleteAccount(): Promise<string | undefined> {
  const response = await fetch("/eve/v1/me", { method: "DELETE", headers: await asMe() });
  if (response.ok) return undefined;
  const answer = (await response.json().catch(() => ({}))) as { error?: unknown };
  return typeof answer.error === "string" ? answer.error : "Your account was not deleted. Please try again.";
}

export async function saveResults(id: string, results: Results | null): Promise<boolean> {
  const headers = { ...(await asMe()), "content-type": "application/json" };
  const response = await fetch(`/eve/v1/projects/${encodeURIComponent(id)}/results`, { method: "PUT", headers, body: JSON.stringify(results) }).catch(() => undefined);
  return response?.ok ?? false;
}

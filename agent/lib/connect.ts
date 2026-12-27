import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { services, type Service } from "./services.ts";
import { store } from "./store.ts";

// Sign-in to an outside service: OAuth 2.1 with PKCE. The service sees our public
// address /oauth/client.json as our id, so there is no shared secret to keep.
type Tokens = { access: string; refresh?: string | undefined; expiresAt?: number | undefined };
type Pending = { userId: string; service: string; verifier: string; until: number };

const appUrl = () => process.env.APP_URL?.replace(/\/+$/, "");
const key = () => {
  const value = Buffer.from(process.env.CONNECTIONS_KEY ?? "", "base64");
  if (value.length !== 32) throw new Error("Connections are not set up on this server.");
  return value;
};
/** Connections need a public address and a key. Without them the page does not offer any. */
export const canConnect = () => Boolean(appUrl()) && Buffer.from(process.env.CONNECTIONS_KEY ?? "", "base64").length === 32;

// Tokens are locked before they are saved. A copy of the database alone cannot use them.
function lock(value: unknown): Uint8Array {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}
function unlock<T>(saved: Uint8Array): T {
  const all = Buffer.from(saved);
  const decipher = createDecipheriv("aes-256-gcm", key(), all.subarray(0, 12));
  decipher.setAuthTag(all.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(all.subarray(28)), decipher.final()]).toString("utf8")) as T;
}

const get = (id: string): Service => {
  const found = Object.hasOwn(services, id) ? services[id] : undefined;
  if (!found) throw new Error("There is no such service.");
  return found;
};
type Endpoints = { issuer: string; authorization_endpoint: string; token_endpoint: string };
async function endpoints(service: Service): Promise<Endpoints> {
  const response = await fetch(`${service.authServer}/.well-known/oauth-authorization-server`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${service.name} did not answer.`);
  return (await response.json()) as Endpoints;
}
const redirect = () => `${appUrl()}/eve/v1/accounts/callback`;
export const clientId = () => `${appUrl()}/oauth/client.json`;
export const hash = (text: string) => createHash("sha256").update(text).digest("base64url");

/** Returns the address where the person signs in, and a secret for a cookie, so only this browser can finish. */
export async function startSignIn(userId: string, id: string): Promise<{ url: string; browser: string }> {
  const service = get(id);
  const { authorization_endpoint } = await endpoints(service);
  const browser = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  await store().saveSecret(`sign-in:${hash(browser)}`, lock({ userId, service: id, verifier, until: Date.now() + 10 * 60_000 } satisfies Pending));
  const url = new URL(authorization_endpoint);
  for (const [name, value] of Object.entries({
    response_type: "code",
    client_id: clientId(),
    redirect_uri: redirect(),
    scope: service.scope,
    state: hash(browser),
    code_challenge: hash(verifier),
    code_challenge_method: "S256",
    resource: service.mcp,
  })) url.searchParams.set(name, value);
  return { url: url.href, browser };
}

async function exchange(service: Service, fields: Record<string, string>): Promise<Tokens> {
  const { token_endpoint } = await endpoints(service);
  const response = await fetch(token_endpoint, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId(), resource: service.mcp, ...fields }),
    signal: AbortSignal.timeout(15_000),
  });
  const answer = (await response.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !answer.access_token) throw new Error(`${service.name} refused the sign-in (${answer.error ?? response.status}).`);
  return {
    access: answer.access_token,
    refresh: answer.refresh_token ?? fields.refresh_token,
    expiresAt: answer.expires_in ? Date.now() + (answer.expires_in - 60) * 1000 : undefined,
  };
}

const place = (userId: string, id: string) => `connection:${userId}:${id}`;

export async function finishSignIn(browser: string, params: URLSearchParams): Promise<string> {
  const state = hash(browser);
  if (params.get("state") !== state) throw new Error("This sign-in was started in another browser.");
  const saved = await store().secret(`sign-in:${state}`);
  await store().removeSecret(`sign-in:${state}`);
  const pending = saved && unlock<Pending>(saved);
  if (!pending || pending.until < Date.now()) throw new Error("This sign-in is too old. Please start again.");
  const service = get(pending.service);
  const issuer = params.get("iss");
  if (issuer && issuer !== (await endpoints(service)).issuer) throw new Error("The answer came from the wrong service.");
  const code = params.get("code");
  if (!code) throw new Error(params.get("error") === "access_denied" ? "You did not allow the connection." : `${service.name} did not finish the sign-in.`);
  const tokens = await exchange(service, { grant_type: "authorization_code", code, redirect_uri: redirect(), code_verifier: pending.verifier });
  await store().saveSecret(place(pending.userId, pending.service), lock(tokens));
  return service.name;
}

export async function connected(userId: string): Promise<string[]> {
  if (!canConnect()) return [];
  const prefix = `connection:${userId}:`;
  return (await store().secretNames(prefix)).map((name) => name.slice(prefix.length)).filter((id) => Object.hasOwn(services, id));
}

export const disconnect = (userId: string, id: string) => store().removeSecret(place(userId, id));

const renewing = new Map<string, Promise<Tokens>>();
/** A working token, renewed when it is about to end. undefined: the person has to connect again. */
export async function tokenFor(userId: string, id: string, fresh = false): Promise<{ token: string; expiresAt?: number } | undefined> {
  const where = place(userId, id);
  const saved = await store().secret(where);
  if (!saved) return undefined;
  let tokens = unlock<Tokens>(saved);
  if (fresh || (tokens.expiresAt && tokens.expiresAt < Date.now())) {
    if (!tokens.refresh) return void (await store().removeSecret(where));
    // Many services accept a refresh token only once, so two calls must share one renewal.
    let renewal = renewing.get(where);
    if (!renewal) {
      renewal = exchange(get(id), { grant_type: "refresh_token", refresh_token: tokens.refresh }).then(async (next) => {
        await store().saveSecret(where, lock(next));
        return next;
      });
      renewing.set(where, renewal);
      void renewal.catch(() => {}).finally(() => renewing.delete(where));
    }
    try {
      tokens = await renewal;
    } catch {
      return void (await store().removeSecret(where));
    }
  }
  return { token: tokens.access, ...(tokens.expiresAt ? { expiresAt: tokens.expiresAt } : {}) };
}

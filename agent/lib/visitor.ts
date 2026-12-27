import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { extractBearerToken, localDev, type AuthFn } from "eve/channels/auth";

let supabase: SupabaseClient | undefined;

/** Signed-in people. Supabase signs the token, and we check the signature on every request. */
const account: AuthFn<Request> = async (request) => {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  const token = extractBearerToken(request.headers.get("authorization"));
  if (!url || !key || !token) return null;
  supabase ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getClaims(token);
  const claims = data?.claims;
  if (error || !claims?.sub || claims.role !== "authenticated" || claims.iss !== `${url.replace(/\/+$/, "")}/auth/v1`) return null;
  return { attributes: {}, authenticator: "supabase", principalId: claims.sub, principalType: "user" };
};

// Without a login service, server/front.mjs gives each browser a random, secret visitor cookie.
// Its hash is the visitor's id, so a visitor can open only their own work.
const guest: AuthFn<Request> = (request) => {
  if (process.env.SUPABASE_URL) return null;
  const id = /(?:^|;\s*)visitor=([0-9a-f]{64})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1];
  if (!id) return null;
  return {
    attributes: {},
    authenticator: "visitor-cookie",
    principalId: createHash("sha256").update(id).digest("hex"),
    principalType: "user",
  };
};

export const visitorAuth = [account, guest, localDev()];

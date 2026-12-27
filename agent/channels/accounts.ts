import { routeAuth } from "eve/channels/auth";
import { DELETE, defineChannel, GET, POST } from "eve/channels";
import { canConnect, connected, disconnect, finishSignIn, startSignIn } from "../lib/connect.ts";
import { services } from "../lib/services.ts";
import { visitorAuth } from "../lib/visitor.ts";

const cookie = "connecting";
const back = (query: Record<string, string>) =>
  new Response(null, {
    status: 303,
    headers: { location: `/app?${new URLSearchParams(query)}`, "set-cookie": `${cookie}=; Path=/eve/v1/accounts; HttpOnly; Secure; SameSite=Lax; Max-Age=0` },
  });

/** The person's accounts at other services. */
export default defineChannel({
  routes: [
    GET("/eve/v1/accounts", async (request) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      const on = await connected(who.principalId);
      const list = canConnect() ? Object.entries(services).map(([id, { name, about }]) => ({ id, name, about, connected: on.includes(id) })) : [];
      return Response.json(list, { headers: { "cache-control": "no-store" } });
    }),
    POST("/eve/v1/accounts/:id", async (request, { params }) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      try {
        const { url, browser } = await startSignIn(who.principalId, params.id ?? "");
        return Response.json({ url }, { headers: { "set-cookie": `${cookie}=${browser}; Path=/eve/v1/accounts; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
      } catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : "That did not work." }, { status: 400 });
      }
    }),
    DELETE("/eve/v1/accounts/:id", async (request, { params }) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      await disconnect(who.principalId, params.id ?? "");
      return new Response(null, { status: 204 });
    }),
    // The other service sends the person back here.
    GET("/eve/v1/accounts/callback", async (request) => {
      const browser = new RegExp(`(?:^|;\\s*)${cookie}=([\\w-]{43})(?:;|$)`).exec(request.headers.get("cookie") ?? "")?.[1];
      try {
        if (!browser) throw new Error("This sign-in is too old. Please start again.");
        return back({ connected: await finishSignIn(browser, new URL(request.url).searchParams) });
      } catch (error) {
        console.error("[connections]", error);
        return back({ problem: error instanceof Error ? error.message : "The connection did not work." });
      }
    }),
  ],
});

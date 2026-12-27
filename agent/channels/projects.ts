import { randomBytes } from "node:crypto";
import { routeAuth } from "eve/channels/auth";
import { DELETE, defineChannel, GET, POST, PUT } from "eve/channels";
import { resultsSchema } from "../lib/results.ts";
import { store } from "../lib/store.ts";
import { visitorAuth } from "../lib/visitor.ts";

// A person's saved ads, newest first.
export default defineChannel({
  routes: [
    GET("/eve/v1/projects", async (request) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      return Response.json(await store().projects(who.principalId), { headers: { "cache-control": "no-store" } });
    }),
    PUT("/eve/v1/projects/:id/results", async (request, { params }) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      const results = resultsSchema.nullable().safeParse(await request.json().catch(() => undefined));
      if (!results.success) return Response.json({ error: "These results are not complete." }, { status: 400 });
      const saved = await store().saveResults(params.id ?? "", who.principalId, results.data);
      return saved ? new Response(null, { status: 204 }) : Response.json({ error: "This project does not exist." }, { status: 404 });
    }),
    DELETE("/eve/v1/projects/:id", async (request, { params }) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      await store().removeProject(params.id ?? "", who.principalId);
      return new Response(null, { status: 204 });
    }),
    // Reopens a project whose previous eve session ended or came from an older version,
    // preserving all saved brand facts, pictures, ads, and results under a fresh persistent session.
    POST("/eve/v1/projects/:id/continue", async (request, { from, params }) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      const oldId = params.id ?? "";
      const owned = (await store().projects(who.principalId)).find((p) => p.id === oldId);
      const page = owned ? await store().page(oldId) : undefined;
      if (!owned || !page) return Response.json({ error: "This project does not exist." }, { status: 404 });

      const adSummary = owned.ads.length
        ? owned.ads.map((ad) => `- ${ad.id.replace("ad-", "Ad ")}: "${ad.headline}" (${ad.idea})${ad.html === undefined ? " [legacy image, make a new ad if they want edits]" : ""}`).join("\n")
        : "No finished ads yet.";
      const history = [
        {
          role: "user" as const,
          text: page.url
            ? `Continuing my project for ${owned.title} (${page.url}).`
            : `Continuing my project for ${owned.title}.`,
        },
        {
          role: "assistant" as const,
          text: `Welcome back to ${owned.title}. Your saved brand details and ads are loaded:\n${adSummary}\nTell me what you want to change or ask for six new ideas.`,
        },
      ];

      const { session } = await from(`project:${oldId}:${randomBytes(6).toString("hex")}`).create({ auth: who, history });
      const moved = await store().rebindProject(oldId, session.id, who.principalId);
      if (!moved) return Response.json({ error: "Could not reopen this project." }, { status: 404 });
      return Response.json({ sessionId: session.id }, { headers: { "cache-control": "no-store" } });
    }),
  ],
});

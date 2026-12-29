import { extractBearerToken, routeAuth } from "eve/channels/auth";
import { DELETE, defineChannel } from "eve/channels";
import { emailIn, signedInAgo } from "../lib/recent.ts";
import { store } from "../lib/store.ts";
import { visitorAuth } from "../lib/visitor.ts";

export default defineChannel({
  routes: [
    DELETE("/eve/v1/me", async (request) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      const no = (status: number, error: string) => Response.json({ error }, { status });
      // The token is already checked. A stolen old one must not be enough to delete an account.
      if (who.authenticator !== "supabase" || signedInAgo(extractBearerToken(request.headers.get("authorization")) ?? "") > 5 * 60)
        return no(403, "Please type your password again.");
      // Reviewers share this account. The token is already checked, so its email can be trusted.
      const shared = process.env.REVIEWER_EMAIL?.toLowerCase();
      if (shared && emailIn(extractBearerToken(request.headers.get("authorization")) ?? "") === shared) return no(403, "The shared reviewer account cannot be deleted.");
      try {
        return (await store().removeUser(who.principalId)) ? new Response(null, { status: 204 }) : no(501, "This preview cannot delete accounts.");
      } catch (error) {
        console.error("[account]", error);
        return no(500, "Your account was not deleted. Please try again.");
      }
    }),
  ],
});

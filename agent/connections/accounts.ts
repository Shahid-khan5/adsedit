import { ConnectionAuthorizationFailedError, defineDynamic, defineMcpClientConnection } from "eve/connections";
import { connected, tokenFor } from "../lib/connect.ts";
import { services } from "../lib/services.ts";

// Looking and status checks are free. Everything else can use the person's credits, so they approve it first.
const onlyLooks = /(__|_)(get|list|search|show|describe|estimate|balance|check|status)(_|$)/i;

/** The services this person connected in the app. */
export default defineDynamic(async (ctx) => {
  const userId = ctx.session.auth.current?.principalId;
  if (!userId) return null;
  // This runs before every model call. One look at the database per turn is enough.
  const ids = await ctx.memo([ctx.turn?.id ?? null, userId], () => connected(userId));
  if (!ids.length) return null;
  return Object.fromEntries(
    ids.map((id) => {
      const service = services[id]!;
      return [
        id,
        defineMcpClientConnection({
          url: service.mcp,
          description: `${service.name}. ${service.about}`,
          instanceKey: `${id}-${userId}`,
          approval: ({ toolName }) => (onlyLooks.test(toolName) ? "not-applicable" : "user-approval"),
          auth: {
            principalType: "user",
            getToken: async () => {
              const token = await tokenFor(userId, id);
              if (!token) throw new ConnectionAuthorizationFailedError(id, { reason: "connect_again", retryable: false });
              return token;
            },
          },
        }),
      ];
    }),
  );
});

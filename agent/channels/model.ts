import { defineChannel, GET } from "eve/channels";
import { modelStatus } from "../lib/model-status.ts";

// The page reads this while the agent works, to say in plain words when Google is busy.
export default defineChannel({
  routes: [
    GET("/eve/v1/model/status", async () => {
      const { state, message, at } = modelStatus();
      return Response.json({ state, message, at }, { headers: { "cache-control": "no-store" } });
    }),
  ],
});

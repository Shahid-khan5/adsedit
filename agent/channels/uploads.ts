import { randomBytes } from "node:crypto";
import { routeAuth } from "eve/channels/auth";
import { defineChannel, POST } from "eve/channels";
import { cleanName, fileType, uploadLimits } from "../lib/files.ts";
import { store } from "../lib/store.ts";
import { visitorAuth } from "../lib/visitor.ts";

// Takes one file. It waits here until the agent opens it in a chat, or for a day.
export default defineChannel({
  routes: [
    POST("/eve/v1/uploads", async (request) => {
      const who = await routeAuth(request, visitorAuth);
      if (who instanceof Response) return who;
      const no = (status: number, error: string) => Response.json({ error }, { status });
      const data = new Uint8Array(await request.arrayBuffer());
      if (data.length > uploadLimits.bytes) return no(413, "This file is too big.");
      const type = fileType(data);
      if (!type) return no(415, "I cannot read this file.");
      let name = "file";
      try {
        name = cleanName(decodeURIComponent(request.headers.get("x-file-name") ?? ""));
      } catch {
        // A broken name is not worth losing the file for.
      }
      const size = /^(\d{1,5})x(\d{1,5})$/.exec(request.headers.get("x-file-size") ?? "");
      const id = randomBytes(16).toString("hex");
      const saved = await store().saveUpload({ id, userId: who.principalId, name, type, data, ...(size ? { width: Number(size[1]), height: Number(size[2]) } : {}) });
      return saved ? Response.json({ id, kind: type === "text/plain" ? "text" : "image" }, { status: 201 }) : no(429, "Too many files are waiting. Send the ones you have first, or try again later.");
    }),
  ],
});

import { defineChannel, GET } from "eve/channels";
import { store } from "../lib/store.ts";

// The id is 128 random bits, so only someone who has seen the ad can open its picture.
export default defineChannel({
  routes: [
    GET("/eve/v1/pictures/:id", async (request, { params }) => {
      const found = await store().picture(params.id ?? "");
      if (!found) return new Response("Not found", { status: 404 });
      // iPhones play sound and video only when they can ask for a part of the file.
      const part = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
      const size = found.data.length;
      const from = part ? Number(part[1]) : 0;
      const to = part?.[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
      if (from > to) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
      return new Response(found.data.subarray(from, to + 1) as Uint8Array<ArrayBuffer>, {
        status: part ? 206 : 200,
        headers: {
          "accept-ranges": "bytes",
          ...(part ? { "content-range": `bytes ${from}-${to}/${size}` } : {}),
          "content-type": found.type, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff",
          // A logo can be an SVG from someone else's website. It must never run anything here.
          "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
      });
    }),
  ],
});

import pg from "pg";
import type { Ad, OldAd } from "./ads.ts";
import { imageLimits } from "./config.ts";
import { uploadLimits } from "./files.ts";
import type { SitePage } from "./page.ts";
import type { Results } from "./results.ts";

export type Picture = { data: Uint8Array; type: string };
/** A file that waits for the agent to open it. */
export type Upload = { id: string; userId: string; name: string; type: string; data: Uint8Array; width?: number | undefined; height?: number | undefined };
export type SavedProject = { id: string; title: string; createdAt: string; ads: AnyAd[]; results: Results | null; colours: string[] };
type AnyAd = Ad | OldAd;

type Store = {
  /** Changes what is known about the business, one change after the other. Makes the project if it is new. */
  changePage(id: string, userId: string, change: (now: SitePage | undefined) => SitePage): Promise<SitePage>;
  /** Keeps the ad results of a project, or clears them. False when it is not this person's project. */
  saveResults(id: string, userId: string, results: Results | null): Promise<boolean>;
  /** Removes a chat with its ads and files. Only for its owner. */
  removeProject(id: string, userId: string): Promise<void>;
  /** Moves an existing project, its ads, and its pictures to a new eve session id. Only for its owner. */
  rebindProject(oldId: string, newId: string, userId: string): Promise<boolean>;
  /** Deletes the login and everything this person made. False when this server cannot do that. */
  removeUser(userId: string): Promise<boolean>;
  page(id: string): Promise<SitePage | undefined>;
  saveAd(projectId: string, ad: Ad): Promise<void>;
  ads(projectId: string): Promise<AnyAd[]>;
  savePicture(projectId: string, id: string, picture: Picture): Promise<void>;
  picture(id: string): Promise<Picture | undefined>;
  /** False when too many files are waiting already. */
  saveUpload(upload: Upload): Promise<boolean>;
  /** This person's waiting files, in the order of the ids. */
  uploads(ids: string[], userId: string): Promise<Upload[]>;
  removeUploads(ids: string[], userId: string): Promise<void>;
  projects(userId: string): Promise<SavedProject[]>;
  /** Small locked values, such as the keys to a connected account. */
  saveSecret(name: string, value: Uint8Array): Promise<void>;
  secret(name: string): Promise<Uint8Array | undefined>;
  secretNames(prefix: string): Promise<string[]>;
  removeSecret(name: string): Promise<void>;
  /** Adds one to today's count and returns it. */
  count(kind: string): Promise<number>;
};

/** Sketches live in the chat only. */
const finished = (ads: AnyAd[]) => ads.filter((ad) => !("sketch" in ad && ad.sketch));
const title = (page: SitePage) => (page.url ? new URL(page.url).hostname.replace(/^www\./, "") : page.title || "My ads");

function memoryStore(): Store {
  const projects = new Map<string, { userId: string; page: SitePage; at: string; ads: Map<string, AnyAd>; results: Results | null }>();
  const pictures = new Map<string, Picture>();
  const counts = new Map<string, number>();
  const secrets = new Map<string, Uint8Array>();
  const waiting = new Map<string, Upload>();
  const trim = (map: Map<string, unknown>, max: number) => {
    for (const key of map.keys()) {
      if (map.size <= max) break;
      map.delete(key);
    }
  };
  return {
    async changePage(id, userId, change) {
      const page = change(projects.get(id)?.page);
      projects.set(id, { userId, page, at: new Date().toISOString(), ads: projects.get(id)?.ads ?? new Map(), results: projects.get(id)?.results ?? null });
      trim(projects, 200);
      return page;
    },
    async saveResults(id, userId, results) {
      const found = projects.get(id);
      if (found?.userId !== userId) return false;
      found.results = results;
      return true;
    },
    // Without a database there is no login to delete.
    removeUser: async () => false,
    async removeProject(id, userId) {
      if (projects.get(id)?.userId === userId) projects.delete(id);
    },
    async rebindProject(oldId, newId, userId) {
      const found = projects.get(oldId);
      if (!found || found.userId !== userId) return false;
      if (oldId === newId) return true;
      projects.set(newId, found);
      projects.delete(oldId);
      return true;
    },
    page: async (id) => projects.get(id)?.page,
    saveAd: async (id, ad) => void projects.get(id)?.ads.set(ad.id, ad),
    ads: async (id) => [...(projects.get(id)?.ads.values() ?? [])],
    async savePicture(_project, id, picture) {
      pictures.set(id, picture);
      trim(pictures, 150);
    },
    picture: async (id) => pictures.get(id) ?? waiting.get(id),
    async saveUpload(upload) {
      if ([...waiting.values()].filter((u) => u.userId === upload.userId).length >= uploadLimits.waiting) return false;
      waiting.set(upload.id, upload);
      trim(waiting, 100);
      return true;
    },
    uploads: async (ids, userId) => ids.flatMap((id) => (waiting.get(id)?.userId === userId ? [waiting.get(id)!] : [])),
    async removeUploads(ids, userId) {
      for (const id of ids) if (waiting.get(id)?.userId === userId) waiting.delete(id);
    },
    projects: async (userId) =>
      [...projects]
        .filter(([, p]) => p.userId === userId)
        .map(([id, p]) => ({ id, title: title(p.page), createdAt: p.at, ads: finished([...p.ads.values()]), results: p.results, colours: p.page.colours }))
        .reverse(),
    saveSecret: async (name, value) => void secrets.set(name, value),
    secret: async (name) => secrets.get(name),
    secretNames: async (prefix) => [...secrets.keys()].filter((name) => name.startsWith(prefix)),
    removeSecret: async (name) => void secrets.delete(name),
    async count(kind) {
      const key = `${new Date().toISOString().slice(0, 10)} ${kind}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts.get(key)!;
    },
  };
}

function postgresStore(connectionString: string): Store {
  // Supabase's free plan allows few connections, so keep this small.
  const pool = new pg.Pool({ connectionString, max: 2, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
  pool.on("error", (error) => console.error("[database]", error.message));
  const rows = async <T>(sql: string, values: unknown[]) => (await pool.query(sql, values)).rows as T[];
  return {
    async changePage(id, userId, change) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        // The lock makes a second change wait until this one is saved.
        await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [id]);
        const found = (await client.query("select page, user_id from studio.projects where id = $1", [id])).rows[0] as { page: SitePage; user_id: string } | undefined;
        if (found && found.user_id !== userId) throw new Error("This project belongs to someone else.");
        const page = change(found?.page);
        await client.query("insert into studio.projects (id, user_id, page) values ($1, $2, $3) on conflict (id) do update set page = excluded.page", [id, userId, JSON.stringify(page)]);
        await client.query("commit");
        return page;
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    saveResults: async (id, userId, results) =>
      (await rows("update studio.projects set results = $3 where id = $1 and user_id = $2 returning id", [id, userId, results && JSON.stringify(results)])).length === 1,
    async removeUser(userId) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("delete from studio.projects where user_id = $1", [userId]);
        await client.query("delete from studio.uploads where user_id = $1", [userId]);
        await client.query("delete from studio.secrets where starts_with(name, $1)", [`connection:${userId}:`]);
        // Supabase's own tables follow by themselves.
        await client.query("delete from auth.users where id = $1", [userId]);
        await client.query("commit");
        return true;
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    removeProject: async (id, userId) => void (await rows("delete from studio.projects where id = $1 and user_id = $2", [id, userId])),
    async rebindProject(oldId, newId, userId) {
      if (oldId === newId) return true;
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [oldId]);
        const found = (await client.query("select page, created_at, results from studio.projects where id = $1 and user_id = $2", [oldId, userId])).rows[0] as
          | { page: SitePage; created_at: Date; results: Results | null }
          | undefined;
        if (!found) {
          await client.query("rollback");
          return false;
        }
        await client.query(
          "insert into studio.projects (id, user_id, page, created_at, results) values ($1, $2, $3, $4, $5)",
          [newId, userId, JSON.stringify(found.page), found.created_at, found.results ? JSON.stringify(found.results) : null],
        );
        await client.query("update studio.ads set project_id = $1 where project_id = $2", [newId, oldId]);
        await client.query("update studio.pictures set project_id = $1 where project_id = $2", [newId, oldId]);
        await client.query("delete from studio.projects where id = $1 and user_id = $2", [oldId, userId]);
        await client.query("commit");
        return true;
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    page: async (id) => (await rows<{ page: SitePage }>("select page from studio.projects where id = $1", [id]))[0]?.page,
    async saveAd(projectId, ad) {
      await rows(
        `insert into studio.ads (project_id, id, data) values ($1, $2, $3)
         on conflict (project_id, id) do update set data = excluded.data`,
        [projectId, ad.id, JSON.stringify(ad)],
      );
    },
    ads: async (projectId) =>
      (await rows<{ data: AnyAd }>("select data from studio.ads where project_id = $1 order by id", [projectId])).map((r) => r.data),
    async savePicture(projectId, id, picture) {
      await rows("insert into studio.pictures (id, project_id, type, data, bytes) values ($1, $2, $3, $4, $5)", [
        id, projectId, picture.type, Buffer.from(picture.data), picture.data.length,
      ]);
      // The free plan holds 500 MB. The oldest pictures make room for new ones.
      await rows(
        `delete from studio.pictures where id in (
           select id from (select id, sum(bytes) over (order by created_at desc) as total from studio.pictures) p where total > $1)`,
        [imageLimits.maxBytes],
      );
    },
    // A file can be seen in the chat before the agent has opened it.
    picture: async (id) => (await rows<Picture>("select type, data from studio.pictures where id = $1 union all select type, data from studio.uploads where id = $1 limit 1", [id]))[0],
    async saveUpload({ id, userId, name, type, data, width, height }) {
      await rows("delete from studio.uploads where created_at < now() - interval '1 day'", []);
      const saved = await rows(
        `insert into studio.uploads (id, user_id, name, type, data, bytes, width, height)
         select $1, $2, $3, $4, $5::bytea, $6::integer, $7::integer, $8::integer
         where (select count(*) from studio.uploads where user_id = $2) < $9::integer and (select coalesce(sum(bytes), 0) from studio.uploads) + $6::integer < $10::bigint returning id`,
        [id, userId, name, type, Buffer.from(data), data.length, width ?? null, height ?? null, uploadLimits.waiting, uploadLimits.allBytes],
      );
      return saved.length === 1;
    },
    uploads: async (ids, userId) =>
      (
        await rows<Upload>(
          `select id, user_id as "userId", name, type, data, width, height from studio.uploads
           where id = any($1) and user_id = $2 order by array_position($1, id)`,
          [ids, userId],
        )
      ).map((u) => ({ ...u, width: u.width ?? undefined, height: u.height ?? undefined })),
    removeUploads: async (ids, userId) => void (await rows("delete from studio.uploads where id = any($1) and user_id = $2", [ids, userId])),
    async projects(userId) {
      const found = await rows<{ id: string; page: SitePage; created_at: Date; results: Results | null; ads: AnyAd[] | null }>(
        `select p.id, p.page, p.created_at, p.results, jsonb_agg(a.data order by a.id) filter (where a.id is not null) as ads
         from studio.projects p left join studio.ads a on a.project_id = p.id
         where p.user_id = $1 group by p.id order by p.created_at desc limit 50`,
        [userId],
      );
      return found.map((p) => ({ id: p.id, title: title(p.page), createdAt: p.created_at.toISOString(), ads: finished(p.ads ?? []), results: p.results, colours: p.page.colours ?? [] }));
    },
    async saveSecret(name, value) {
      await rows("insert into studio.secrets (name, value) values ($1, $2) on conflict (name) do update set value = excluded.value, saved_at = now()", [name, Buffer.from(value)]);
      // Sign-ins that nobody finished.
      await rows("delete from studio.secrets where name like 'sign-in:%' and saved_at < now() - interval '1 hour'", []);
    },
    secret: async (name) => (await rows<{ value: Uint8Array }>("select value from studio.secrets where name = $1", [name]))[0]?.value,
    secretNames: async (prefix) => (await rows<{ name: string }>("select name from studio.secrets where starts_with(name, $1)", [prefix])).map((r) => r.name),
    removeSecret: async (name) => void (await rows("delete from studio.secrets where name = $1", [name])),
    count: async (kind) =>
      (
        await rows<{ n: number }>(
          `insert into studio.usage (day, kind, n) values (current_date, $1, 1)
           on conflict (day, kind) do update set n = studio.usage.n + 1 returning n`,
          [kind],
        )
      )[0]!.n,
  };
}

// eve bundles tools and routes apart, so they share one store through globalThis.
const holder = globalThis as typeof globalThis & { __studioStore?: Store };
export const store = () =>
  (holder.__studioStore ??= process.env.STUDIO_DATABASE_URL ? postgresStore(process.env.STUDIO_DATABASE_URL) : memoryStore());

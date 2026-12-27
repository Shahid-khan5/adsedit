// Creates the tables for ads and pictures. Safe to run again.
//   node --env-file=.env scripts/db-setup.mjs
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.STUDIO_DATABASE_URL, connectionTimeoutMillis: 15_000 });
await client.connect();
await client.query(`
  create schema if not exists studio;
  -- Supabase's public API must never reach these tables. Only this server does.
  revoke all on schema studio from public, anon, authenticated;
  create table if not exists studio.projects (
    id text primary key,
    user_id text not null,
    page jsonb not null,
    created_at timestamptz not null default now()
  );
  alter table studio.projects add column if not exists results jsonb;
  create index if not exists projects_by_user on studio.projects (user_id, created_at desc);
  create table if not exists studio.ads (
    project_id text not null references studio.projects on delete cascade,
    id text not null,
    data jsonb not null,
    primary key (project_id, id)
  );
  create table if not exists studio.pictures (
    id text primary key,
    project_id text not null references studio.projects on delete cascade,
    type text not null,
    data bytea not null,
    bytes integer not null,
    created_at timestamptz not null default now()
  );
  -- Files a person added, until the agent opens them or for a day.
  create table if not exists studio.uploads (
    id text primary key,
    user_id text not null,
    name text not null,
    type text not null,
    data bytea not null,
    bytes integer not null,
    width integer,
    height integer,
    created_at timestamptz not null default now()
  );
  create index if not exists uploads_by_user on studio.uploads (user_id);
  create table if not exists studio.usage (
    day date not null,
    kind text not null,
    n integer not null,
    primary key (day, kind)
  );
  create table if not exists studio.secrets (
    name text primary key,
    value bytea not null,
    saved_at timestamptz not null default now()
  );
  alter table studio.secrets enable row level security;
  alter table studio.projects enable row level security;
  alter table studio.ads enable row level security;
  alter table studio.pictures enable row level security;
  alter table studio.uploads enable row level security;
  alter table studio.usage enable row level security;
`);
console.log("Tables are ready.");
await client.end();

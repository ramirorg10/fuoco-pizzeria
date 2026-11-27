import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";

/**
 * Postgres real en memoria (PGlite) con lo mínimo de Supabase simulado:
 * roles anon/authenticated, auth.users, auth.uid() y realtime.send().
 * Así se prueban de verdad la migración, la RLS y las funciones SQL.
 */
const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  create table auth.users (id uuid primary key, email text unique);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;

  create schema realtime;
  create table realtime.sent (topic text, event text, at timestamptz default clock_timestamp());
  create function realtime.send(payload jsonb, event text, topic text, private boolean)
  returns void language sql as $$ insert into realtime.sent (topic, event) values (topic, event) $$;

  grant usage on schema public to anon, authenticated;
`;

const root = join(import.meta.dirname, "..", "..");

export const ADMIN_ID = "00000000-0000-4000-8000-00000000000a";
export const MOZO_ID = "00000000-0000-4000-8000-00000000000b";
export const OUTSIDER_ID = "00000000-0000-4000-8000-00000000000c";
export const DEMO_TOKEN = "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c";

let template: Promise<File | Blob> | null = null;

async function buildTemplate() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  const migrations = join(root, "supabase/migrations");
  for (const file of readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(migrations, file), "utf8"));
  }
  await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  await db.exec(`
    insert into auth.users (id, email) values
      ('${ADMIN_ID}', 'admin@fuoco.demo'),
      ('${MOZO_ID}', 'mozo@fuoco.demo'),
      ('${OUTSIDER_ID}', 'cliente@ejemplo.com');
    insert into public.staff (user_id, role, display_name) values
      ('${ADMIN_ID}', 'admin', 'Admin demo'),
      ('${MOZO_ID}', 'mozo', 'Mozo demo');
  `);
  const dump = await db.dumpDataDir("none");
  await db.close();
  return dump;
}

/** Cada test parte de una copia limpia de la BD ya migrada (migrar una vez, clonar muchas). */
export async function createDatabase() {
  template ??= buildTemplate();
  const db = new PGlite({ loadDataDir: await template });
  await db.waitReady;
  return db;
}

export type Db = Awaited<ReturnType<typeof createDatabase>>;

/** Ejecuta `fn` como un rol de la API (anon o un usuario autenticado) y vuelve a superusuario. */
export async function as<T>(db: Db, who: "anon" | string, fn: () => Promise<T>): Promise<T> {
  if (who === "anon") {
    await db.exec(`select set_config('request.jwt.claim.sub', '', false); set role anon;`);
  } else {
    await db.exec(`select set_config('request.jwt.claim.sub', '${who}', false); set role authenticated;`);
  }
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

export async function one<T>(db: Db, sql: string, params: unknown[] = []): Promise<T> {
  const result = await db.query<T>(sql, params);
  return result.rows[0];
}

export async function productId(db: Db, name: string): Promise<string> {
  const row = await one<{ id: string }>(db, "select id from public.products where name = $1", [name]);
  return row.id;
}

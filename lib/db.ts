import { createClient, type Client } from "@libsql/client";

export const SEED_USERS = [
  { id: "u_alice", name: "Alice Martin", email: "alice@example.com" },
  { id: "u_bob", name: "Bob Chen", email: "bob@example.com" },
  { id: "u_carol", name: "Carol Diaz", email: "carol@example.com" },
];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS documents (
     id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
     title TEXT NOT NULL, content TEXT NOT NULL,
     version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shares (
     document_id TEXT NOT NULL REFERENCES documents(id),
     user_id TEXT NOT NULL REFERENCES users(id),
     role TEXT NOT NULL CHECK (role IN ('viewer','editor')),
     PRIMARY KEY (document_id, user_id))`,
];

/** Creates the tables and seeded users. Safe to run repeatedly. */
export async function initDb(db: Client): Promise<Client> {
  await db.batch(
    [
      ...SCHEMA,
      ...SEED_USERS.map((u) => ({
        sql: "INSERT OR IGNORE INTO users (id, name, email) VALUES (?, ?, ?)",
        args: [u.id, u.name, u.email],
      })),
    ],
    "write",
  );
  return db;
}

let ready: Promise<Client> | undefined;

export function getDb(): Promise<Client> {
  if (!ready) {
    const url = process.env.TURSO_DATABASE_URL || "file:local.db";
    if (process.env.VERCEL && url.startsWith("file:")) {
      return Promise.reject(new Error("TURSO_DATABASE_URL is not set"));
    }
    ready = initDb(createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })).catch((e) => {
      ready = undefined; // retry on the next request
      throw e;
    });
  }
  return ready;
}

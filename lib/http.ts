import type { Client } from "@libsql/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, SEED_USERS } from "./db";
import { AppError } from "./errors";

export const SESSION_COOKIE = "uid";

/** Mocked auth: the cookie names a seeded user. Not secure, by design (see README). */
export async function currentUser() {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  return SEED_USERS.find((u) => u.id === id) ?? null;
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on our side" }, { status: 500 });
  }
}

export function withUser(fn: (db: Client, userId: string) => Promise<unknown>) {
  return handle(async () => {
    const user = await currentUser();
    if (!user) throw new AppError(401, "Please sign in");
    return fn(await getDb(), user.id);
  });
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new AppError(400, "Invalid request body");
  return body;
}

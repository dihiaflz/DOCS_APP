"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { DocSummary } from "../lib/documents";
import { api } from "./client";

type User = { id: string; name: string; email: string };

export default function Home() {
  const router = useRouter();
  const [session, setSession] = useState<{ user: User | null; users: User[] }>();
  const [docs, setDocs] = useState<DocSummary[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await api("/api/session");
      setSession(s);
      if (s.user) setDocs((await api("/api/documents")).documents);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const open = (id: string) => router.push(`/docs/${id}`);

  if (!session) return <main className="page">{error ? <p className="error">{error}</p> : <p>Loading…</p>}</main>;

  if (!session.user) {
    return (
      <main className="page narrow">
        <h1>Ajaia Docs</h1>
        <p className="muted">Demo sign-in: pick a seeded user. No password.</p>
        {session.users.map((u) => (
          <button
            key={u.id}
            className="card user"
            disabled={busy}
            onClick={() => run(async () => { await api("/api/session", "POST", { userId: u.id }); await load(); })}
          >
            <strong>{u.name}</strong>
            <span className="muted">{u.email}</span>
          </button>
        ))}
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  const owned = docs?.filter((d) => d.role === "owner") ?? [];
  const shared = docs?.filter((d) => d.role !== "owner") ?? [];

  const section = (title: string, items: DocSummary[], empty: string) => (
    <section>
      <h2>{title}</h2>
      {items.length === 0 && <p className="muted">{empty}</p>}
      <ul className="doc-list">
        {items.map((d) => (
          <li key={d.id}>
            <Link href={`/docs/${d.id}`} className="card">
              <span>
                <strong>{d.title}</strong>
                <span className="muted">
                  {d.role === "owner" ? "" : `Owned by ${d.ownerName} · `}
                  Edited {new Date(d.updatedAt).toLocaleString()}
                </span>
              </span>
              <span className={`badge ${d.role}`}>{d.role}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <main className="page">
      <header className="top">
        <h1>Ajaia Docs</h1>
        <span>
          {session.user.name}{" "}
          <button onClick={() => run(async () => { await api("/api/session", "DELETE"); setDocs(undefined); await load(); })}>
            Switch user
          </button>
        </span>
      </header>

      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => run(async () => open((await api("/api/documents", "POST")).id))}>
          New document
        </button>
        <label className="button">
          Import file
          <input
            type="file"
            accept=".txt,.md,.docx"
            hidden
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const form = new FormData();
              form.set("file", file);
              run(async () => open((await api("/api/import", "POST", form)).id));
            }}
          />
        </label>
        <span className="muted">.txt, .md or .docx, up to 2 MB</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      {!docs ? (
        <p>Loading documents…</p>
      ) : (
        <>
          {section("My documents", owned, "No documents yet. Create one or import a file.")}
          {section("Shared with me", shared, "Nothing has been shared with you yet.")}
        </>
      )}
    </main>
  );
}

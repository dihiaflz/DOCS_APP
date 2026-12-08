import type { Client } from "@libsql/client";
import type { JSONContent } from "@tiptap/core";
import { EMPTY_DOC, validateContent } from "./content";
import { AppError } from "./errors";

export type Role = "owner" | "editor" | "viewer";
export type DocSummary = { id: string; title: string; role: Role; ownerName: string; updatedAt: string };
export type Doc = DocSummary & { content: JSONContent; version: number };
export type Share = { userId: string; name: string; email: string; role: "viewer" | "editor" };

export const MAX_TITLE = 120;

function cleanTitle(title: unknown): string {
  if (typeof title !== "string" || !title.trim()) throw new AppError(400, "Title cannot be empty");
  if (title.trim().length > MAX_TITLE) throw new AppError(400, `Title is limited to ${MAX_TITLE} characters`);
  return title.trim();
}

// Single source of truth for access: owner, else the share row, else nothing.
const ACCESS_SQL = `
  SELECT d.id, d.title, d.content, d.version, d.updated_at, u.name AS owner_name,
         CASE WHEN d.owner_id = :user THEN 'owner' ELSE s.role END AS role
  FROM documents d
  JOIN users u ON u.id = d.owner_id
  LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = :user
  WHERE (d.owner_id = :user OR s.user_id IS NOT NULL)`;

const toSummary = (r: any): DocSummary => ({
  id: r.id,
  title: r.title,
  role: r.role,
  ownerName: r.owner_name,
  updatedAt: r.updated_at,
});

export async function listDocuments(db: Client, userId: string): Promise<DocSummary[]> {
  const { rows } = await db.execute({ sql: `${ACCESS_SQL} ORDER BY d.updated_at DESC`, args: { user: userId } });
  return rows.map(toSummary);
}

export async function getDocument(db: Client, userId: string, id: string): Promise<Doc> {
  const { rows } = await db.execute({ sql: `${ACCESS_SQL} AND d.id = :id`, args: { user: userId, id } });
  const r: any = rows[0];
  // 404 rather than 403, so we don't reveal that a document exists.
  if (!r) throw new AppError(404, "Document not found, or you don't have access");
  return { ...toSummary(r), content: JSON.parse(r.content), version: Number(r.version) };
}

export async function createDocument(
  db: Client,
  userId: string,
  title: unknown = "Untitled document",
  content: unknown = EMPTY_DOC,
): Promise<string> {
  const id = crypto.randomUUID();
  await db.execute({
    sql: "INSERT INTO documents (id, owner_id, title, content, updated_at) VALUES (?, ?, ?, ?, ?)",
    args: [id, userId, cleanTitle(title), validateContent(content), new Date().toISOString()],
  });
  return id;
}

/** Saves title and/or content. `version` must match, so a stale tab can't overwrite newer work. */
export async function updateDocument(
  db: Client,
  userId: string,
  id: string,
  patch: { title?: unknown; content?: unknown; version?: unknown },
): Promise<{ version: number }> {
  const doc = await getDocument(db, userId, id);
  if (doc.role === "viewer") throw new AppError(403, "You have view-only access");
  if (!Number.isInteger(patch.version)) throw new AppError(400, "Missing document version");

  const title = patch.title === undefined ? doc.title : cleanTitle(patch.title);
  const content = validateContent(patch.content === undefined ? doc.content : patch.content);
  const version = patch.version as number;
  const result = await db.execute({
    sql: `UPDATE documents SET title = ?, content = ?, version = version + 1, updated_at = ?
          WHERE id = ? AND version = ?`,
    args: [title, content, new Date().toISOString(), id, version],
  });
  if (result.rowsAffected === 0) {
    throw new AppError(409, "Someone else saved a newer version. Reload to get it.");
  }
  return { version: version + 1 };
}

async function requireOwner(db: Client, userId: string, id: string): Promise<void> {
  const doc = await getDocument(db, userId, id);
  if (doc.role !== "owner") throw new AppError(403, "Only the owner can do this");
}

export async function deleteDocument(db: Client, userId: string, id: string): Promise<void> {
  await requireOwner(db, userId, id);
  await db.batch(
    [
      { sql: "DELETE FROM shares WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM documents WHERE id = ?", args: [id] },
    ],
    "write",
  );
}

export async function listShares(db: Client, userId: string, id: string): Promise<Share[]> {
  await requireOwner(db, userId, id);
  const { rows } = await db.execute({
    sql: `SELECT u.id, u.name, u.email, s.role FROM shares s JOIN users u ON u.id = s.user_id
          WHERE s.document_id = ? ORDER BY u.name`,
    args: [id],
  });
  return rows.map((r: any) => ({ userId: r.id, name: r.name, email: r.email, role: r.role }));
}

export async function shareDocument(db: Client, userId: string, id: string, email: unknown, role: unknown) {
  await requireOwner(db, userId, id);
  if (typeof email !== "string" || !email.trim()) throw new AppError(400, "Enter an email address");
  if (role !== "viewer" && role !== "editor") throw new AppError(400, "Role must be viewer or editor");

  const { rows } = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [email.trim().toLowerCase()],
  });
  const target = rows[0]?.id as string | undefined;
  if (!target) throw new AppError(404, "No user with that email");
  if (target === userId) throw new AppError(400, "You already own this document");

  await db.execute({
    sql: `INSERT INTO shares (document_id, user_id, role) VALUES (?, ?, ?)
          ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
    args: [id, target, role],
  });
}

export async function unshareDocument(db: Client, userId: string, id: string, targetId: unknown) {
  await requireOwner(db, userId, id);
  if (typeof targetId !== "string") throw new AppError(400, "Missing user");
  await db.execute({ sql: "DELETE FROM shares WHERE document_id = ? AND user_id = ?", args: [id, targetId] });
}

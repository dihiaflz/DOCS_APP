import { deleteDocument, getDocument, updateDocument } from "../../../../lib/documents";
import { readJson, withUser } from "../../../../lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = (_req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => ({ document: await getDocument(db, userId, (await params).id) }));

export const PATCH = (req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => updateDocument(db, userId, (await params).id, await readJson(req)));

export const DELETE = (_req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => deleteDocument(db, userId, (await params).id));

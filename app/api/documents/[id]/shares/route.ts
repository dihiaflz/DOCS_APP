import { listShares, shareDocument, unshareDocument } from "../../../../../lib/documents";
import { readJson, withUser } from "../../../../../lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = (_req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => ({ shares: await listShares(db, userId, (await params).id) }));

export const POST = (req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => {
    const { email, role } = await readJson(req);
    await shareDocument(db, userId, (await params).id, email, role);
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  withUser(async (db, userId) => {
    const { userId: target } = await readJson(req);
    await unshareDocument(db, userId, (await params).id, target);
  });

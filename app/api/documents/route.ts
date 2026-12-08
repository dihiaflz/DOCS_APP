import { createDocument, listDocuments } from "../../../lib/documents";
import { withUser } from "../../../lib/http";

export const GET = () => withUser(async (db, userId) => ({ documents: await listDocuments(db, userId) }));
export const POST = () => withUser(async (db, userId) => ({ id: await createDocument(db, userId) }));

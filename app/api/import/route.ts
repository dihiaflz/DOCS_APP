import { createDocument } from "../../../lib/documents";
import { AppError } from "../../../lib/errors";
import { withUser } from "../../../lib/http";
import { importFile, MAX_UPLOAD_BYTES } from "../../../lib/import";

export const POST = (req: Request) =>
  withUser(async (db, userId) => {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new AppError(400, "Choose a file to upload");
    if (file.size > MAX_UPLOAD_BYTES) throw new AppError(413, "File is larger than 2 MB");
    const { title, content } = await importFile(file.name, Buffer.from(await file.arrayBuffer()));
    return { id: await createDocument(db, userId, title, content) };
  });

// Import from core: @tiptap/react is client-only and breaks the server build.
import { getSchema, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { AppError } from "./errors";

export const MAX_CONTENT_BYTES = 1_000_000;
export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

/** One extension list for the editor, the importer and server validation. */
export const extensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] } })];

const schema = getSchema(extensions);

export function validateContent(content: unknown): string {
  const json = JSON.stringify(content);
  if (!json) throw new AppError(400, "Missing document content");
  if (Buffer.byteLength(json) > MAX_CONTENT_BYTES) throw new AppError(413, "Document is too large");
  try {
    const node = schema.nodeFromJSON(content);
    if (node.type.name !== "doc") throw new Error("not a doc");
    node.check();
  } catch {
    throw new AppError(400, "Invalid document content");
  }
  return json;
}

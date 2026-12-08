import { createClient, type Client } from "@libsql/client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initDb } from "../lib/db";
import * as docs from "../lib/documents";
import { importFile } from "../lib/import";

const [alice, bob, carol] = ["u_alice", "u_bob", "u_carol"];
const paragraph = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

let dir: string;
let db: Client;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "docs-"));
  db = await initDb(createClient({ url: `file:${join(dir, "test.db")}` }));
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("sharing and access control", () => {
  it("enforces owner, editor, viewer and no-access rules", async () => {
    const id = await docs.createDocument(db, alice, "Plan");
    await expect(docs.getDocument(db, bob, id)).rejects.toMatchObject({ status: 404 });

    await docs.shareDocument(db, alice, id, "BOB@example.com", "viewer");
    expect((await docs.listDocuments(db, bob))[0]).toMatchObject({ id, role: "viewer" });
    await expect(docs.updateDocument(db, bob, id, { title: "x", version: 1 })).rejects.toMatchObject({ status: 403 });

    await docs.shareDocument(db, alice, id, "bob@example.com", "editor");
    await docs.updateDocument(db, bob, id, { content: paragraph("from Bob"), version: 1 });
    expect((await docs.getDocument(db, alice, id)).content).toEqual(paragraph("from Bob"));

    // Editors cannot re-share or delete; outsiders see nothing.
    await expect(docs.shareDocument(db, bob, id, "carol@example.com", "viewer")).rejects.toMatchObject({ status: 403 });
    await expect(docs.deleteDocument(db, bob, id)).rejects.toMatchObject({ status: 403 });
    expect(await docs.listDocuments(db, carol)).toEqual([]);

    await docs.unshareDocument(db, alice, id, bob);
    await expect(docs.getDocument(db, bob, id)).rejects.toMatchObject({ status: 404 });
  });

  it("rejects a stale save instead of overwriting newer work", async () => {
    const id = await docs.createDocument(db, alice);
    await docs.updateDocument(db, alice, id, { content: paragraph("first"), version: 1 });
    await expect(docs.updateDocument(db, alice, id, { content: paragraph("stale"), version: 1 })).rejects.toMatchObject({
      status: 409,
    });
    expect((await docs.getDocument(db, alice, id)).content).toEqual(paragraph("first"));
  });

  it("validates titles and content", async () => {
    const id = await docs.createDocument(db, alice);
    await expect(docs.updateDocument(db, alice, id, { title: "  ", version: 1 })).rejects.toMatchObject({ status: 400 });
    await expect(
      docs.updateDocument(db, alice, id, { content: { type: "doc", content: [{ type: "nope" }] }, version: 1 }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe("file import", () => {
  it("keeps Markdown structure and drops unsafe HTML", async () => {
    const md = "# Title\n\nSome **bold** text\n\n- one\n- two\n\n<script>alert(1)</script>";
    const { title, content } = await importFile("notes.md", Buffer.from(md));
    expect(title).toBe("notes");
    expect(content.content?.map((n) => n.type)).toEqual(expect.arrayContaining(["heading", "paragraph", "bulletList"]));
    expect(JSON.stringify(content)).toContain('"bold"');
    expect(JSON.stringify(content)).not.toContain("alert");
  });

  it("treats .txt literally and rejects unsupported or broken files", async () => {
    const { content } = await importFile("a.txt", Buffer.from("<b>not bold</b>"));
    expect(JSON.stringify(content)).toContain("<b>not bold</b>");
    await expect(importFile("a.pdf", Buffer.from("x"))).rejects.toMatchObject({ status: 415 });
    await expect(importFile("a.docx", Buffer.from("not a zip"))).rejects.toMatchObject({ status: 400 });
  });
});

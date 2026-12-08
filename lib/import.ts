import { generateJSON } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/core";
import mammoth from "mammoth";
import { marked } from "marked";
import { extensions } from "./content";
import { AppError } from "./errors";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const SUPPORTED = [".txt", ".md", ".docx"];

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const textToHtml = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");

export async function importFile(name: string, data: Buffer): Promise<{ title: string; content: JSONContent }> {
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (!SUPPORTED.includes(ext)) throw new AppError(415, `Unsupported file type. Use ${SUPPORTED.join(", ")}`);
  if (data.length === 0) throw new AppError(400, "The file is empty");
  if (data.length > MAX_UPLOAD_BYTES) throw new AppError(413, "File is larger than 2 MB");

  let html: string;
  if (ext === ".docx") {
    try {
      html = (await mammoth.convertToHtml({ buffer: data })).value;
    } catch {
      throw new AppError(400, "Could not read this .docx file");
    }
  } else {
    if (data.includes(0)) throw new AppError(400, "This does not look like a text file (UTF-8 expected)");
    const text = data.toString("utf8").replace(/^﻿/, "");
    html = ext === ".md" ? await marked.parse(text) : textToHtml(text);
  }

  // Parsing through the editor schema drops anything unsupported (scripts, images, tables).
  const content = generateJSON(html, extensions) as JSONContent;
  const title = name.slice(0, name.lastIndexOf(".")).trim().slice(0, 120) || "Imported document";
  return { title, content };
}

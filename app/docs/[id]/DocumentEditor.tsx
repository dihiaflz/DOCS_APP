"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { extensions } from "../../../lib/content";
import type { Doc } from "../../../lib/documents";
import { api } from "../../client";
import ShareDialog from "./ShareDialog";

type Status = "saved" | "unsaved" | "saving" | "error" | "conflict";

const LABELS: Record<Status, string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Not saved",
  conflict: "Not saved: newer version exists",
};

export default function DocumentEditor({ doc }: { doc: Doc }) {
  const router = useRouter();
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<Status>("saved");
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);

  // Refs, so the save loop always reads the latest values.
  const titleRef = useRef(doc.title);
  const savedTitle = useRef(doc.title);
  const version = useRef(doc.version);
  const revision = useRef(0); // bumps on every local change
  const savedRevision = useRef(0);
  const saving = useRef(false);
  const blocked = useRef(false); // set after a conflict
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editorRef = useRef<Editor | null>(null);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const editor = editorRef.current;
    // One request at a time; the loop picks up edits made while it was in flight.
    if (!editor || saving.current || blocked.current) return;
    saving.current = true;
    try {
      while (savedRevision.current < revision.current) {
        const sending = revision.current;
        const nextTitle = titleRef.current.trim() || savedTitle.current;
        const content = editor.getJSON();
        setStatus("saving");
        const result = await api(`/api/documents/${doc.id}`, "PATCH", {
          title: nextTitle,
          content,
          version: version.current,
        });
        version.current = result.version;
        savedTitle.current = nextTitle;
        savedRevision.current = sending;
      }
      setStatus("saved");
      setError("");
    } catch (e: any) {
      blocked.current = e.status === 409;
      setStatus(e.status === 409 ? "conflict" : "error");
      setError(e.message);
    } finally {
      saving.current = false;
    }
  }, [doc.id]);

  const changed = useCallback(() => {
    revision.current++;
    if (blocked.current) return;
    setStatus("unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  }, [save]);

  const editor = useEditor({
    extensions,
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    onUpdate: changed,
  });
  editorRef.current = editor;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (savedRevision.current < revision.current) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("keydown", keys);
      save(); // flush pending edits on in-app navigation
    };
  }, [save]);

  async function remove() {
    if (!confirm("Delete this document for everyone? This cannot be undone.")) return;
    try {
      await api(`/api/documents/${doc.id}`, "DELETE");
      savedRevision.current = revision.current; // nothing left to save
      router.push("/");
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <main className="page">
      <header className="top">
        <Link href="/">← Documents</Link>
        <span className="actions">
          <span className={`status ${status}`} aria-live="polite">{canEdit ? LABELS[status] : "View only"}</span>
          {doc.role === "owner" && (
            <>
              <button onClick={() => setSharing(true)}>Share</button>
              <button onClick={remove}>Delete</button>
            </>
          )}
        </span>
      </header>

      <input
        className="title"
        aria-label="Document title"
        value={title}
        maxLength={120}
        readOnly={!canEdit}
        onChange={(e) => {
          setTitle(e.target.value);
          titleRef.current = e.target.value;
          changed();
        }}
        onBlur={() => {
          if (!title.trim()) setTitle(savedTitle.current);
          save();
        }}
      />
      {doc.role !== "owner" && (
        <p className="muted">Shared by {doc.ownerName} · you are {doc.role === "editor" ? "an editor" : "a viewer"}</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}{" "}
          {status === "conflict" ? (
            <button onClick={() => { revision.current = savedRevision.current; location.reload(); }}>
              Discard my changes and reload
            </button>
          ) : (
            <button onClick={save}>Retry</button>
          )}
        </p>
      )}

      {canEdit && editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="sheet" />
      {sharing && <ShareDialog documentId={doc.id} onClose={() => setSharing(false)} />}
    </main>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
    }),
  });
  const chain = () => editor.chain().focus();

  const buttons: [string, string, boolean, () => void][] = [
    ["B", "Bold", active.bold, () => chain().toggleBold().run()],
    ["I", "Italic", active.italic, () => chain().toggleItalic().run()],
    ["U", "Underline", active.underline, () => chain().toggleUnderline().run()],
    ["H1", "Heading 1", active.h1, () => chain().toggleHeading({ level: 1 }).run()],
    ["H2", "Heading 2", active.h2, () => chain().toggleHeading({ level: 2 }).run()],
    ["H3", "Heading 3", active.h3, () => chain().toggleHeading({ level: 3 }).run()],
    ["• List", "Bulleted list", active.bullet, () => chain().toggleBulletList().run()],
    ["1. List", "Numbered list", active.ordered, () => chain().toggleOrderedList().run()],
    ["Undo", "Undo", false, () => chain().undo().run()],
    ["Redo", "Redo", false, () => chain().redo().run()],
  ];

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {buttons.map(([label, name, on, action]) => (
        <button
          key={name}
          title={name}
          aria-label={name}
          aria-pressed={on}
          onMouseDown={(e) => e.preventDefault()} // keep the text selection
          onClick={action}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Doc } from "../../../lib/documents";
import { api } from "../../client";
import DocumentEditor from "./DocumentEditor";

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const [doc, setDoc] = useState<Doc>();
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/documents/${id}`)
      .then((r) => setDoc(r.document))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <main className="page">
        <p className="error">{error}</p>
        <Link href="/">← Back to documents</Link>
      </main>
    );
  }
  if (!doc) return <main className="page"><p>Loading…</p></main>;
  return <DocumentEditor key={doc.id} doc={doc} />;
}

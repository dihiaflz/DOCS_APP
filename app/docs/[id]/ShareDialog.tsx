"use client";

import { useCallback, useEffect, useState } from "react";
import type { Share } from "../../../lib/documents";
import { api } from "../../client";

export default function ShareDialog({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const url = `/api/documents/${documentId}/shares`;
  const [shares, setShares] = useState<Share[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [error, setError] = useState("");

  const load = useCallback(() => api(url).then((r) => setShares(r.shares)), [url]);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Share document" onClick={(e) => e.stopPropagation()}>
        <h2>Share document</h2>
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api(url, "POST", { email, role });
              setEmail("");
            });
          }}
        >
          <input type="email" required placeholder="bob@example.com" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button className="primary">Share</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        <h3>People with access</h3>
        {shares.length === 0 && <p className="muted">Only you.</p>}
        <ul>
          {shares.map((s) => (
            <li key={s.userId}>
              {s.name} <span className="muted">({s.role})</span>{" "}
              <button onClick={() => run(() => api(url, "DELETE", { userId: s.userId }))}>Remove</button>
            </li>
          ))}
        </ul>
        <button onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

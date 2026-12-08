# Architecture note

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js (React, TypeScript) | UI and API in one codebase and one deploy |
| Editor | TipTap (ProseMirror) | Mature editing behaviour; structured JSON output |
| Storage | SQLite via libSQL / Turso | Zero-setup locally, persistent on serverless hosting |
| Tests | Vitest | Runs the real data layer against a temporary database |

```
Browser ── /api routes ── lib/documents.ts (rules + SQL) ── SQLite / Turso
```

## Data model

- `users(id, name, email)`
- `documents(id, owner_id, title, content, version, updated_at)`
- `shares(document_id, user_id, role)`

## Key decisions

1. **Permissions live on the server, in one module.** The UI hides controls, but `lib/documents.ts` enforces every rule. Users without access get 404, so document existence is not revealed.
2. **Content is stored as editor JSON, not HTML.** It preserves structure and is validated against the editor schema before saving.
3. **One schema for editor, import and validation.** Imported files are parsed through it, which drops scripts and unsupported elements.
4. **Optimistic concurrency instead of real-time sync.** Each save carries a version number; a stale save gets 409 and the user is told. Real-time editing (e.g. CRDTs with a sync server) did not fit the timebox.
5. **Autosave with a visible status.** Saves are debounced and sent one at a time; leaving with unsaved changes triggers a warning.

## Prioritized

A reliable editing and saving loop, then access rules, then import, then polish.

## Deliberately cut

Real authentication, real-time co-editing, comments, attachments, images and tables.

## Production gaps

Signed sessions with real auth, rate limiting, database migrations, pagination, and browser tests in CI.

# Ajaia Docs

A lightweight collaborative document editor: rich-text editing, file import, and per-user sharing.

**Live URL:** `https://ajaiadocsapp-five.vercel.app/`

## Test accounts

No passwords. Pick a user on the sign-in screen.

| Name | Email (use it to share) |
|---|---|
| Alice Martin | alice@example.com |
| Bob Chen | bob@example.com |
| Carol Diaz | carol@example.com |

> Sign-in is **mocked** and the demo database is shared. Do not store real or private data.

## Try the sharing flow (2 minutes)

1. Sign in as Alice, create a document, format some text.
2. Click **Share**, enter `bob@example.com`, choose **Viewer** or **Editor**.
3. In a private window, sign in as Bob. The document is under **Shared with me**.

## Features

- Create, rename, delete, autosave and reopen documents
- Bold, italic, underline, H1–H3, bulleted and numbered lists, undo/redo
- Import `.txt`, `.md` or `.docx` (max 2 MB) as a new document
- Roles: **owner** (everything), **editor** (read and edit), **viewer** (read only)
- Stale saves are rejected instead of overwriting someone else's work

## Run locally

Requires Node.js 20.9 or newer. No database setup needed.

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # automated tests
npm run build   # production build
```

Data is stored in `local.db` (SQLite). Delete that file to reset.

## Deploy (Vercel + Turso, free tiers)

1. Create a Turso database; copy its URL and an auth token.
2. Import the repository into Vercel.
3. Add environment variables `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. Deploy. Tables and test users are created on the first request.

## Known limitations

| Area | Working | Not included |
|---|---|---|
| Collaboration | Shared access, conflict detection | Real-time co-editing, presence, merging |
| Auth | Seeded users, server-side permission checks | Passwords, sign-up, verified sessions |
| Import | Text, headings, lists, basic formatting | Images and tables are not preserved |
| History | Undo/redo in the open session | Version history |

**Next, with another 2–4 hours:** real authentication; automatic refresh when someone else saves; version history; export to Markdown.

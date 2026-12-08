# AI workflow note

## Tools

- Claude (Anthropic), in an agentic workspace that can write and run code.

## How I worked

I gave the AI the company's evaluation criteria first, then the assignment. Then, I asked it to build it end to end with my criteria such as technologies stack, easy UI, easy use, all required tasks working, deployable on vercel and turso as DB, the AI model then delivered a zip code with all the code, I made the tests and then deployment.


## Where AI materially sped up the work

- Scaffolding the app, data layer, API routes and UI
- Writing tests for permissions, save conflicts and import
- Browser testing of the main flows with two users
- First drafts of these documents

## AI output that was changed

- The first production build **failed** although all unit tests passed: server code imported a helper from TipTap's client-only React package. Fixed by importing from `@tiptap/core`.
- The latest TypeScript major installed by default was pinned back to 5.x.
- A delete button was added after review showed the API supported delete but the UI did not.

## Verification

| Check | Method |
|---|---|
| Permissions, conflicts, validation, import | Automated tests (`npm test`) |
| Build and type safety | `npm run build` |
| Formatting persistence, sharing roles, conflict, import, delete, phone width | Scripted browser run by the AI against a local production build (script not in the repo) |
| UX | Screenshot review by the AI |
| Deployed app | Tested and validated |

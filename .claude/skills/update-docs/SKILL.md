---
name: update-docs
description: Keep docs/features.md, docs/architecture.md and the user manual (docs/user-manual.md, built into docs/user-manual.docx) in step with the code. Use after any change that adds, removes or changes a feature, a screen, a button label, a route, a backend call, an .env variable, a folder or a shared pattern, and before committing it. Also use when asked to update, check or write the documentation.
---

# Update the documentation

The project has three documents. Every change that affects what they describe updates them **in the same commit**.

| File | Reader | Holds |
|---|---|---|
| `docs/features.md` | Developers, product | What the app does, by area: one table row per feature with notes and the files that implement it |
| `docs/architecture.md` | Developers | How it is built: routes, sign-in and tokens, backends, API layer, main flows, UI building blocks, folder layout, testing |
| `docs/user-manual.md` → `docs/user-manual.docx` | People using the app (they get the Word file) | Step-by-step how-tos, using the exact labels shown on screen |

`README.md` covers setup, environment variables, scripts and conventions; update it when those change.

## Steps

1. **Find what changed:** `git diff --stat` (and `git diff` on the files that matter). Note new or renamed screens, buttons, routes, dialogs, backend calls, `.env` variables and moved files.
2. **Decide which documents it touches:**
   - New, changed or removed feature → `features.md` row, and the matching `user-manual.md` section.
   - New route, backend, `.env` variable, module, pattern or folder → `architecture.md` (and `README.md` for `.env` variables).
   - Button or label text changed → search `user-manual.md` for the old label and replace it.
   - File moved or renamed → search all three for the old path.
3. **Check facts in the code, don't guess.** Take labels from the JSX (`grep` for the text), routes from `src/App.jsx`, addresses from `src/config/`. If something can't be confirmed in this repo (for example what the backend emails), leave it out.
4. **Edit only the affected rows and sections.** Keep the existing structure and tone. Don't rewrite whole files.
5. **Verify links and paths:** every file path you mention exists (`ls` it), and in-page links match headings.
6. **Rebuild the Word manual** whenever `docs/user-manual.md` changed: `npm run docs:manual`. Never edit the `.docx` by hand; it is overwritten.
7. Commit the docs (including `docs/user-manual.docx`) with the code change.

## Style

- British English (organisation, customise, licence), plain words, short sentences.
- User manual: second person, numbered steps, **bold** for on-screen labels exactly as written in the UI.
- Features: one row per feature; "Where" lists files relative to `src/` (`components/...`, `pages/...`).
- Architecture: describe how things work now, not history.

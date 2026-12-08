---
name: efficient-changes
description: How to make changes in this project quickly and with few tokens while proving nothing else breaks. Use for any development, refactor, rename, restyle or bug fix, especially ones that touch several files, move files, or must not change behaviour.
---

# Efficient, safe changes

## Read less

- **Search, don't read.** Use `grep` / Grep with a precise pattern to find the lines you need. Read a file only in the range you need (`offset`/`limit`, or `sed -n 'A,Bp'`).
- **Collect in one command.** Combine related look-ups (routes, exports, labels, usages) into one shell command with clear `== headings` instead of many small calls.
- **Use the map first.** `docs/architecture.md` and `docs/features.md` say where things live; check them before exploring.
- **Don't re-read** a file you just edited, and don't print large outputs: pipe to `head`, `cut -c1-160`, `wc -l` or `sort | uniq -c`.

## Change in bulk with scripts

- For renames, moves or repeated edits across files, write one small Python script that resolves every import to its real file, moves with `git mv`, and rewrites imports. Run it with `DRY=1` first and read only the summary.
- On Windows, case-only renames need two steps (`Foo` → `Foo__tmp` → `foo`), on disk as well as in git.
- Preserve line endings (`open(..., newline='')`) so diffs show only real changes.
- Prefer `Edit` for a few exact replacements; prefer a script for many.

## Prove nothing broke

- **Behaviour-neutral changes** (moves, renames, cleanup): build before and after with `npx vite build --minify false --outDir <scratch>/X`, then compare the output statement by statement with hashes and `//#region` comments removed. 0 differences means no change.
- **Removing files:** confirm they're unused by checking the build's module list, not by guessing.
- **Every change:** `npm run build` and `npm run smoke`. Add a smoke test in `tests/smoke/` for new flows.
- **Before/after behaviour:** run `tests/smoke/routes.mjs` with `SMOKE_JSON=1` against the old commit (git worktree on another port) and the new one, and compare.

## Keep long jobs out of the way

- Run builds and smoke tests in the background and carry on with other work; wait for the notification instead of polling.
- Stop only servers you started; if a port or folder is locked, find the process first and ask before stopping someone else's.

## Finish properly

- Update the docs with the `update-docs` skill.
- Commit as msyoki only (no `Co-Authored-By` lines), with a message that says what changed and how it was verified.

# Working on this project

Alignsys DSS frontend: React 18, Vite, MUI v5. See README.md for setup, and docs/ for features, architecture and the user manual.

## Where things go
- Backend addresses: `src/config/env.js`. Public links: `src/config/links.js`. Each one comes from `.env`; add new ones to `.env.example` too. Never type a URL into a component.
- Always write `import.meta.env.VITE_X` in full. Vite only replaces that exact form; `const env = import.meta.env` builds as `{}`.
- PDF viewers import `src/config/pdfWorker.js`. Never set `pdfjs.GlobalWorkerOptions.workerSrc` anywhere else.
- Dialogs use `src/components/common/dialogKit.jsx` (`DialogHeader`, `DialogFooter`, `PrimaryButton`, `SecondaryButton`, `ConfirmDialog`, `SlideUpTransition`). Don't hand-style a new dialog or copy a Transition.
- Viewer parts are shared in `src/components/viewer/` (`SmoothPage`, `ViewerToolbar`, `useFitWidthZoom`, `usePanelWidth`); reuse them before writing another copy.
- API calls go in `src/api/`, one module per area. One file per route in `src/pages/`.
- Components go in the lowercase folder for their area (`auth`, `common`, `dialogs`, `viewer`, `dashboard`, `admin`, `assistant`, `loaders`, `layout`). Nothing loose in `src/components/`, and no new capitalised folders.
- Import paths must match file names exactly, including capitals: Windows forgives a mismatch, Linux builds fail.

## Rules
- Icons: react-icons, Lucide (`react-icons/lu`) first. Never Font Awesome (`fa`, `fa6`) in new code.
- File names: components PascalCase `.jsx`, hooks `useSomething.js`, other code camelCase `.js`. No version suffixes (`2`, `Merged`, `New`): change or replace the existing file.
- Don't leave unused files, copies or debug scripts in `src/`.
- User-facing text in British English (organisation, customise, licence).
- When restyling, keep the existing logic and props.
- Screens must work on phones (360px and up) without changing desktop: follow the `responsive` skill.

## Documentation
- `docs/features.md`, `docs/architecture.md` and `docs/user-manual.md` must match the code. Any change to a feature, screen, label, route, backend call, `.env` variable or folder updates them in the same commit: follow the `update-docs` skill. The user manual is edited in `docs/user-manual.md` and rebuilt into `docs/user-manual.docx` with `npm run docs:manual`.
- Work the way the `efficient-changes` skill describes: search instead of reading whole files, script bulk edits, prove behaviour-neutral changes with a before/after build comparison.

## Before a commit
- `npm run build` must pass, and `npm run smoke` must pass. Add a smoke test in `tests/smoke/` for new flows.
- Never commit `.env`.
- Commits are authored by msyoki only: no `Co-Authored-By` lines.

---
name: responsive
description: How to build and check screens that work on phones without changing desktop. Use for any new or restyled screen, dialog, toolbar, table or panel, for "mobile", "phone", "small screen", "responsive" or "squeezed/overflowing" requests, and before committing UI changes.
---

# Responsive screens (phones without touching desktop)

## The rules

- **Desktop must not change.** Phone-only styling goes behind `@media (max-width: 767.98px)` in CSS, or `useMediaQuery('(max-width: 767.98px)')` / `windowWidth < 768` in JSX. Never edit a desktop value to fix a phone.
- **Don't hide things on phones.** Show every action and picture; make them fit instead: narrower buttons that wrap (`flex-wrap`, smaller `px`), shorter rows, smaller type, images scaled with `zoom` (see `.fu-drop.is-compact .fu-art`). Put things in a menu only if the user asks for it.
- **Nothing scrolls sideways.** The page must never be wider than the screen. Wide content (tables, tab rows) scrolls inside its own box.
- **Keep the main action in view.** In a panel with a fixed height, let lists shrink and scroll (`flex: 0 1 auto; min-height: 0` on the card, `overflow-y: auto` on the list, `flex: none` on the buttons). See `.fu.is-files` in `styles/FileUpload.css`.
- **Touch has no hover.** Anything shown only on hover needs another way on touch; hide hover-only clutter with `@media (hover: none)`. Tap targets at least 38px high.
- Use `dvh` for heights that depend on the screen (`calc(100dvh - 64px)`), so the browser bar on phones doesn't cut things off.

## Patterns already in the app (reuse them)

| Need | Where |
|---|---|
| Tabs that don't fit: one swipeable row, selected tab scrolled into view | `hooks/useSelectedTabInView.js`, `styles/AdminDashboard.css` |
| Data tables: fill the screen, search row on one line, **Rows per page** kept (MUI X hides it below 600px) | `styles/DataTable.css` (`.app-table`, phone query) |
| Column ⋮ menus hidden on touch | `styles/DataTable.css` (`hover: none`) |
| Signing toolbar: narrower pills that wrap | `viewer/PDFViewerSigningLoader.jsx` (`pillBtn`, `isPhone`) |
| Page tools: zoom slider, page label and divider dropped on phones | `styles/SigningLayout.css` (`.sa-zoom-slider`, `.sa-page-label`, `.sa-divider`) |
| Dialogs full screen on small phones | `useMediaQuery(theme.breakpoints.down('sm'))` → `fullScreen` |
| Upload panel compact on phones | `components/dashboard/FileUpload.jsx` (`isSmallScreen`, `.is-compact`) |

## Gotchas

- Bootstrap sets `box-sizing: border-box` everywhere (borders eat width) and `.row` has negative side margins: a `.row` without a padded parent pushes the page wider than the screen.
- The dashboard's left and right columns stack on phones; the page then scrolls inside the layout's box, not `document`. A full-page screenshot won't show the bottom: scroll that box (`#col2`'s scrolling ancestor) before looking.
- Changing the viewport width across 768px in a test remounts the dashboard (it switches layout), which clears state such as chosen files.

## Check it

1. **Phones:** load the screen in puppeteer at **360×640** and **390×844** with `isMobile: true, hasTouch: true` (mock the API as the smoke tests do), then:
   - `document.documentElement.scrollWidth <= innerWidth` (no sideways scroll);
   - no visible element ends past `innerWidth` unless an ancestor scrolls sideways (walk up and check `overflowX` and `scrollWidth > clientWidth`);
   - take a screenshot and look at it. Measurements miss cramped or ugly layouts.
2. **Desktop unchanged:** screenshot the same screens at 1366×900 before and after (a git worktree of `HEAD` on another port works) and compare pixels, or at least compare the key measurements. Say which you did.
3. Add or extend a smoke test: `tests/smoke/mobile.mjs` (signing page, admin tabs), `tests/smoke/mobile-tables.mjs` (dashboard upload panel and tables). Check what the user would notice: actions visible and on screen, rows in view, no sideways scroll.
4. Update `docs/features.md` ("On a phone" rows), `docs/architecture.md` ("Phones" bullet) and the user manual if what people see changes (see the `update-docs` skill).

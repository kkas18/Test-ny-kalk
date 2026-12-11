# Cifra — Precision Calculator PWA

A modern, installable calculator designed for Samsung phones (Galaxy S24 and similar).
Standard and scientific modes, live result preview, history, memory, haptics, key sounds,
dark / light / auto themes, and full offline support. No frameworks, no dependencies.

## Features

- Standard keypad with Samsung-style percent behavior (200 + 10% = 220)
- Scientific panel: trig (DEG/RAD), inverse functions, powers, roots, ln, log, factorial,
  parentheses, pi, e, reciprocal — automatically shown in landscape
- Live result preview while typing; repeat-equals; auto-closed parentheses
- History sheet: tap a result to insert, tap an expression to edit, swipe left to delete,
  clear all with Undo
- Memory keys (MC, MR, M+, M-) with a persistent memory chip
- Tap the result to copy; swipe left on the display to backspace; hold backspace to erase
- Dark, light and auto themes; synthesized key sounds with a one-tap mute; haptic feedback
- Physical keyboard support (useful with Samsung DeX)
- Installable PWA with a service worker: works fully offline after the first visit
- Professional vector icons plus generated PNG icons (any, maskable, monochrome, Apple)

## Deploy via GitHub Pages (recommended)

1. Create a new repository, for example `cifra`.
2. Upload all files from this project, keeping the folder structure
   (`icons/`, `css/`, `js/`, `tools/`, `.github/workflows/`, `.nojekyll`).
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment → Source**, select **GitHub Actions**.
5. Push to `main` (or run the workflow manually from the Actions tab).
   The workflow generates the PNG icons automatically and deploys the site.
6. Your app is live at `https://YOUR-USERNAME.github.io/cifra/`.

## Install on a Galaxy S24

- **Chrome:** open the site, then menu (three dots) → **Add to Home screen** / **Install app**.
  An install button also appears in the app header when the browser offers it.
- **Samsung Internet:** open the site, then menu → **Add page to** → **Home screen**.

The app opens full screen, appears in the app drawer, and works without a connection.

## Alternative: deploy from a branch (no Actions)

1. Install Node 18+ locally and run:

       node tools/generate-icons.mjs

2. Commit the generated PNG files in `icons/`.
3. Settings → Pages → Source: **Deploy from a branch** → `main` / root.

## Updating the app

Change `VERSION` in `sw.js` (for example `cifra-v1.0.1`) and push.
Installed users receive an "Update ready — Refresh" prompt automatically.

## Project structure

    index.html                  App shell
    css/app.css                 Design system, layout, motion
    js/app.js                   Parser/evaluator engine + UI
    manifest.webmanifest        PWA manifest
    sw.js                       Service worker (offline cache)
    icons/*.svg                 Vector icons (any / maskable / monochrome / favicon)
    tools/generate-icons.mjs    Zero-dependency PNG icon rasterizer
    .github/workflows/deploy.yml  Pages deployment

# Jarvis React UI layer

Jarvis remains a Tauri app with its existing canvas desktop, classic JavaScript modules, panel, and viewport overlays. This workspace adds a small React island for UI controls without moving or redesigning those existing surfaces.

## Stack

- React 19 + React DOM
- Vite + TypeScript
- Tailwind CSS v4 via `@tailwindcss/vite`
- shadcn/ui-compatible component setup (`components.json`, `cn`, Button, Card, and Radix RadioGroup primitives)
- Lucide React icons

Tailwind preflight is intentionally not loaded. Jarvis's existing `onboarding.css` and `panel.css` own the global reset, typography, dimensions, colors, and native pixel styling. Tailwind utilities remain available within React components.

## Install and run on Windows

For the easiest Windows setup, double-click `Run-JarvisX.bat` in the project root. It checks for Node.js 22.12+, Git Bash, Rust stable, Visual Studio C++ Build Tools, WebView2, and the Tauri CLI. When a prerequisite is missing, it offers to install it with `winget`. It then runs the native app in Tauri development mode; it does not create a release installer. The first run needs an internet connection and may compile Rust helpers and download frontend packages.

The launcher calls `showcase/tauri/build.sh run`. That script installs React/Tailwind workspace dependencies, adds missing shadcn primitives without overwriting existing component source files, installs the AI sidecar dependencies from its lockfile, builds the React UI and sidecar, fetches the app-local Node runtime, prepares native helpers, and launches `cargo tauri dev`.

For macOS/Linux or manual use, install the platform's Tauri prerequisites and run:

```bash
./showcase/tauri/build.sh run
```

To build without launching, run `./showcase/tauri/build.sh dev`. To create a release package, run `./showcase/tauri/build.sh`.

For UI-only development, from the repository root run:

```bash
npm install --prefix showcase/react-ui
npm run dev --prefix showcase/react-ui
```

The Vite library build writes `react-ui/dist/jarvis-react-ui.js` and `react-ui/dist/jarvis-react-ui.css`. `tauri/build.sh` copies these to the Tauri frontend output at `dist/react-ui/dist/`.

The native panel imports the built bundle from `panel/index.html`. The current React island is the Appearance → Color radio group. It calls the same `tint:<id>` action as the former native picker, while leaving the original picker in place as a fallback if the React bundle is unavailable.

## Add shadcn/ui components

The Tauri build script automatically ensures the `dialog`, `dropdown-menu`, and `accordion` components exist. To add more components manually, run this from `showcase/react-ui`:

```bash
npx shadcn@latest add <component-name>
```

Generated components use the `@/components/ui` and `@/lib/utils` aliases configured in `components.json`. Keep new component styles aligned with Jarvis's existing CSS variables (`--accent`, `--panel`, `--ink`, `--line`, and `--line-hi`).

## Preview the Chat panel in a browser

From the repository root, install dependencies if this is the first run:

```bash
npm install --prefix showcase/react-ui
```

Then start the dedicated Chat UI preview:

```bash
npm run dev:chat --prefix showcase/react-ui
```

Open the URL printed by Vite (normally `http://localhost:5173/chat-preview.html`). This page mounts the same `ChatPanel` React component and the existing Jarvis onboarding/panel styles, with sample Markdown, an image, a playable sample video, conversation history, and simulated replies. It is a visual/interaction preview only: replies are not connected to your AI provider and the demo does not write to your real Jarvis session store. Use `./showcase/tauri/build.sh` to build the native desktop app with the real agent and persistent conversations.

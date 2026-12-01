#!/bin/bash
# Installs/builds the React + shadcn UI, syncs shared web files into dist/, then bundles with Tauri.
# ./build.sh        release bundle (Jarvis.app on macOS, the installer on Windows, .AppImage/.deb/.rpm on Linux)
# ./build.sh dev    debug binary only, faster
set -euo pipefail
cd "$(dirname "$0")"

# Install and build the React/Tailwind UI island used by Appearance → Color. Keep this
# workspace isolated so the classic desktop canvas and media overlays remain untouched.
REACT_UI_DIR="$(cd ../react-ui && pwd)"
if ! command -v npm >/dev/null 2>&1 || ! command -v npx >/dev/null 2>&1; then
  echo "Node.js and npm are required to install and build the React UI." >&2
  exit 1
fi

# Install React, Tailwind, Vite, TypeScript, Markdown/GFM rendering, and the UI workspace dependencies.
echo "[JarvisX] Installing React UI dependencies..."
npm install --prefix "$REACT_UI_DIR" --no-audit --no-fund

# Generate the requested shadcn components only when they are absent. This keeps
# customized component files intact on later builds and makes this step idempotent.
SHADCN_COMPONENTS=(dialog dropdown-menu accordion input input-group textarea scroll-area separator collapsible tooltip popover hover-card badge skeleton attachment)
MISSING_SHADCN_COMPONENTS=()
for component in "${SHADCN_COMPONENTS[@]}"; do
  if [ ! -f "$REACT_UI_DIR/src/components/ui/$component.tsx" ]; then
    MISSING_SHADCN_COMPONENTS+=("$component")
  fi
done

if [ "${#MISSING_SHADCN_COMPONENTS[@]}" -gt 0 ]; then
  echo "[JarvisX] Installing missing shadcn components: ${MISSING_SHADCN_COMPONENTS[*]}"
  (
    cd "$REACT_UI_DIR"
    npx --yes shadcn@latest add --yes "${MISSING_SHADCN_COMPONENTS[@]}"
  )
  # The CLI may add component-specific packages to package.json. Sync the lockfile
  # and node_modules before the TypeScript/Vite build.
  npm install --prefix "$REACT_UI_DIR" --no-audit --no-fund
else
  echo "[JarvisX] shadcn components are already present."
fi

echo "[JarvisX] Building React/Tailwind UI..."
npm run build --prefix "$REACT_UI_DIR"

# Only replace Tauri's dist directory after the React UI build has succeeded.
rm -rf dist && mkdir -p dist
cp ../desktop.html dist/
cp -R ../jarvis ../onboarding ../panel dist/
mkdir -p dist/react-ui
cp -R "$REACT_UI_DIR/dist" dist/react-ui/
../tauri/sidecar/bundle.sh
# Ship a Node.js runtime with the app, for the target being built (--target <triple>, else this machine).
TARGET=""; prev=""; for a in "$@"; do [ "$prev" = "--target" ] && TARGET="$a"; prev="$a"; done
../tauri/sidecar/fetch-node.sh ${TARGET:+"$TARGET"}
# Windows helpers: voice (Parakeet speech on the PC) and hands (windows, capture, UI Automation, OCR); macOS
# builds its Swift twins in build.rs. Linux has the voice helper only (the same Rust one as Windows).
# Always optimised: a debug voice build is far too slow at reading speech.
TRIPLE="${TARGET:-$(rustc -vV | sed -n 's/^host: //p')}"
case "$TRIPLE" in
  *-windows-*)
    mkdir -p src-tauri/binaries
    # ONNX Runtime in the voice helper needs the Visual C++ runtime, which a fresh Windows can lack (#121): it's
    # installed beside the helpers (app-local, as Microsoft allows), copied from this build machine.
    mkdir -p src-tauri/vcruntime
    sys32="$(cygpath -u "${SYSTEMROOT:-C:\\Windows}")/System32"
    for dll in msvcp140.dll msvcp140_1.dll vcruntime140.dll vcruntime140_1.dll; do cp "$sys32/$dll" src-tauri/vcruntime/; done
    for h in voice hands; do
      cargo build --release --locked --manifest-path "src-tauri/$h-win/Cargo.toml" --target "$TRIPLE"
      cp "src-tauri/$h-win/target/$TRIPLE/release/jarvis-$h.exe" "src-tauri/binaries/jarvis-$h-$TRIPLE.exe"
    done ;;
  *-linux-*)
    mkdir -p src-tauri/binaries
    cargo build --release --locked --manifest-path src-tauri/voice-win/Cargo.toml --target "$TRIPLE"
    cp "src-tauri/voice-win/target/$TRIPLE/release/jarvis-voice" "src-tauri/binaries/jarvis-voice-$TRIPLE" ;;
esac
cd src-tauri
# macOS signing: APPLE_SIGNING_IDENTITY if set, else the first Developer ID Application certificate in
# the keychain, else the "Jarvis Self-Signed" certificate (by its SHA-1, so a duplicate import isn't ambiguous), else
# ad-hoc. A stable identity keeps macOS permissions across rebuilds: the designated requirement names the certificate,
# not the build's cdhash. The self-signed one isn't trusted, so `find-identity -v` hides it; it's looked up without -v.
# Tauri signs the app and every externalBin helper with this identity, the hardened runtime and Jarvis.entitlements.
if [ "$(uname)" = "Darwin" ] && [ -z "${APPLE_SIGNING_IDENTITY:-}" ]; then
  APPLE_SIGNING_IDENTITY="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)"
  [ -n "$APPLE_SIGNING_IDENTITY" ] || APPLE_SIGNING_IDENTITY="$(security find-identity -p codesigning 2>/dev/null | sed -n 's/^ *[0-9]*) \([0-9A-F]\{40\}\) "Jarvis Self-Signed".*/\1/p' | head -1 || true)"
  export APPLE_SIGNING_IDENTITY="${APPLE_SIGNING_IDENTITY:--}"
fi
# ./build.sh release --target <triple> builds for one target (used by the release workflow).
MODE="${1:-}"; [ $# -gt 0 ] && shift
if [ "$MODE" = "dev" ]; then cargo build; else cargo tauri build ${TAURI_BUNDLES:+--bundles $TAURI_BUNDLES} "$@"; fi

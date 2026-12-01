import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ command }) => ({
  root: here,
  plugins: [react(), tailwindcss()],
  // Vite library mode does not replace process.env.NODE_ENV, and React's CommonJS build reads it
  // unguarded. The bundle runs inside the native webview where `process` does not exist, so
  // React throws "process is not defined" at load. Inline the value at build time.
  define: {
    "process.env.NODE_ENV": JSON.stringify(command === "build" ? "production" : "development"),
  },
  server: { fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] } },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: fileURLToPath(new URL("./src/bridge.tsx", import.meta.url)),
      formats: ["es"],
      fileName: () => "jarvis-react-ui.js",
      cssFileName: "jarvis-react-ui",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
}));

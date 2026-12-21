import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Builds single ES modules straight into the integration's frontend folder, so the committed
// bundle is what the Marketplace (formerly HACS) ships. `vite build` makes the panel bundle (the
// panel and the dashboard card's React code); `vite build --mode loader` then adds the card's
// small loader, which HA loads on every page and which imports the panel bundle only when needed.
export default defineConfig(({ mode }) => {
  const loader = mode === "loader";
  return {
    plugins: loader ? [] : [react()],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      outDir: "../custom_components/hive_local/frontend",
      emptyOutDir: !loader,
      lib: {
        entry: loader ? "src/card-loader.ts" : "src/main.tsx",
        formats: ["es"],
        fileName: () => (loader ? "hive-local-card.js" : "hive-local-panel.js"),
      },
      // One file: no code splitting.
      rolldownOptions: { output: { codeSplitting: false } },
    },
  };
});

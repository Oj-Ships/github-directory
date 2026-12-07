import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const nextNavigationShim = fileURLToPath(
  new URL("./node_modules/vinext/dist/shims/navigation.js", import.meta.url),
);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": rootDir,
      "next/navigation": nextNavigationShim,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts", "app/**/__tests__/**/*.test.ts"],
  },
});

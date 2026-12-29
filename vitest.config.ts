import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: ["testes/**/*.test.ts"], testTimeout: 30000, hookTimeout: 60000 },
});

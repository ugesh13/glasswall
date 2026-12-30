import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { "@": at("./src"), "server-only": at("./tests/stubs/empty.ts"), "cloudflare:workers": at("./tests/stubs/workers.ts") } },
  test: { include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 60_000 },
});

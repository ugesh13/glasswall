import { cloudflare } from "@cloudflare/vite-plugin";
import vinext from "vinext";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Local dev talks to the dev database directly; production uses the Hyperdrive binding.
  const local = loadEnv(mode, process.cwd(), "");
  if (local.DATABASE_URL) {
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??= `${local.DATABASE_URL}?sslmode=require`;
  }
  return {
    server: { watch: { ignored: ["**/.scratch/**", "**/data/**", "**/docs/**"] } },
    plugins: [vinext(), cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })],
  };
});

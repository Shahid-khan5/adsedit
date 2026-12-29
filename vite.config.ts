import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { eveVite } from "eve/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";

function devConfig(env: Record<string, string>): Plugin {
  return {
    name: "adsedit-dev-config",
    configureServer(server) {
      server.middlewares.use("/config.json", (_req, res) => {
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify({
            supabaseUrl: env.SUPABASE_URL || null,
            supabaseKey: env.SUPABASE_PUBLISHABLE_KEY || null,
            reviewer: env.REVIEWER_EMAIL && env.REVIEWER_PASSWORD ? { email: env.REVIEWER_EMAIL, password: env.REVIEWER_PASSWORD } : null,
          }),
        );
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    resolve: { tsconfigPaths: true },
    plugins: [solid(), tailwindcss(), eveVite(), devConfig(env)],
    optimizeDeps: { exclude: ["@ui-sdk/core"] },
    build: { target: "esnext" },
  };
});

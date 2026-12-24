import { bindings, defineConfig } from "cf/config";

const LOCAL_DATABASE = "postgres://postgres:postgres@localhost:5432/postgres";

export default defineConfig({
  worker: {
    name: "virtual-office-recorder",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-10-24",
    compatibilityFlags: ["nodejs_compat"],
    assets: { runWorkerFirst: ["/api/*"] },
    env: {
      DATABASE: bindings.hyperdrive({
        id: "09613040911943369f00c74637e7d3a5",
        dev: { connectionString: process.env["LOCAL_DATABASE_URL"] ?? LOCAL_DATABASE },
      }),
      DISCORD_CLIENT_ID: bindings.secret(),
      DISCORD_CLIENT_SECRET: bindings.secret(),
      SESSION_SECRET: bindings.secret(),
    },
    observability: { enabled: true },
  },
});

import { cloudflare } from "@cloudflare/vite-plugin";
import { ngp } from "@push-based/vite-plugin-ngp";
import { defineConfig, lazyPlugins, type Plugin } from "vite-plus";

import { renderFirstScreen } from "./scripts/render-shell.ts";

const renderingFirstScreen = (): Plugin => ({
  name: "console:render-first-screen",
  apply: (_config, { command, mode }) => command === "build" && mode !== "prerender",
  applyToEnvironment: (environment) => environment.name === "client",
  closeBundle: {
    order: "post",
    sequential: true,
    async handler(failure) {
      if (failure !== undefined) return;

      const { root, build } = this.environment.config;

      await renderFirstScreen(root, build.outDir);
    },
  },
});

const withoutWorker = (mode: string): boolean =>
  ["test", "prerender", "fake"].includes(mode) ||
  process.env["ALCHEMY_CLOUDFLARE_VITE_INJECTED"] === "1";

export default defineConfig(({ mode }) => ({
  define: {
    __SENTRY_RELEASE__: JSON.stringify(process.env["GITHUB_SHA"] ?? ""),
  },
  plugins: lazyPlugins(() => [
    ngp(),
    renderingFirstScreen(),
    withoutWorker(mode)
      ? []
      : cloudflare({ viteEnvironment: { name: "worker" }, types: { generate: false } }),
  ]),
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "page",
          environment: "jsdom",
          include: ["src/**/*.spec.ts"],
          setupFiles: ["src/test-setup.ts"],
        },
      },
      {
        extends: true,
        test: { name: "worker", environment: "node", include: ["worker/**/*.spec.ts"] },
      },
      {
        extends: true,
        test: {
          name: "built",
          environment: "node",
          include: ["smoke/**/*.spec.ts"],
          testTimeout: 30_000,
        },
      },
    ],
  },
  run: {
    tasks: {
      build: {
        command: "vp build",
        cache: {
          input: [
            { auto: true },
            "!node_modules/.vite/**",
            "!node_modules/.render-shell/**",
            "!.cloudflare/**",
          ],
          output: [
            { auto: true },
            "!node_modules/.vite/**",
            "!node_modules/.render-shell/**",
            "!.cloudflare/state/**",
          ],
        },
      },
      test: "vp test --project page --project worker",
      smoke: {
        command: "vp test --project built",
        dependsOn: ["build"],
      },
    },
  },
}));

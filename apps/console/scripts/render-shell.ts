import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { build } from "vite-plus";

export const renderFirstScreen = async (root: string, clientOutDir: string): Promise<void> => {
  const page = join(clientOutDir, "index.html");
  const serverOut = join(root, "node_modules/.render-shell");

  await build({
    root,
    mode: "prerender",
    logLevel: "warn",
    build: {
      ssr: "src/main.server.ts",
      outDir: serverOut,
      emptyOutDir: true,
      copyPublicDir: false,
    },
  });

  const { renderFirstScreen: render } = await import(
    pathToFileURL(join(serverOut, "main.server.js")).href
  );

  await writeFile(page, await render(await readFile(page, "utf8")));
};

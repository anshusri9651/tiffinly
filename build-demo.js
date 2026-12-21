import { build } from "vite";
import { writeFile } from "node:fs/promises";
await build({
  mode: "demo",
  build: { outDir: "netlify-drop", emptyOutDir: true },
});
await writeFile("netlify-drop/_redirects", "/* /index.html 200\n");
await writeFile(
  "netlify-drop/_headers",
  "/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n",
);
import { copyFile } from "node:fs/promises";
await copyFile(
  "node_modules/@electric-sql/pglite/LICENSE",
  "netlify-drop/PGlite-LICENSE.txt",
);

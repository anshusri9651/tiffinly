import { createServer } from "vite";
import { PGlite } from "@electric-sql/pglite";
import { handle } from "./server.js";
const db = new PGlite(".local");
await db.waitReady;
import fs from "node:fs";
await db.exec(
  fs.readFileSync(
    "netlify/database/migrations/20261216000000_tiffin.sql",
    "utf8",
  ),
);
const server = await createServer({
  server: {
    host: "127.0.0.1",
    fs: { deny: ["**/.local/**", "**/.env*", "**/.git/**", "**/*.pem"] },
  },
});
server.middlewares.stack.unshift({
  route: "/api",
  handle: async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const response = await handle(
      new Request("http://" + req.headers.host + "/api", {
        method: "POST",
        headers: req.headers,
        body,
      }),
      (f) => db.transaction(f),
      {
        OWNER_PHONE: "9000000000",
        TEST_CODE: "123456",
        TEST_STAFF_CODE: "654321",
        ...process.env,
      },
      "local",
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  },
});
await server.listen();
server.printUrls();

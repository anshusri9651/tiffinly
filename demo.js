// Only the dedicated demo build imports this file. All data belongs to this browser.
import { PGlite } from "@electric-sql/pglite";
import migration from "./netlify/database/migrations/20261216000000_tiffin.sql?raw";
import { execute } from "./server.js";
const environment = {
  TEST_CODE: "123456",
  TEST_STAFF_CODE: "654321",
  OWNER_PHONE: "9000000000",
};
const db = new PGlite("idb://tiffinly-sandbox-v1");
const ready = db.exec(migration);
export async function request(payload) {
  try {
    await ready;
  } catch {
    throw Error(
      "Demo storage is unavailable. Allow browser storage and reload in one tab.",
    );
  }
  let result;
  try {
    result = await execute(
      (fn) => db.transaction(fn),
      payload,
      environment,
      "demo",
      sessionStorage.getItem("demoSession") || "",
    );
  } finally {
    await db.syncToFs();
  }
  if ("cookie" in result) {
    sessionStorage.setItem("demoSession", result.cookie);
    delete result.cookie;
  }
  return result;
}

import { execute } from "../../server.js";
import { transaction } from "../../db.js";
export default async () => {
  await execute(transaction, { op: "schedule" }, process.env, "cron", "", true);
  return new Response(null, { status: 204 });
};
export const config = { schedule: "35 18 * * *" };

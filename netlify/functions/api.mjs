import { handle } from "../../server.js";
import { transaction } from "../../db.js";
export default (req, ctx) => handle(req, transaction, process.env, ctx.ip);

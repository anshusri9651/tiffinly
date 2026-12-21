import {
  advancedSchema,
  personalModules,
  scheduledMeals,
  lastService,
  validDate,
  slotTime,
  spices,
  pointsBalance,
  ingredientsReport,
} from "./advanced.js";
import {
  modules,
  grant,
  schema,
  types,
  available,
  ist,
  add,
  price,
  sum,
  actions,
} from "./shared.js";
const id = () => crypto.randomUUID();
const encode = (value) => new TextEncoder().encode(value);
const hash = async (value) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encode(value))),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
async function validSignature(secret, text, signature) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature))
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(signature.match(/../g), (v) => parseInt(v, 16)),
    encode(text),
  );
}
function deliveryCode() {
  const a = new Uint32Array(1);
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= Math.floor(2 ** 32 / 900000) * 900000);
  return String(100000 + (a[0] % 900000));
}
class Invalid extends Error {}
function check(ok, message = "Access denied") {
  if (!ok) throw new Invalid(message);
}
const validPhone = (s) => /^[6-9]\d{9}$/.test(s);
const auth = (a, b) => "Basic " + Buffer.from(a + ":" + b).toString("base64");
async function razor(env, path, body) {
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: auth(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6000),
  });
  check(r.ok, "Razorpay request failed. Check your account and retry.");
  return r.json();
}

// A failed mutation rolls back first. Preserve a minimal separate record of the rejection.
export async function execute(tx, payload, env, ip, token = "", cron = false) {
  const request = id();
  try {
    return await tx((db) => run(db, payload, env, ip, token, cron, request));
  } catch (error) {
    if (payload.op !== "read") {
      try {
        await tx(async (db) => {
          const session = await hash(token || ip || "unknown");
          const { rows } = await db.query(
            "SELECT b.data FROM sessions s JOIN business b ON b.id=s.person WHERE s.key=$1 AND s.expires>$2",
            [session, Date.now()],
          );
          const person = rows[0]?.data;
          const entry = {
            id: id(),
            request,
            at: new Date().toISOString(),
            user: person?.id || (cron ? "Scheduler" : "Anonymous"),
            role: person?.role || (cron ? "System" : "Guest"),
            module: modules.includes(payload.module)
              ? payload.module
              : operationModule(payload.op),
            action: "Rejected",
            operation: knownOperations.has(payload.op) ? payload.op : "Unknown",
            record: /^[a-f0-9-]{36}$/.test(payload.id) ? payload.id : null,
            reason:
              error instanceof Invalid ? error.message : "Operation failed",
            session: session.slice(0, 16),
          };
          await db.query("INSERT INTO audit(id,data) VALUES($1,$2)", [
            entry.id,
            JSON.stringify(entry),
          ]);
        });
      } catch {
        console.error("Unable to record rejected operation", request);
      }
    }
    throw error;
  }
}
const knownOperations = new Set(
  "read send login logout logoutAll save archive profile saveAddress removeAddress defaultAddress ticket resolve buy quote pay verify collect refund cancel pause resume assign status schedule audit export retireOrder changeMeal preferences favorite rateMeal household corporate corporateReview redeem birthday deliveryIssue retryDelivery cashCheck thankYou".split(
    " ",
  ),
);
function operationModule(op) {
  if (["send", "login", "logout", "logoutAll"].includes(op)) return "Access";
  if (["pay", "verify", "refund", "collect"].includes(op)) return "Finance";
  if (
    [
      "buy",
      "quote",
      "assign",
      "status",
      "deliveryIssue",
      "retryDelivery",
    ].includes(op)
  )
    return "Orders";
  if (["saveAddress", "removeAddress", "defaultAddress"].includes(op))
    return "Addresses";
  if (["schedule", "changeMeal"].includes(op)) return "Subscriptions";
  if (["redeem", "birthday"].includes(op)) return "Rewards";
  if (op === "cashCheck") return "CashChecks";
  if (op === "corporate") return "Corporate";
  return "System";
}
const disallowed =
  /\b(?:non[\s-]*veg(?:etarian)?|meats?|chicken|murgh|murg|mutton|gosht|keema|kheema|fish|seafood|prawns?|shrimp|lobster|crab|eggs?|anda|omelette|omelet|beef|lamb|pork|bacon|salmon|tuna|duck|gelatin|lard)\b|चिकन|मटन|अंड[ाे]|अण्ड[ाे]|मांस|मछली|मुर्ग|झींगा/i;
const vegetarian = (m) =>
  m?.diet === "Veg" &&
  !m.retired &&
  m.photo !== "/2.jpg" &&
  !disallowed.test(
    [m.name, m.contents, m.category, m.ingredients].join(" ").normalize("NFKC"),
  );
const rajma = {
  name: "Rajma Chawal Thali",
  contents: "Rajma masala, steamed rice, 2 rotis & cucumber salad",
  price: 109,
  photo: "/rajma.jpg",
  diet: "Veg",
  meal: "Both",
  day: "Every day",
  category: "Thali",
  ingredients: "Rice:120, Atta:60, Rajma:65",
};
export async function handle(req, tx, env, ip) {
  const headers = { "Cache-Control": "no-store" };
  try {
    check(
      req.method === "POST" &&
        req.headers.get("content-type") === "application/json" &&
        (!req.headers.get("origin") ||
          req.headers.get("origin") === new URL(req.url).origin),
    );
    const raw = await req.text();
    check(raw.length < 650000, "Request too large");
    const token =
      req.headers.get("cookie")?.match(/(?:^|; )tiffin=([a-f0-9-]+)/)?.[1] ||
      "";
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new Invalid("Invalid request");
    }
    check(payload && typeof payload.op === "string", "Invalid request");
    const result = await execute(tx, payload, env, ip, token);
    if ("cookie" in result) {
      headers["Set-Cookie"] =
        "tiffin=" +
        result.cookie +
        "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
        (result.cookie ? 43200 : 0) +
        (ip === "local" ? "" : "; Secure");
      delete result.cookie;
    }
    return Response.json(result, { headers });
  } catch (e) {
    if (!(e instanceof Invalid)) console.error(e.message);
    return Response.json(
      {
        error:
          e instanceof Invalid
            ? e.message
            : "Service unavailable. Check database configuration.",
      },
      { headers, status: e instanceof Invalid ? 400 : 500 },
    );
  }
}
export async function run(db, b, env, ip, token, cron = false, request = id()) {
  const q = async (s, ...v) => (await db.query(s, v)).rows;
  await q("SELECT pg_advisory_xact_lock(47118)");
  await q(
    "CREATE TABLE IF NOT EXISTS business(id text primary key, module text not null, data jsonb not null)",
  );
  await q(
    "CREATE TABLE IF NOT EXISTS sessions(key text primary key, person text, expires bigint)",
  );
  await q(
    "CREATE TABLE IF NOT EXISTS attempts(key text primary key, count int, expires bigint)",
  );
  await q(
    "CREATE TABLE IF NOT EXISTS audit(id text primary key, at timestamptz default now(), data jsonb not null)",
  );
  const now = Date.now(),
    today = ist(now),
    stamp = new Date(now).toISOString(),
    test = !!env.TEST_CODE;
  const all = Object.fromEntries([...modules, "Addresses"].map((m) => [m, []]));
  // Anonymous storefront reads never need customer, delivery or payment records.
  const storefront = b.op === "read" && !token;
  for (let row of await q(
    storefront
      ? "SELECT * FROM business WHERE module IN ('Settings','Menu','Zones','Holidays','KitchenDiary')"
      : "SELECT * FROM business",
  ))
    all[row.module].push(row.data);
  const find = (m, k) => all[m]?.find((x) => x.id === k);
  let user,
    actor = "System",
    automation = false,
    out = {};
  const log = async (module, action, record, before, after, reason) => {
    let key = id();
    const clean = async (v) =>
      v
        ? {
            ...v,
            otp: undefined,
            photo: v.photo?.startsWith("data:") ? await hash(v.photo) : v.photo,
          }
        : null;
    await q(
      "INSERT INTO audit(id,data) VALUES($1,$2)",
      key,
      JSON.stringify({
        id: key,
        at: stamp,
        request,
        user: automation ? "Scheduler" : user?.id || actor,
        role: automation ? "System" : user?.role || actor,
        operation: knownOperations.has(b.op) ? b.op : "Unknown",
        action,
        module,
        record,
        before: await clean(before),
        after: await clean(after),
        reason: String(
          reason || (automation ? action : b.reason) || action,
        ).slice(0, 300),
        session: (await hash(out.cookie || token || ip || actor)).slice(0, 16),
      }),
    );
  };
  async function save(m, data, action, reason) {
    const old = find(m, data.id),
      x = {
        ...old,
        ...data,
        id: data.id || id(),
        created: old?.created || stamp,
        updated: stamp,
      };
    await q(
      "INSERT INTO business VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
      x.id,
      m,
      JSON.stringify(x),
    );
    await log(m, action || (old ? "Edit" : "Create"), x.id, old, x, reason);
    if (old) all[m][all[m].indexOf(old)] = x;
    else all[m].push(x);
    return x;
  }
  if (!all.Settings.length) {
    await save("Settings", {
      cod: "Enabled",
      phone: "",
      cancelHours: 2,
      referralDiscount: 20,
    });
    for (let name of [
      ...(test ? ["Test zone"] : []),
      "Gomti Nagar",
      "Indira Nagar",
      "Aliganj",
      "Hazratganj",
      "Mahanagar",
      "Jankipuram",
      "Vikas Nagar",
      "Chinhat",
      "Alambagh",
      "Ashiyana",
    ])
      await save("Zones", {
        name,
        archived: name !== "Test zone",
        pincodes: name === "Test zone" ? "000000" : "",
        charge: 0,
        minimum: 0,
        lunch: "12:30",
        dinner: "19:30",
      });
    for (let [i, name, contents, cost] of [
      [
        0,
        "Everyday Veg Thali",
        "Dal tadka, aloo gobi, 3 rotis, rice & salad",
        89,
      ],
      [
        1,
        "Paneer Special Thali",
        "Paneer butter masala, naan, rice & raita",
        129,
      ],
    ])
      await save("Menu", {
        name,
        contents,
        price: cost,
        photo: "/" + i + ".jpg",
        diet: "Veg",
        meal: "Both",
        day: "Every day",
        category: "Thali",
        ingredients: "Rice:100, Atta:90",
      });
    await save("Menu", rajma);
    await save("Coupons", {
      code: "FIRST10",
      discount: 10,
      expires: add(today, 365),
    });
  }
  // Upgrade existing installations without rewriting a customer's meal or a paid invoice.
  const retired = all.Menu.filter((m) => !vegetarian(m));
  for (const item of retired) {
    if (!item.retired)
      await save(
        "Menu",
        { id: item.id, archived: true, retired: true },
        "Retire meal",
        "Vegetarian menu policy",
      );
  }
  if (
    retired.some((m) => !m.retired && m.photo === "/2.jpg") &&
    !all.Menu.some((m) => m.photo === rajma.photo || m.name === rajma.name)
  )
    await save(
      "Menu",
      rajma,
      "Add vegetarian option",
      "Replace retired sample dish",
    );
  const allowedMeal = (x) =>
    vegetarian(find("Menu", x.menu)) && !disallowed.test(x.item || "");
  if (!storefront)
    for (const module of ["Subscriptions", "Orders"]) {
      for (const record of all[module]) {
        if (
          !allowedMeal(record) &&
          ![
            "Delivered",
            "Cancelled",
            "Refunded",
            "Expired",
            "Review required",
          ].includes(record.status)
        ) {
          const update = {
            id: record.id,
            status: "Review required",
            previousStatus: record.status,
          };
          if (module === "Orders")
            update.history = [
              ...(record.history || []),
              { state: update.status, at: stamp, by: "System" },
            ];
          await save(
            module,
            update,
            "Hold for review",
            "Meal retired. Contact customer before reconciliation.",
          );
        }
      }
    }
  check(knownOperations.has(b.op), "Unknown operation");
  if (test && !all.Zones.some((z) => z.name === "Test zone"))
    await save(
      "Zones",
      {
        name: "Test zone",
        pincodes: "000000",
        charge: 0,
        minimum: 0,
        lunch: "12:30",
        dinner: "19:30",
      },
      "Enable testing",
    );
  const settings = all.Settings[0],
    online = !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  const people = () => [...all.Customers, ...all.Staff];
  const session = (
    await q(
      "SELECT person FROM sessions WHERE key=$1 AND expires>$2",
      await hash(token),
      now,
    )
  )[0];
  user = people().find((x) => x.id === session?.person && !x.archived);
  if (["send", "login"].includes(b.op)) {
    if (
      test &&
      (!env.TEST_STAFF_CODE ||
        env.TEST_STAFF_CODE === env.TEST_CODE ||
        !validPhone(env.OWNER_PHONE))
    )
      return {
        error:
          "Test sign-in needs OWNER_PHONE and separate TEST_CODE and TEST_STAFF_CODE values. Configure Functions and redeploy.",
      };
    const phone = String(b.phone),
      code = String(b.code || "");
    check(validPhone(phone), "Enter a valid 10-digit mobile number");
    const account = people().find((x) => x.phone === phone);
    user = undefined;
    actor = "Guest";
    const target = account?.id || "New registration";
    async function failed(error) {
      await log("Access", "Verification rejected", target, null, null, error);
      return { error };
    }
    await q("DELETE FROM attempts WHERE expires<$1", now);
    await q("DELETE FROM sessions WHERE expires<$1", now);
    for (const [key, max] of [
      [phone, 12],
      [ip, 60],
    ]) {
      let [a] = await q(
        "INSERT INTO attempts VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=attempts.count+1 RETURNING count",
        await hash(key || "unknown"),
        now + 600000,
      );
      if (a.count > max) {
        if (a.count === max + 1) return failed("Try again in 10 minutes");
        return { error: "Try again in 10 minutes" };
      }
    }
    const existing = people().find((x) => x.phone === phone);
    const owner = phone === env.OWNER_PHONE;
    const needsName = !existing && !owner;
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (b.op === "login" && needsName && (!name || name.length > 80))
      return failed("Enter your name (up to 80 characters).");
    if (test) {
      const privileged =
        phone === env.OWNER_PHONE || all.Staff.some((p) => p.phone === phone);
      if (
        b.op === "login" &&
        code !== (privileged ? env.TEST_STAFF_CODE : env.TEST_CODE)
      )
        return failed("Invalid test code");
    } else {
      check(
        env.TWILIO_SERVICE_SID &&
          env.TWILIO_ACCOUNT_SID &&
          env.TWILIO_AUTH_TOKEN,
        "Configure SMS verification or private test access first",
      );
      let r = await fetch(
        "https://verify.twilio.com/v2/Services/" +
          env.TWILIO_SERVICE_SID +
          (b.op === "send" ? "/Verifications" : "/VerificationCheck"),
        {
          method: "POST",
          signal: AbortSignal.timeout(6000),
          headers: {
            Authorization: auth(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN),
          },
          body: new URLSearchParams({
            To: "+91" + phone,
            ...(b.op === "send" ? { Channel: "sms" } : { Code: code }),
          }),
        },
      );
      if (!r.ok || (b.op === "login" && (await r.json()).status !== "approved"))
        return failed("Verification failed. Request another code.");
    }
    if (b.op === "send") {
      await log(
        "Access",
        test ? "Test sign-in started" : "OTP requested",
        target,
        null,
        null,
        "Mobile verification",
      );
      return { sent: true, needsName };
    }
    user = existing;
    if (user?.archived) return failed("Account inactive");
    if (!user) {
      user = await save(owner ? "Staff" : "Customers", {
        phone,
        name: owner ? "Owner" : name,
        role: owner ? "Owner" : "Customer",
      });
    }
    if (token) await q("DELETE FROM sessions WHERE key=$1", await hash(token));
    out.cookie = id();
    await q(
      "INSERT INTO sessions VALUES($1,$2,$3)",
      await hash(out.cookie),
      user.id,
      now + 43200000,
    );
    await log("Access", "Login", user.id);
  }
  if (b.op === "logoutAll") {
    check(user);
    await log("Access", "Logout all devices", user.id);
    await q("DELETE FROM sessions WHERE person=$1", user.id);
    user = null;
    out.cookie = "";
  }
  if (b.op === "logout") {
    if (user) await log("Access", "Logout", user.id);
    await q("DELETE FROM sessions WHERE key=$1", await hash(token));
    user = null;
    out.cookie = "";
  }
  const role = user?.role,
    customer = role === "Customer",
    can = (m, a = "View") => grant(role, m, a, all.Permissions);
  const active = (m) => all[m].filter((x) => !x.archived);
  const holiday = (d) => active("Holidays").some((x) => x.date === d);
  function endDate(start, n, skips = []) {
    let end = start;
    for (let i = 0; i < n; i++) {
      if (i) end = add(end, 1);
      while (holiday(end) || skips.includes(end)) end = add(end, 1);
    }
    return end;
  }
  async function refreshDates() {
    for (let s of all.Subscriptions.filter((s) =>
      ["Paused", "Active", "Payment Pending"].includes(s.status),
    )) {
      let end = endDate(s.start, s.days, s.skips);
      if (s.end !== end)
        await save("Subscriptions", { id: s.id, end }, "Adjust calendar");
    }
  }
  const due = (x) =>
    Math.round(
      (x.total -
        sum(
          all.Finance.filter(
            (f) => f.bill === x.id && f.category === "Receipt",
          ),
        )) *
        100,
    ) / 100;
  const status = async (x, state, fields = {}) =>
    save(
      "Orders",
      {
        id: x.id,
        status: state,
        ...fields,
        history: [...x.history, { state, at: stamp, by: user?.id || actor }],
      },
      state,
    );
  const order = async (plan, date, t, sub) =>
    save("Orders", {
      customer: plan.customer,
      street: plan.street,
      pin: plan.pin,
      requestId: sub ? undefined : plan.requestId,
      discount: sub ? undefined : plan.discount,
      name: plan.name,
      phone: plan.phone,
      item: plan.item,
      menu: plan.menu,
      address: plan.address,
      zone: plan.zone,
      slot: plan[t],
      date,
      meal: t,
      method: plan.method,
      total: sub ? 0 : plan.total,
      subscription: sub || "",
      coupon: plan.coupon,
      extras: plan.extras,
      custom: plan.custom,
      spice: plan.spice,
      quantity: plan.quantity,
      recipient: plan.recipient,
      ingredients: plan.ingredients,
      mealValue: plan.mealValue,
      deliveryValue: plan.deliveryValue,
      referral: sub ? undefined : plan.referral,
      rewardCoupon: sub ? undefined : plan.rewardCoupon,
      otp: deliveryCode(),
      status: sub
        ? "Confirmed"
        : plan.method === "Online"
          ? "Payment Pending"
          : "Pending",
      history: [
        {
          state: sub
            ? "Confirmed"
            : plan.method === "Online"
              ? "Payment Pending"
              : "Pending",
          at: stamp,
        },
      ],
    });
  async function schedule() {
    automation = true;
    let generated = 0;
    try {
      for (let s of all.Subscriptions.filter(
        (x) => x.status === "Active" && x.start <= today,
      )) {
        if (lastService(s) < today) {
          await save("Subscriptions", { id: s.id, status: "Expired" });
          continue;
        }
        if (!allowedMeal(s) || holiday(today)) continue;
        for (let t of scheduledMeals(s, today))
          if (
            !all.Orders.some(
              (x) =>
                x.subscription === s.id && x.date === today && x.meal === t,
            )
          ) {
            await order(s, today, t, s.id);
            generated++;
          }
      }
      if (cron || b.op === "schedule" || generated)
        await log(
          "Subscriptions",
          "Schedule completed",
          today,
          null,
          { generated },
          "Daily meals in India",
        );
    } finally {
      automation = false;
    }
  }
  if (cron) {
    await schedule();
    return;
  }
  const m = b.module,
    k = b.id,
    x = modules.includes(m) ? find(m, k) : undefined;
  if (b.op === "save") {
    check(
      Object.hasOwn(schema, m) && can(m, k ? "Edit" : "Create") && (!k || x),
    );
    check(
      !["Staff", "Permissions", "Settings"].includes(m) || role === "Owner",
    );
    check(m !== "Support");
    check(x?.role !== "Owner" && (m !== "Settings" || x));
    check(b.data && typeof b.data === "object", "Missing record data");
    const v = {};
    if (m === "Menu") {
      check(
        !x?.retired &&
          (!Object.hasOwn(b.data, "diet") || b.data.diet === "Veg"),
        "Only vegetarian meals are accepted",
      );
      check(
        b.data.confirmedVegetarian === "yes",
        "Confirm the dish and photo are vegetarian and egg-free",
      );
      v.diet = "Veg";
    }
    for (let [field, kind] of Object.entries(schema[m])) {
      let a = b.data[field];
      if (kind === "rights") {
        check(Array.isArray(a) && a.every((z) => actions.includes(z)));
        v[field] = a;
        continue;
      }
      a = String(a ?? "").trim();
      if (kind === "image") {
        check(
          !a ||
            /^\/(?:[01]|rajma)\.jpg$/.test(a) ||
            /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(a),
        );
        v[field] = a;
        continue;
      }
      check(
        (a || (typeof kind === "string" && kind.startsWith("optional"))) &&
          a.length <= 600,
        "Check " + field,
      );
      if (Array.isArray(kind)) check(kind.includes(a));
      if (kind === "number" || kind === "optionalNumber") {
        check(!a || /^\d{1,7}(\.\d{1,2})?$/.test(a), "Use a positive amount");
        a = Number(a);
      }
      if (["date", "optionalDate"].includes(kind) && a)
        check(validDate(a), "Enter a valid calendar date");
      if (["Inventory", "Staff", "Orders"].includes(kind))
        check(find(kind, a) && !find(kind, a).archived);
      v[field] = a;
    }
    if (advancedSchema[m]) {
      if (m === "MealOptions")
        check(
          Number.isInteger(v.maximum) &&
            v.maximum >= 1 &&
            v.maximum <= 20 &&
            !disallowed.test(v.name + " " + v.ingredient),
          "Enter a vegetarian option with a limit from 1 to 20",
        );
      if (m === "RewardRules") {
        check(
          Object.entries(v).every(
            ([field, value]) =>
              field === "name" ||
              field === "couponValue" ||
              Number.isInteger(value),
          ) && v.couponDays <= 365,
          "Use whole points and up to 365 coupon days",
        );
        check(
          !all.RewardRules.some((rule) => !rule.archived && rule.id !== k),
          "Edit or archive the active reward rules first",
        );
      }
      if (m === "CostProfiles")
        check(
          !all.CostProfiles.some(
            (profile) => !profile.archived && profile.id !== k,
          ),
          "Edit or archive the active cost profile first",
        );
      if (m === "MealCosts")
        check(
          !all.MealCosts.some(
            (cost) => cost.order === v.order && cost.id !== k,
          ),
          "Edit the existing cost record for this order",
        );
    }
    if (v.phone) check(validPhone(v.phone), "Invalid phone");
    if (["Customers", "Staff"].includes(m)) {
      check(
        !people().some((p) => p.id !== k && p.phone === v.phone) &&
          v.phone !== env.OWNER_PHONE,
        "Phone already registered or reserved",
      );
      if (m === "Customers") v.role = "Customer";
      if (k && (x.phone !== v.phone || x.role !== v.role))
        await q("DELETE FROM sessions WHERE person=$1", k);
    }
    if (m === "Holidays")
      check(
        v.date > today &&
          (!x || x.date > today) &&
          !all.Subscriptions.some(
            (s) =>
              s.status === "Active" && s.moves?.some((m) => m.to === v.date),
          ) &&
          !all.Orders.some(
            (o) =>
              o.date === v.date &&
              !["Cancelled", "Refunded"].includes(o.status),
          ),
        "Choose a future day with no individual orders",
      );
    if (m === "Menu")
      check(
        vegetarian(v),
        "Use vegetarian ingredients only. Check the meal name, description and recipe.",
      );
    if (m === "Menu")
      check(
        v.price > 0 &&
          (!v.ingredients ||
            v.ingredients
              .split(",")
              .every((p) => /^[^:]+:\s*\d+(\.\d+)?$/.test(p.trim()))),
        "Use a positive price and ingredients like Rice:100, Atta:90",
      );
    if (m === "Zones" && (v.name === "Test zone" || x?.name === "Test zone"))
      check(
        x?.name === v.name && v.pincodes === "000000",
        "The test zone is reserved for fictional deliveries",
      );
    if (m === "Zones")
      check(
        v.pincodes.split(",").every((p) => /^\d{6}$/.test(p.trim())),
        "Use six-digit pincodes",
      );
    if (m === "Zones")
      for (let f of ["lunch", "dinner"])
        check(
          v[f]
            .split(",")
            .every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t.trim())),
          "Enter slots as HH:MM, HH:MM",
        );
    if (m === "Permissions" && v.rights.length)
      check(
        v.rights.includes("View"),
        "Include View when granting other rights",
      );
    if (m === "Permissions")
      check(
        !all.Permissions.some(
          (p) => p.role === v.role && p.module === v.module && p.id !== k,
        ),
        "Edit existing rule",
      );
    if (
      m === "Staff" &&
      k &&
      x.role === "Delivery Personnel" &&
      v.role !== x.role
    )
      check(
        !all.Orders.some(
          (o) => o.driver === k && o.status === "Out for Delivery",
        ),
        "Reassign deliveries in transit first",
      );
    if (m === "Inventory")
      check(
        !disallowed.test(v.name.normalize("NFKC")),
        "Inventory is limited to vegetarian ingredients",
      );
    if (m === "Finance" || m === "Stock")
      check(!k, "Ledger entries are permanent");
    if (m === "Settings")
      check(
        v.cod === "Enabled" || online,
        "Configure Razorpay before disabling cash payments",
      );
    if (m === "Finance") check(v.amount > 0);
    if (m === "Coupons")
      check(
        v.discount > 0 &&
          !all.Coupons.some(
            (a) => a.id !== k && a.code.toUpperCase() === v.code.toUpperCase(),
          ),
        "Check discount and unique coupon code",
      );
    if (m === "Stock") {
      if (v.movement === "Opening")
        check(
          !all.Stock.some((t) => t.ingredient === v.ingredient),
          "Opening stock is only allowed before the first movement",
        );
      let i = find("Inventory", v.ingredient);
      if (["Opening", "Purchase", "Increase"].includes(v.movement))
        check(
          !disallowed.test(i.name),
          "Only vegetarian ingredients may be added",
        );
      v.previous = i.balance || 0;
      v.balance = Number(
        (
          v.previous +
          (["Consumption", "Wastage", "Decrease"].includes(v.movement)
            ? -1
            : 1) *
            v.quantity
        ).toFixed(2),
      );
      check(
        v.quantity > 0 && v.balance >= 0,
        "Invalid quantity or insufficient stock",
      );
      await save(
        "Inventory",
        { id: i.id, balance: v.balance },
        v.movement,
        v.reason,
      );
      if (v.movement === "Purchase" && v.cost) {
        check(can("Finance", "Create"));
        await save("Finance", {
          category: "Grocery",
          method: "Cash",
          amount: v.cost,
          party: v.supplier || i.supplier,
          reason: v.reason,
        });
      }
    }
    await save(m, { ...v, id: k }, undefined, v.reason);
  }
  if (b.op === "archive") {
    check(
      x &&
        [
          "Customers",
          "Staff",
          "Menu",
          "Zones",
          "Inventory",
          "Holidays",
          "Coupons",
          "Permissions",
        ]
          .concat(Object.keys(advancedSchema).filter((m) => m !== "MealCosts"))
          .includes(m) &&
        x.role !== "Owner" &&
        can(m, "Archive") &&
        b.reason,
    );
    check(!["Staff", "Permissions"].includes(m) || role === "Owner");
    if (m === "Staff" && !x.archived)
      check(
        !all.Orders.some(
          (o) => o.driver === k && o.status === "Out for Delivery",
        ),
        "Reassign deliveries in transit first",
      );
    if (m === "Holidays")
      check(x.date > today, "Past or current holidays are locked");
    if (m === "Menu") check(vegetarian(x), "Retired meals cannot be restored");
    if (x.archived && ["RewardRules", "CostProfiles"].includes(m))
      check(
        !active(m).length,
        "Archive the currently active configuration first",
      );
    if (m === "Zones" && x.archived)
      check(x.pincodes, "Edit pincodes before activation");
    await save(
      m,
      { id: k, archived: !x.archived },
      x.archived ? "Restore" : "Archive",
    );
    await q("DELETE FROM sessions WHERE person=$1", k);
  }
  if (m === "Holidays" && ["archive", "save"].includes(b.op))
    await refreshDates();
  if (b.op === "profile") {
    check(
      customer &&
        typeof b.name === "string" &&
        b.name.trim() &&
        b.name.trim().length <= 80,
      "Enter a name up to 80 characters",
    );
    user = await save("Customers", {
      id: user.id,
      name: b.name.trim(),
    });
  }
  if (["saveAddress", "removeAddress", "defaultAddress"].includes(b.op)) {
    check(customer);
    const old = find("Addresses", b.id);
    if (b.id || b.op !== "saveAddress")
      check(old && old.customer === user.id && !old.archived);
    const book = active("Addresses").filter((a) => a.customer === user.id);
    if (b.op === "removeAddress") {
      await save(
        "Addresses",
        { id: b.id, archived: true, preferred: false },
        "Remove address",
      );
    } else if (b.op === "defaultAddress") {
      for (const a of book)
        if (!!a.preferred !== (a.id === b.id))
          await save(
            "Addresses",
            { id: a.id, preferred: a.id === b.id },
            "Default address",
          );
    } else {
      const zone = find("Zones", b.zone);
      check(
        zone &&
          !zone.archived &&
          (test || zone.name !== "Test zone") &&
          zone.pincodes.split(",").some((p) => p.trim() === b.pin),
        "Select a valid delivery zone and pincode",
      );
      check(
        typeof b.address === "string" &&
          b.address.trim().length >= 5 &&
          b.address.length < 300,
        "Enter your street and house number",
      );
      check(
        !book.some(
          (a) =>
            a.id !== b.id &&
            a.address === b.address.trim() &&
            a.zone === zone.id &&
            a.pin === b.pin,
        ),
        "Address already saved",
      );
      await save(
        "Addresses",
        {
          id: b.id,
          customer: user.id,
          address: b.address.trim(),
          zone: zone.id,
          pin: b.pin,
          preferred: old?.preferred ?? !book.length,
        },
        "Save address",
      );
    }
  }
  if (b.op === "ticket") {
    check(customer && schema.Support.type.includes(b.type) && b.details);
    await save("Support", {
      customer: user.id,
      type: b.type,
      details: String(b.details).slice(0, 600),
      status: "Open",
    });
  }
  if (b.op === "resolve") {
    check(m === "Support" && x && can(m, "Approve") && b.reason);
    await save(m, { id: k, response: String(b.reason), status: "Resolved" });
  }
  if (["buy", "quote"].includes(b.op)) {
    check(customer);
    if (b.op === "buy" && b.requestId) {
      check(
        typeof b.requestId === "string" && /^[a-f0-9-]{36}$/.test(b.requestId),
      );
      const previous = [...all.Orders, ...all.Subscriptions].find(
        (o) => o.customer === user.id && o.requestId === b.requestId,
      );
      if (previous) out.bill = previous.id;
    }
  }
  if (["buy", "quote"].includes(b.op) && !out.bill) {
    let menu = find("Menu", b.menu),
      zone = find("Zones", b.zone),
      start = b.start,
      n = Number(b.days),
      meals = b.meal === "Both" ? types.slice(0, 2) : [b.meal];
    check(
      vegetarian(menu) &&
        zone &&
        !zone.archived &&
        (test || zone.name !== "Test zone") &&
        types.includes(b.meal),
      "Select a serviceable zone",
    );
    check(
      Number.isInteger(n) &&
        n >= 1 &&
        n <= 90 &&
        typeof start === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(start) &&
        Number.isFinite(Date.parse(start)) &&
        start >= today &&
        start <= add(today, 365) &&
        add(start, 0) === start &&
        !holiday(start),
      "Choose an available start date",
    );
    check(
      typeof b.address === "string" &&
        b.address.trim().length >= 5 &&
        b.address.length < 300 &&
        zone.pincodes
          .split(",")
          .map((s) => s.trim())
          .includes(b.pin),
      "Check address and pincode",
    );
    for (let t of meals) {
      check(
        zone[t.toLowerCase()]
          .split(",")
          .map((s) => s.trim())
          .includes(b[t]) && Date.parse(start + "T" + b[t] + ":00+05:30") > now,
        "Choose a future delivery slot",
      );
      check(
        available(menu, start, t) &&
          (n === 1 || (!menu.date && menu.day === "Every day")),
        "Choose an everyday meal for this plan",
      );
    }
    check(
      b.method === "COD"
        ? settings.cod === "Enabled"
        : b.method === "Online" && online,
      "Payment method unavailable",
    );
    const quantity = Number(b.quantity || 1);
    check(
      Number.isInteger(quantity) && quantity >= 1 && quantity <= 100,
      "Choose between 1 and 100 tiffins",
    );
    const corporate = b.corporate ? find("Corporate", b.corporate) : null;
    if (b.corporate)
      check(
        corporate?.customer === user.id &&
          corporate.status === "Approved" &&
          corporate.quantity === quantity &&
          corporate.date === start &&
          n === 1 &&
          b.meal === corporate.meal,
        "Check out with the service date and quantity approved for this request",
      );
    const offered = active("MealOptions");
    const extras = [];
    for (const [option, raw] of Object.entries(b.extras || {})) {
      const amount = Number(raw);
      if (amount === 0) continue;
      const item = offered.find((o) => o.id === option);
      check(
        item &&
          Number.isInteger(amount) &&
          amount > 0 &&
          amount <= item.maximum,
        "An add-on is unavailable or its quantity is invalid",
      );
      extras.push({
        id: item.id,
        name: item.name,
        group: item.group,
        quantity: amount,
        price: item.price,
        ingredient: item.ingredient,
        grams: item.grams,
      });
    }
    check(
      extras.filter((e) => e.group === "Vegetable").length <= 1,
      "Select one vegetable option",
    );
    const spice = b.spice || "Kitchen standard";
    check(spices.includes(spice), "Choose a spice preference");
    const household = b.recipient ? find("Households", b.recipient) : null;
    if (b.recipient)
      check(
        household?.customer === user.id && !household.archived,
        "Choose a saved household member",
      );
    const custom = b.mealStyle === "custom";
    if (custom)
      check(
        menu.customizeBase > 0 &&
          extras.some((e) => ["Roti", "Rice"].includes(e.group)) &&
          extras.some((e) => ["Dal", "Vegetable"].includes(e.group)),
        "Build a tiffin with at least one roti or rice option and one dal or vegetable option",
      );
    const foodPerMeal =
      (custom ? menu.customizeBase : price(menu)) +
      sum(extras.map((e) => ({ amount: e.price * e.quantity })));
    let referral, rewardCoupon;
    let discount = 0,
      coupon = String(b.coupon || "")
        .trim()
        .toUpperCase();
    if (coupon) {
      let c = active("Coupons").find(
        (c) =>
          c.code.toUpperCase() === coupon &&
          c.expires >= today &&
          (!c.customer || c.customer === user.id) &&
          !c.used,
      );
      let ref = active("Customers").find(
        (p) => p.id !== user.id && p.id.slice(0, 8).toUpperCase() === coupon,
      );
      check(
        (c || ref) &&
          ![...all.Orders, ...all.Subscriptions].some(
            (o) =>
              o.customer === user.id &&
              !["Cancelled", "Refunded"].includes(o.status) &&
              (ref || o.coupon === coupon),
          ),
        "Invalid or already used code",
      );
      discount = c ? c.discount : settings.referralDiscount;
      referral = c ? undefined : ref.id;
      rewardCoupon = c?.customer ? c.id : undefined;
    }
    let total = Number(
      (
        (foodPerMeal * quantity + zone.charge) * n * meals.length -
        discount
      ).toFixed(2),
    );
    check(
      total > 0 && total >= zone.minimum,
      "Check zone minimum and discount",
    );
    let end = endDate(start, n);
    if (b.op === "quote")
      return {
        total,
        discount,
        end,
        meals: n * meals.length,
        food: foodPerMeal * quantity * n * meals.length,
        extras,
        quantity,
        delivery: zone.charge * n * meals.length,
      };
    if (b.expectedTotal !== undefined)
      check(
        total === b.expectedTotal,
        "Pricing changed. Check the total again before ordering.",
      );
    const info = {
      requestId: b.requestId,
      extras,
      spice,
      quantity,
      recipient: household
        ? { id: household.id, name: household.name }
        : undefined,
      ingredients: custom ? "" : menu.ingredients,
      custom,
      referral,
      rewardCoupon,
      mealValue: total / (n * meals.length),
      deliveryValue: zone.charge,
      street: b.address.trim(),
      pin: b.pin,
      customer: user.id,
      name: user.name,
      phone: user.phone,
      item: menu.name,
      menu: menu.id,
      address: b.address.trim() + ", " + zone.name + " " + b.pin,
      zone: zone.id,
      Lunch: b.Lunch,
      Dinner: b.Dinner,
      method: b.method,
      total,
      coupon,
      discount,
    };
    if (
      !active("Addresses").some(
        (a) =>
          a.customer === user.id &&
          a.zone === zone.id &&
          a.address === b.address.trim() &&
          a.pin === b.pin,
      )
    )
      await save("Addresses", {
        customer: user.id,
        address: b.address.trim(),
        pin: b.pin,
        zone: zone.id,
      });
    let bill =
      n === 1 && meals.length === 1
        ? await order(info, start, meals[0])
        : await save("Subscriptions", {
            ...info,
            start,
            end,
            days: n,
            meals,
            status: b.method === "COD" ? "Active" : "Payment Pending",
          });
    if (corporate)
      await save(
        "Corporate",
        { id: corporate.id, status: "Ordered", order: bill.id },
        "Convert approved request",
      );
    if (rewardCoupon)
      await save(
        "Coupons",
        { id: rewardCoupon, used: bill.id },
        "Apply reward coupon",
      );
    out.bill = bill.id;
    await schedule();
  }
  if (
    [
      "pay",
      "verify",
      "collect",
      "refund",
      "cancel",
      "pause",
      "resume",
    ].includes(b.op)
  ) {
    check(x && ["Orders", "Subscriptions"].includes(m) && !x.subscription);
    check(
      b.op === "refund" || allowedMeal(x),
      "Meal is retired. Contact support for review.",
    );
    let own = customer && x.customer === user.id,
      driver =
        can("Delivery", "Approve") &&
        all.Orders.some(
          (o) => (o.id === k || o.subscription === k) && o.driver === user.id,
        );
    const change = async (state, more = {}) =>
      m === "Orders"
        ? status(x, state, more)
        : save(m, { id: k, status: state, ...more }, state);
    let balance = due(x),
      closed = ["Cancelled", "Refunded"].includes(x.status);
    if (["pay", "verify", "collect"].includes(b.op)) {
      check(!closed && balance > 0, "No outstanding balance");
      if (b.op === "pay") {
        check(own && online && x.method === "Online");
        let gateway =
          x.gateway ||
          (
            await razor(env, "orders", {
              amount: Math.round(balance * 100),
              currency: "INR",
              receipt: k,
            })
          ).id;
        if (!x.gateway) await save(m, { id: k, gateway }, "Checkout");
        out.checkout = {
          key: env.RAZORPAY_KEY_ID,
          order_id: gateway,
          amount: Math.round(balance * 100),
          currency: "INR",
        };
      } else {
        let reference = "";
        if (b.op === "collect") {
          check(x.method === "COD" && (can("Finance", "Create") || driver));
        } else {
          check(own && x.gateway && /^pay_\w+$/.test(b.payment));
          check(
            await validSignature(
              env.RAZORPAY_KEY_SECRET,
              x.gateway + "|" + b.payment,
              b.signature,
            ),
          );
          let p = await razor(env, "payments/" + b.payment);
          check(
            p.order_id === x.gateway &&
              p.status === "captured" &&
              p.amount === Math.round(balance * 100) &&
              p.currency === "INR",
            "Payment not captured",
          );
          reference = b.payment;
        }
        await save("Finance", {
          bill: k,
          collector: user.id,
          customer: x.customer,
          category: "Receipt",
          amount: balance,
          method: reference ? "Razorpay" : "Cash",
          reference,
          party: x.name,
        });
        if (x.status === "Payment Pending")
          await change(m === "Orders" ? "Confirmed" : "Active");
        await schedule();
      }
    } else if (b.op === "refund") {
      check(
        can("Finance", "Approve") &&
          x.status === "Cancelled" &&
          balance === 0 &&
          b.reason,
      );
      await save("Finance", {
        bill: k,
        customer: x.customer,
        category: "Refund",
        amount: x.total,
        method: x.method === "COD" ? "Cash" : "Bank",
        party: x.name,
        reason: String(b.reason),
      });
      await change("Refunded");
    } else {
      check((own || can(m, "Approve")) && !closed && b.reason);
      if (b.op === "cancel") {
        const first =
          m === "Orders"
            ? x.date + "T" + x.slot
            : x.start + "T" + x[x.meals[0]];
        check(
          [
            "Pending",
            "Payment Pending",
            "Confirmed",
            "Active",
            "Paused",
          ].includes(x.status) &&
            Date.parse(first + ":00+05:30") - now >=
              settings.cancelHours * 3600000,
          "Cancellation window closed",
        );
        check(
          !x.gateway || !balance,
          "Contact support to reconcile online checkout",
        );
        for (let o of all.Orders.filter((o) => o.subscription === k)) {
          if (o.status === "Skipped") continue;
          check(o.status === "Confirmed");
          await status(o, "Cancelled");
        }
        await change("Cancelled");
        if (x.rewardCoupon && find("Coupons", x.rewardCoupon)?.used === x.id)
          await save(
            "Coupons",
            { id: x.rewardCoupon, used: null },
            "Release reward coupon",
          );
      } else {
        check(m === "Subscriptions");
        if (b.op === "pause") {
          check(x.status === "Active" && lastService(x) >= today);
          await change("Paused", { paused: today });
          await save("MealChanges", {
            customer: x.customer,
            subscription: k,
            from: today,
            kind: "Subscription paused",
          });
        } else {
          check(x.status === "Paused");
          let skips = [...(x.skips || [])];
          for (let d = add(x.paused, 1); d <= today; d = add(d, 1))
            if (d >= x.start) skips.push(d);
          const end = endDate(x.start, x.days, skips);
          const moves = structuredClone(x.moves || []);
          let replacement = [end, ...moves.map((move) => move.to), today]
            .sort()
            .at(-1);
          for (const move of moves) {
            if (move.to <= x.paused) continue;
            if (move.to <= today || move.to <= end) {
              const from = move.to;
              do {
                replacement = add(replacement, 1);
              } while (holiday(replacement));
              move.to = replacement;
              await save("MealChanges", {
                customer: x.customer,
                subscription: k,
                from,
                to: move.to,
                meal: move.meal,
                kind: "Carry moved meal after pause",
              });
            }
          }
          await change("Active", { end, skips, moves });
          await save("MealChanges", {
            customer: x.customer,
            subscription: k,
            from: today,
            kind: "Subscription resumed",
          });
        }
      }
    }
  }
  if (b.op === "retireOrder") {
    check(
      role === "Owner" &&
        ["Orders", "Subscriptions"].includes(m) &&
        x?.status === "Review required" &&
        typeof b.reason === "string" &&
        b.reason.trim(),
      "Owner review and a resolution note are required",
    );
    if (m === "Orders") await status(x, "Cancelled");
    else await save(m, { id: k, status: "Cancelled" }, "Cancel after review");
  }
  if (b.op === "assign") {
    check(
      m === "Orders" &&
        x &&
        allowedMeal(x) &&
        !["Payment Pending", "Cancelled", "Delivered", "Refunded"].includes(
          x.status,
        ) &&
        can("Delivery", "Edit") &&
        role !== "Delivery Personnel" &&
        active("Staff").some(
          (p) => p.id === b.driver && p.role === "Delivery Personnel",
        ),
    );
    await save(m, { id: k, driver: b.driver }, "Assign");
  }
  if (b.op === "status") {
    check(m === "Orders" && x && allowedMeal(x));
    let next = {
      Pending: "Confirmed",
      Confirmed: "Preparing",
      Preparing: "Ready",
      Ready: "Out for Delivery",
      "Out for Delivery": "Delivered",
    }[x.status];
    check(next && next === b.state);
    if (next === "Delivered" || next === "Out for Delivery") {
      check(
        x.driver &&
          active("Staff").some(
            (a) => a.id === x.driver && a.role === "Delivery Personnel",
          ) &&
          can("Delivery", "Edit") &&
          (role !== "Delivery Personnel" || x.driver === user.id),
        "Assign a driver first",
      );
      if (next === "Delivered") {
        const key = await hash("proof-" + x.id);
        const [attempt] = await q(
          "INSERT INTO attempts VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN attempts.expires<$3 THEN 1 ELSE attempts.count+1 END,expires=CASE WHEN attempts.expires<$3 THEN $2 ELSE attempts.expires END RETURNING count",
          key,
          now + 600000,
          now,
        );
        if (attempt.count > 6)
          return {
            error: "Too many delivery attempts. Retry after 10 minutes.",
          };
        if (x.otp !== b.otp) {
          await log(
            "Delivery",
            "Proof rejected",
            k,
            null,
            null,
            "Incorrect delivery code",
          );
          return { error: "Invalid delivery code" };
        }
        await q("DELETE FROM attempts WHERE key=$1", key);
      }
    } else
      check(
        can("Orders", "Edit") ||
          (next !== "Confirmed" && can("Kitchen", "Edit")),
      );
    await status(x, next);
  }
  const rewardRule = active("RewardRules")[0];
  const credit = async (person, key, points, kind) => {
    if (points > 0 && !all.Rewards.some((r) => r.key === key))
      await save("Rewards", { customer: person, key, points, kind }, kind);
  };
  if (b.op === "preferences") {
    check(
      customer && spices.includes(b.spice),
      "Choose a valid spice preference",
    );
    const existing = all.Preferences.find((p) => p.customer === user.id);
    check(
      !b.birthday ||
        (/^(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])$/.test(b.birthday) &&
          validDate("2000-" + b.birthday)),
      "Use month and day for birthday",
    );
    check(
      !existing?.birthday || existing.birthday === b.birthday,
      "Contact support to change a saved birthday",
    );
    await save("Preferences", {
      id: existing?.id,
      customer: user.id,
      spice: b.spice,
      birthday: b.birthday || "",
      notes: String(b.notes || "")
        .trim()
        .slice(0, 300),
    });
  }
  if (b.op === "favorite") {
    check(
      customer &&
        (vegetarian(find("Menu", b.menu)) ||
          all.Favorites.some(
            (f) => f.customer === user.id && f.menu === b.menu && !f.archived,
          )),
      "Choose an available vegetarian meal",
    );
    const item = all.Favorites.find(
      (f) => f.customer === user.id && f.menu === b.menu,
    );
    await save("Favorites", {
      id: item?.id,
      customer: user.id,
      menu: b.menu,
      item: item?.item ?? find("Menu", b.menu).name,
      archived: item ? !item.archived : false,
    });
  }
  if (b.op === "rateMeal") {
    const order = find("Orders", k);
    const rating = Number(b.rating);
    check(
      customer &&
        order?.customer === user.id &&
        order.status === "Delivered" &&
        Number.isInteger(rating) &&
        rating >= 1 &&
        rating <= 5,
      "You can rate a delivered meal from 1 to 5",
    );
    const previous = all.Ratings.find((r) => r.order === k);
    await save("Ratings", {
      id: previous?.id,
      customer: user.id,
      order: k,
      item: order.item,
      rating,
      details: String(b.details || "")
        .trim()
        .slice(0, 600),
    });
  }
  if (b.op === "household") {
    const member = find("Households", k);
    check(customer && (!k || member?.customer === user.id));
    const name = String(b.name || "").trim();
    check(
      (k && b.remove) || (name.length > 0 && name.length <= 80),
      "Enter a household member name",
    );
    await save("Households", {
      id: k,
      customer: user.id,
      name: b.remove ? member.name : name,
      archived: !!b.remove,
    });
  }
  if (b.op === "corporate") {
    const quantity = Number(b.quantity);
    check(
      customer &&
        Number.isInteger(quantity) &&
        quantity >= 1 &&
        quantity <= 100 &&
        validDate(b.date) &&
        b.date > today &&
        types.slice(0, 2).includes(b.meal),
      "Choose a future service date and a quantity from 1 to 100",
    );
    const company = String(b.company || "").trim(),
      details = String(b.details || "").trim();
    check(
      company && company.length <= 100 && details.length <= 600,
      "Enter a company name and order details up to 600 characters",
    );
    await save("Corporate", {
      customer: user.id,
      company,
      quantity,
      date: b.date,
      meal: b.meal,
      details,
      status: "Requested",
    });
  }
  if (b.op === "corporateReview") {
    check(
      m === "Corporate" &&
        can(m, "Approve") &&
        x?.status === "Requested" &&
        ["Approved", "Declined"].includes(b.state) &&
        b.reason,
      "Enter a decision and note",
    );
    await save(
      m,
      { id: k, status: b.state, note: String(b.reason).slice(0, 600) },
      b.state,
    );
  }
  if (b.op === "birthday" || b.op === "redeem") {
    check(customer && rewardRule, "Rewards are unavailable");
    if (b.op === "birthday") {
      const preference = all.Preferences.find((p) => p.customer === user.id);
      check(
        preference?.birthday === today.slice(5) &&
          rewardRule.birthdayPoints > 0,
        "No birthday reward available today",
      );
      await credit(
        user.id,
        "birthday:" + user.id + ":" + today.slice(0, 4),
        rewardRule.birthdayPoints,
        "Birthday reward",
      );
    } else {
      const cost = rewardRule.couponPoints;
      check(
        cost > 0 &&
          rewardRule.couponValue > 0 &&
          rewardRule.couponDays > 0 &&
          pointsBalance(all.Rewards.filter((r) => r.customer === user.id)) >=
            cost,
        "Not enough points or no reward coupon available",
      );
      const coupon = await save("Coupons", {
        customer: user.id,
        code: "POINTS-" + id().slice(0, 12).toUpperCase(),
        discount: rewardRule.couponValue,
        expires: add(today, rewardRule.couponDays),
      });
      await save(
        "Rewards",
        {
          customer: user.id,
          points: -cost,
          kind: "Coupon redemption",
          coupon: coupon.code,
        },
        "Redeem points",
      );
    }
  }
  if (b.op === "changeMeal") {
    check(
      ["Orders", "Subscriptions"].includes(m) &&
        x &&
        ((customer && x.customer === user.id) || can(m, "Approve")),
      "This meal is unavailable",
    );
    check(allowedMeal(x), "This meal is no longer served");
    const zone = find("Zones", x.zone),
      menu = find("Menu", x.menu);
    check(
      zone && !zone.archived && (test || zone.name !== "Test zone"),
      "Delivery area is unavailable",
    );
    const openSlot = (day, slot) =>
      slotTime(day, slot) > now + settings.cancelHours * 3600000;
    const usable = (day, meal, slot) =>
      validDate(day) &&
      day >= today &&
      day <= add(today, 365) &&
      !holiday(day) &&
      openSlot(day, slot) &&
      available(menu, day, meal) &&
      zone[meal.toLowerCase()].split(",").some((time) => time.trim() === slot);
    if (m === "Orders") {
      check(
        !x.subscription &&
          ["Pending", "Confirmed", "Payment Pending"].includes(x.status) &&
          openSlot(x.date, x.slot),
        "The change cutoff has passed",
      );
      check(
        usable(b.to, x.meal, b.slot) && (b.to !== x.date || b.slot !== x.slot),
        "Choose an available date and time before the cutoff",
      );
      await save(
        m,
        {
          id: k,
          date: b.to,
          slot: b.slot,
          history: [
            ...x.history,
            { state: "Delivery rescheduled", at: stamp, by: user.id },
          ],
        },
        "Reschedule delivery",
      );
      await save("MealChanges", {
        customer: x.customer,
        order: k,
        meal: x.meal,
        from: x.date,
        to: b.to,
        slot: b.slot,
        kind: "Order rescheduled",
      });
    } else {
      const { from, meal } = b,
        slot = x[meal];
      check(
        x.status === "Active" &&
          validDate(from) &&
          !holiday(from) &&
          scheduledMeals(x, from).includes(meal) &&
          openSlot(from, slot),
        "The meal cannot be changed after the cutoff",
      );
      const existingOrder = all.Orders.find(
        (o) => o.subscription === k && o.date === from && o.meal === meal,
      );
      check(
        !existingOrder || existingOrder.status === "Confirmed",
        "This meal is already being prepared",
      );
      const moves = [...(x.moves || [])];
      const prior = moves.find(
        (move) => move.to === from && move.meal === meal,
      );
      let to = b.to;
      if (!to) {
        to = add(lastService(x), 1);
        while (to <= add(today, 365) && holiday(to)) to = add(to, 1);
      }
      check(
        to !== from &&
          usable(to, meal, slot) &&
          !scheduledMeals(x, to).includes(meal) &&
          !all.Orders.some(
            (o) => o.subscription === k && o.date === to && o.meal === meal,
          ),
        "Choose an unused service date before the cutoff",
      );
      if (prior) prior.to = to;
      else moves.push({ from, to, meal });
      if (existingOrder) await status(existingOrder, "Skipped");
      await save(
        m,
        { id: k, moves },
        b.to ? "Move subscription meal" : "Skip and carry forward",
      );
      await save("MealChanges", {
        customer: x.customer,
        subscription: k,
        meal,
        from,
        to,
        kind: b.to ? "Meal moved" : "Meal skipped and carried forward",
      });
      await schedule();
    }
  }
  if (b.op === "thankYou") {
    check(
      m === "Orders" &&
        can(m, "Edit") &&
        x?.status === "Delivered" &&
        typeof b.reason === "string" &&
        b.reason.trim() &&
        b.reason.trim().length <= 300,
      "Enter a thank-you note up to 300 characters for a delivered order",
    );
    await save(m, { id: k, thankYou: b.reason.trim() }, "Send thank-you note");
  }
  if (b.op === "deliveryIssue" || b.op === "retryDelivery") {
    check(
      m === "Orders" &&
        x &&
        can("Delivery", "Edit") &&
        allowedMeal(x) &&
        typeof b.reason === "string" &&
        b.reason.trim(),
    );
    if (b.op === "deliveryIssue") {
      check(
        x.status === "Out for Delivery" &&
          (role !== "Delivery Personnel" || x.driver === user.id),
        "Only an assigned active delivery can be marked failed",
      );
      await status(x, "Delivery failed", {
        failure: b.reason.trim().slice(0, 300),
        failureAt: stamp,
      });
    } else {
      check(
        role !== "Delivery Personnel" &&
          x.status === "Delivery failed" &&
          x.driver,
        "A delivery manager must retry this delivery",
      );
      await status(x, "Ready", { retryNote: b.reason.trim().slice(0, 300) });
    }
  }
  if (b.op === "cashCheck") {
    const receipt = find("Finance", k);
    check(
      can("CashChecks", "Approve") &&
        receipt?.category === "Receipt" &&
        receipt.method === "Cash" &&
        !all.CashChecks.some((c) => c.receipt === k),
      "Cash receipt already reconciled or unavailable",
    );
    const counted = Number(b.counted);
    check(
      b.counted !== "" &&
        Number.isFinite(counted) &&
        counted >= 0 &&
        counted <= 99999999 &&
        typeof b.reason === "string" &&
        b.reason.trim(),
      "Enter counted cash and a reconciliation note",
    );
    await save(
      "CashChecks",
      {
        receipt: k,
        collector: receipt.collector,
        expected: receipt.amount,
        counted,
        variance: sum([{ amount: counted - receipt.amount }]),
        reason: b.reason.trim().slice(0, 300),
      },
      "Reconcile cash",
    );
  }
  if (b.op === "schedule") {
    check(can("Subscriptions", "Approve"));
    await schedule();
  }
  if (user && b.op === "read") await schedule();
  if (
    rewardRule &&
    (b.op === "collect" ||
      b.op === "verify" ||
      (b.op === "status" && b.state === "Delivered"))
  ) {
    const order = find("Orders", k),
      bill = find("Subscriptions", order?.subscription || k) || order;
    if (
      bill &&
      due(bill) === 0 &&
      (bill.meals
        ? all.Orders.some(
            (o) => o.subscription === bill.id && o.status === "Delivered",
          )
        : bill.status === "Delivered")
    ) {
      await credit(
        bill.customer,
        "purchase:" + bill.id,
        rewardRule.purchasePoints,
        "Paid meal reward",
      );
      if (bill.referral)
        await credit(
          bill.referral,
          "referral:" + bill.customer,
          rewardRule.referralPoints,
          "Referral reward",
        );
      if (
        bill.meals &&
        all.Subscriptions.some(
          (s) =>
            s.id !== bill.id &&
            s.customer === bill.customer &&
            s.created < bill.created &&
            all.Orders.some(
              (o) => o.subscription === s.id && o.status === "Delivered",
            ),
        )
      )
        await credit(
          bill.customer,
          "renewal:" + bill.id,
          rewardRule.renewalPoints,
          "Subscription renewal reward",
        );
    }
  }
  const data = {};
  for (let mod of modules) {
    let rows = mod === "Menu" ? all.Menu.filter(vegetarian) : all[mod];
    if (mod === "Coupons" && can(mod) && !can("Rewards"))
      rows = rows.filter((c) => !c.customer);
    if (mod === "Zones" && !test)
      rows = rows.filter((x) => x.name !== "Test zone");
    if (mod === "Holidays" && !can(mod))
      rows = rows.map(({ date, id, archived }) => ({ date, id, archived }));
    if (can(mod)) data[mod] = rows;
    else if (
      [
        "Menu",
        "Zones",
        "Holidays",
        "Settings",
        "MealOptions",
        "KitchenDiary",
      ].includes(mod)
    )
      data[mod] = rows
        .filter(
          (x) =>
            !x.archived &&
            (mod !== "KitchenDiary" ||
              (x.visibility === "Published" && x.date <= today)),
        )
        .map(({ ingredients, ...v }) => v);
    else if (
      customer &&
      [
        "Orders",
        "Subscriptions",
        "Finance",
        "Support",
        ...personalModules,
      ].includes(mod)
    )
      data[mod] = rows.filter((x) => x.customer === user.id);
  }
  if (user && !customer) {
    data.myWork = all.Work.filter((x) => x.employee === user.id);
    if (can("Work") && !can("Staff"))
      data.team = active("Staff").map(({ name, id }) => ({ name, id }));
  }
  if (customer)
    data.Addresses = active("Addresses").filter((a) => a.customer === user.id);
  if (can("Kitchen"))
    data.Kitchen = all.Orders.filter(
      (o) =>
        allowedMeal(o) &&
        ![
          "Skipped",
          "Delivery failed",
          "Cancelled",
          "Refunded",
          "Payment Pending",
          "Pending",
        ].includes(o.status),
    ).map(
      ({
        id,
        date,
        meal,
        item,
        status,
        menu,
        ingredients,
        extras,
        quantity,
        slot,
        spice,
      }) => ({
        id,
        date,
        meal,
        item,
        status,
        diet: find("Menu", menu)?.diet,
        ingredients: ingredients ?? find("Menu", menu)?.ingredients,
        extras,
        quantity,
        slot,
        spice,
      }),
    );
  if (can("Kitchen")) {
    // Send only preparation details for future plans, without customer identifiers.
    data.forecast = all.Subscriptions.filter(
      (s) => allowedMeal(s) && s.status === "Active" && lastService(s) > today,
    ).map((s) => {
      const menu = find("Menu", s.menu);
      return {
        id: s.id,
        item: s.item,
        start: s.start,
        end: s.end,
        meals: s.meals,
        diet: menu?.diet,
        ingredients: s.ingredients ?? menu?.ingredients,
        extras: s.extras,
        quantity: s.quantity,
        skips: s.skips,
        moves: s.moves,
        Lunch: s.Lunch,
        Dinner: s.Dinner,
      };
    });
  }
  if (can("Delivery")) {
    data.Delivery = all.Orders.filter(
      (o) =>
        allowedMeal(o) &&
        (role !== "Delivery Personnel" || o.driver === user.id) &&
        !["Skipped", "Payment Pending", "Cancelled", "Refunded"].includes(
          o.status,
        ),
    ).map(({ otp, requestId, ...o }) => ({
      ...o,
      driverName: find("Staff", o.driver)?.name,
      balance: due(find("Subscriptions", o.subscription) || o),
    }));
    if (role !== "Delivery Personnel")
      data.drivers = active("Staff")
        .filter((p) => p.role === "Delivery Personnel")
        .map(({ id, name, area }) => ({ id, name, area }));
  }
  if (customer) {
    data.Rewards ||= [];
    data.rewardBalance = pointsBalance(data.Rewards);
    data.rewardOffers = rewardRule
      ? {
          birthdayPoints: rewardRule.birthdayPoints,
          couponPoints: rewardRule.couponPoints,
          couponValue: rewardRule.couponValue,
        }
      : null;
    data.myCoupons = active("Coupons").filter(
      (c) => c.customer === user.id && !c.used && c.expires >= today,
    );
    data.Favorites = data.Favorites?.filter((f) => !f.archived) || [];
    data.Households = data.Households?.filter((f) => !f.archived) || [];
  }
  if (can("Kitchen")) {
    const kitchenProfile = active("CostProfiles")[0];
    data.costProfile = kitchenProfile
      ? {
          lunchCapacity: kitchenProfile.lunchCapacity,
          dinnerCapacity: kitchenProfile.dinnerCapacity,
          prepMinutes: kitchenProfile.prepMinutes,
        }
      : null;
    data.stockInputs = active("Inventory").map(
      ({ id, name, unit, balance }) => ({ id, name, unit, balance }),
    );
    data.purchaseInputs = all.Stock.filter(
      (r) => r.movement === "Purchase",
    ).map(({ ingredient, created, movement, cost, quantity }) => ({
      ingredient,
      created,
      movement,
      cost,
      quantity,
    }));
  }
  if (can("Finance")) {
    const profile = active("CostProfiles")[0];
    data.profitability = all.Orders.filter((o) => o.status === "Delivered").map(
      (o) => {
        const plan = find("Subscriptions", o.subscription),
          menu = find("Menu", o.menu);
        const received =
          sum(
            all.Finance.filter(
              (f) => f.bill === (plan || o).id && f.category === "Receipt",
            ),
          ) -
          sum(
            all.Finance.filter(
              (f) => f.bill === (plan || o).id && f.category === "Refund",
            ),
          );
        const costs = ingredientsReport(
          [{ ...o, ingredients: o.ingredients ?? menu?.ingredients }],
          active("Inventory"),
          all.Stock,
        );
        const quantity = o.quantity || 1,
          food =
            costs.length && costs.every((i) => i.cost !== null)
              ? sum(costs, "cost")
              : null;
        const actual = all.MealCosts.find((c) => c.order === o.id);
        const estimate =
          profile && food !== null
            ? sum([
                {
                  amount:
                    food +
                    quantity * (profile.packaging + profile.labour) +
                    profile.delivery,
                },
              ])
            : null;
        const invoiced = plan
          ? (o.mealValue ?? plan.total / (plan.days * plan.meals.length))
          : o.total;
        const revenue = received > 0 ? invoiced : 0;
        const actualTotal = actual
          ? actual.food + actual.packaging + actual.labour + actual.delivery
          : null;
        return {
          id: o.id,
          date: o.date,
          item: o.item,
          plan: plan?.id || "Single meal",
          quantity,
          revenue,
          food,
          estimated: estimate,
          actual: actualTotal,
          packaging:
            actual?.packaging ??
            (profile ? profile.packaging * quantity : null),
          labour:
            actual?.labour ?? (profile ? profile.labour * quantity : null),
          delivery: actual?.delivery ?? profile?.delivery ?? null,
          contribution:
            (actualTotal ?? estimate) === null
              ? null
              : revenue - (actualTotal ?? estimate),
        };
      },
    );
  }
  if (can("CashChecks"))
    data.cashReceipts = all.Finance.filter(
      (r) => r.category === "Receipt" && r.method === "Cash",
    ).map(({ id, amount, collector, created, bill }) => ({
      id,
      amount,
      collector,
      created,
      bill,
    }));
  if (data.Orders)
    data.Orders = data.Orders.map(({ otp, requestId, ...o }) => ({
      ...o,
      otp:
        customer &&
        allowedMeal(o) &&
        !["Skipped", "Cancelled", "Refunded", "Delivered"].includes(o.status)
          ? otp
          : undefined,
      balance: due(o),
    }));
  if (data.Subscriptions)
    data.Subscriptions = data.Subscriptions.map(({ requestId, ...s }) => ({
      ...s,
      lastService: lastService(s),
      balance: due(s),
      remaining:
        s.days * s.meals.length -
        all.Orders.filter(
          (o) => o.subscription === s.id && o.status === "Delivered",
        ).length,
    }));
  if (can("Overview")) {
    const series = {};
    for (let [mod, field] of Object.entries({
      Orders: "orders",
      Customers: "customers",
      Subscriptions: "plans",
      Finance: "money",
    }))
      for (let r of all[mod]) {
        const d = ist(Date.parse(r.created)),
          row = (series[d] ??= {
            orders: 0,
            customers: 0,
            plans: 0,
            revenue: 0,
            expenses: 0,
          });
        if (field !== "money") row[field]++;
        else if (r.category === "Receipt") row.revenue += r.amount;
        else if (r.category === "Refund") row.revenue -= r.amount;
        else if (r.category !== "Transfer") row.expenses += r.amount;
      }
    out.stats = {
      series,
      activeCustomers: active("Customers").length,
      active: all.Subscriptions.filter((s) => s.status === "Active").length,
      expired: all.Subscriptions.filter((s) => s.status === "Expired").length,
      pending: sum(
        [...all.Orders, ...all.Subscriptions]
          .filter(
            (x) =>
              !["Review required", "Cancelled", "Refunded"].includes(x.status),
          )
          .map((x) => ({ amount: due(x) })),
      ),
      kitchen: all.Orders.filter(
        (o) =>
          o.date === today &&
          ["Confirmed", "Preparing", "Ready"].includes(o.status),
      ).length,
      deliveries: all.Orders.filter((o) =>
        ["Ready", "Out for Delivery"].includes(o.status),
      ).length,
    };
  }
  if (b.op === "audit") {
    check(role === "Owner");
    await log("Audit", "View history", "audit");
  }
  if (role === "Owner" && b.op === "audit")
    data.Audit = (await q("SELECT data FROM audit ORDER BY at DESC")).map(
      (x) => x.data,
    );
  if (b.op === "export") {
    check(modules.includes(m) && can(m, "Export") && can(m));
    await log(m, "Export", m);
    if (m === "Audit")
      data.Audit = (await q("SELECT data FROM audit ORDER BY at DESC")).map(
        (x) => x.data,
      );
  }
  return {
    ...out,
    setup:
      role === "Owner"
        ? {
            zones: active("Zones").filter((z) => z.name !== "Test zone").length,
            contact: !!settings.phone,
            online,
            test,
          }
        : undefined,
    data,
    user: user
      ? { id: user.id, name: user.name, role, phone: user.phone }
      : null,
    test,
    online,
    today,
    rights: Object.fromEntries(
      modules.map((m) => [m, actions.filter((a) => can(m, a))]),
    ),
  };
}

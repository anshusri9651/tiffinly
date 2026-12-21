import { PGlite } from "@electric-sql/pglite";
import { run } from "./server.js";
import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { add, ist } from "./shared.js";
test("customer, owner, kitchen, delivery, ledger and schedule", async () => {
  let db = new PGlite(),
    env = {
      TEST_CODE: "123456",
      TEST_STAFF_CODE: "654321",
      OWNER_PHONE: "9000000000",
    };
  try {
    await db.exec(
      fs.readFileSync(
        "netlify/database/migrations/20261216000000_tiffin.sql",
        "utf8",
      ),
    );
    const send = (token, op, fields = {}) =>
      db.transaction((c) => run(c, { op, ...fields }, env, "test", token));
    const login = async (phone) =>
      (
        await send("", "login", {
          phone,
          name: "Test customer",
          code: [env.OWNER_PHONE, "9333333333"].includes(phone)
            ? env.TEST_STAFF_CODE
            : env.TEST_CODE,
        })
      ).cookie;
    let owner = await login(env.OWNER_PHONE),
      user = await login("9111111111"),
      other = await login("9222222222");
    let read = async (token) => (await send(token, "read")).data;
    let d = await read(user);
    assert.equal(d.Audit, undefined);
    assert.equal(d.Zones.length, 1);
    const meal = {
      menu: d.Menu[0].id,
      zone: d.Zones[0].id,
      start: add(ist(), 1),
      days: 1,
      address: "House 14",
      pin: "000000",
      Lunch: "12:30",
      meal: "Lunch",
      method: "COD",
      coupon: "FIRST10",
    };
    let { bill: id } = await send(user, "buy", meal),
      order = { module: "Orders", id };
    assert.equal((await read(other)).Orders.length, 0);
    assert.equal((await read(user)).Orders[0].balance, d.Menu[0].price - 10);
    await assert.rejects(send(user, "buy", meal));
    await assert.rejects(send(user, "collect", order));
    await assert.rejects(send(other, "cancel", { ...order, reason: "No" }));
    const save = (module, data) => send(owner, "save", { module, data });
    await save("Staff", {
      name: "Rider",
      phone: "9333333333",
      role: "Delivery Personnel",
      area: "Test",
      salary: 100,
    });
    let driver = await login("9333333333");
    assert.equal((await read(driver)).Delivery.length, 0);
    for (let state of ["Confirmed", "Preparing", "Ready"])
      await send(owner, "status", { ...order, state });
    await send(owner, "assign", {
      ...order,
      driver: (await send(driver, "read")).user.id,
    });
    assert.equal((await read(driver)).Delivery[0].otp, undefined);
    await send(driver, "status", { ...order, state: "Out for Delivery" });
    assert.match(
      (
        await send(driver, "status", {
          ...order,
          state: "Delivered",
          otp: "bad",
        })
      ).error,
      /Invalid delivery/,
    );
    await send(driver, "collect", order);
    await assert.rejects(send(driver, "collect", order));
    await send(driver, "status", {
      ...order,
      state: "Delivered",
      otp: (await read(user)).Orders[0].otp,
    });
    await save("Finance", {
      amount: 200,
      method: "Cash",
      category: "Transfer",
      party: "Bank",
      reason: "deposit",
    });
    let summary = await send(owner, "read");
    assert.equal(summary.stats.series[ist()].revenue, d.Menu[0].price - 10);
    assert.equal(summary.stats.series[ist()].expenses, 0);
    await save("Inventory", { name: "Rice", unit: "kg", minimum: 2 });
    let ingredient = (await read(owner)).Inventory[0].id;
    await save("Stock", {
      ingredient,
      movement: "Purchase",
      quantity: 5,
      cost: 250,
      reason: "supply",
    });
    await assert.rejects(
      save("Stock", {
        ingredient,
        movement: "Consumption",
        quantity: 6,
        reason: "kitchen",
      }),
    );
    assert.equal((await read(owner)).Inventory[0].balance, 5);
    let real = Date.now;
    Date.now = () => Date.parse(meal.start + "T08:00:00+05:30");
    try {
      user = await login("9111111111");
      owner = await login(env.OWNER_PHONE);
      let sub = await send(user, "buy", {
        ...meal,
        days: 7,
        meal: "Both",
        Dinner: "19:30",
        coupon: "",
      });
      await send(owner, "schedule");
      assert.equal((await read(user)).Orders.length, 3);
      await send(user, "pause", {
        module: "Subscriptions",
        id: sub.bill,
        reason: "travel",
      });
      Date.now = () => Date.parse(meal.start + "T08:00:00+05:30") + 86400000;
      user = await login("9111111111");
      owner = await login(env.OWNER_PHONE);
      await send(owner, "schedule");
      assert.equal((await read(user)).Orders.length, 3);
      await send(user, "resume", {
        module: "Subscriptions",
        id: sub.bill,
        reason: "home",
      });
      assert.equal((await read(user)).Orders.length, 3);
      await save("Holidays", { date: add(ist(), 1), reason: "Closed" });
      assert.equal((await read(user)).Subscriptions[0].end, add(meal.start, 8));
      Date.now = () =>
        Date.parse(meal.start + "T08:00:00+05:30") + 2 * 86400000;
      user = await login("9111111111");
      assert.equal((await read(user)).Orders.length, 3);
      Date.now = () =>
        Date.parse(meal.start + "T08:00:00+05:30") + 3 * 86400000;
      user = await login("9111111111");
      owner = await login(env.OWNER_PHONE);
      assert.equal((await read(user)).Orders.length, 5);
    } finally {
      Date.now = real;
    }
    assert.ok(
      (await send(owner, "audit")).data.Audit.some(
        (x) =>
          x.action === "Delivered" && x.before.status === "Out for Delivery",
      ),
    );
  } finally {
    await db.close();
  }
});
import { createHmac } from "node:crypto";
test("test-code separation, captured Razorpay payment, refund and access control", async (t) => {
  const db = new PGlite();
  try {
    const env = {
      TEST_CODE: "customer",
      TEST_STAFF_CODE: "staff",
      OWNER_PHONE: "9000000000",
      RAZORPAY_KEY_ID: "rzp_test_fake",
      RAZORPAY_KEY_SECRET: "fixture",
    };
    const send = (token, op, data = {}) =>
      db.transaction((c) => run(c, { op, ...data }, env, "mock", token));
    assert.ok(
      (await send("", "login", { phone: env.OWNER_PHONE, code: "customer" }))
        .error,
    );
    let owner = (
      await send("", "login", { phone: env.OWNER_PHONE, code: "staff" })
    ).cookie;
    let { cookie: user, data } = await send("", "login", {
      phone: "9111111111",
      name: "Asha",
      code: "customer",
    });
    const meal = {
      menu: data.Menu[0].id,
      zone: data.Zones[0].id,
      start: add(ist(), 3),
      days: 1,
      address: "House 14",
      pin: "000000",
      Lunch: "12:30",
      meal: "Lunch",
      method: "Online",
      coupon: "FIRST10",
    };
    let { total } = await send(user, "quote", meal);
    let { bill: id } = await send(user, "buy", meal);
    let bill = { id, module: "Orders" };
    assert.equal((await send(owner, "read")).stats.pending, total);
    let captured = false;
    t.mock.method(global, "fetch", async (url) =>
      Response.json(
        url.endsWith("orders")
          ? { id: "order_test" }
          : {
              order_id: "order_test",
              currency: "INR",
              amount: Math.round(total * 100),
              status: captured ? "captured" : "authorized",
            },
      ),
    );
    await send(user, "pay", bill);
    const proof = {
      ...bill,
      payment: "pay_fixture",
      signature: createHmac("sha256", "fixture")
        .update("order_test|pay_fixture")
        .digest("hex"),
    };
    await assert.rejects(send(user, "verify", { ...proof, signature: "bad" }));
    await assert.rejects(send(user, "verify", proof));
    captured = true;
    await send(user, "verify", proof);
    await assert.rejects(send(user, "verify", proof));
    await send(user, "cancel", { ...bill, reason: "Test cancellation" });
    await send(owner, "refund", { ...bill, reason: "Test receipt" });
    assert.equal((await send(owner, "read")).stats.series[ist()].revenue, 0);
    await assert.rejects(send(user, "export", { module: "Audit" }));
    await assert.rejects(
      send(owner, "archive", {
        module: "Finance",
        id: (await send(owner, "read")).data.Finance[0].id,
        reason: "test",
      }),
    );
  } finally {
    await db.close();
  }
});
test("registration needs a nonblank name, returning login only needs a code", async () => {
  const db = new PGlite();
  try {
    const request = (op, extra = {}) =>
      db.transaction((c) =>
        run(
          c,
          { op, phone: "9888888888", ...extra },
          {
            TEST_CODE: "123456",
            TEST_STAFF_CODE: "654321",
            OWNER_PHONE: "9000000000",
          },
          "local",
          "",
        ),
      );
    assert.equal((await request("send")).needsName, true);
    for (const name of [undefined, "", "   ", 42]) {
      assert.match(
        (await request("login", { name, code: "123456" })).error,
        /name/,
      );
    }
    assert.ok((await request("login", { name: "Asha", code: "wrong" })).error);
    assert.equal((await request("send")).needsName, true);
    const account = await request("login", { name: " Asha ", code: "123456" });
    assert.equal(account.user.name, "Asha");
    assert.equal((await request("send")).needsName, false);
    assert.deepEqual(
      (await request("login", { code: "123456" })).user,
      account.user,
    );
  } finally {
    await db.close();
  }
});
test("late test setup, saved address ownership, repeat checkout and session revocation", async () => {
  const db = new PGlite();
  try {
    const env = {};
    const call = (token, op, fields = {}) =>
      db.transaction((tx) => run(tx, { op, ...fields }, env, "local", token));
    assert.equal((await call("", "read")).data.Zones.length, 0);
    env.TEST_CODE = "demo";
    assert.match(
      (await call("", "send", { phone: "9111111111" })).error,
      /TEST_STAFF_CODE/,
    );
    Object.assign(env, { OWNER_PHONE: "9000000000", TEST_STAFF_CODE: "admin" });
    const login = async (phone) =>
      (
        await call("", "login", {
          name: "Test",
          phone,
          code: phone === env.OWNER_PHONE ? "admin" : "demo",
        })
      ).cookie;
    const customer = await login("9333333333"),
      other = await login("9444444444"),
      owner = await login(env.OWNER_PHONE);
    const { data } = await call(customer, "read");
    assert.equal(data.Zones.length, 1);
    const address = {
      zone: data.Zones[0].id,
      pin: "000000",
      address: "House 12, Test Street",
    };
    const saved = (await call(customer, "saveAddress", address)).data
      .Addresses[0];
    assert.ok(saved.preferred);
    for (const op of ["removeAddress", "saveAddress", "defaultAddress"])
      await assert.rejects(call(other, op, { ...address, id: saved.id }));
    await assert.rejects(call(customer, "profile", { name: "   " }));
    await assert.rejects(
      call(customer, "saveAddress", { ...address, pin: "111111" }),
    );
    const meal = {
      ...address,
      menu: data.Menu[0].id,
      method: "COD",
      start: add(ist(), 2),
      meal: "Dinner",
      Dinner: "19:30",
      days: 7,
      requestId: crypto.randomUUID(),
    };
    const quote = await call(customer, "quote", meal);
    assert.equal(quote.meals, 7);
    assert.equal(quote.total, quote.food + quote.delivery);
    await assert.rejects(call(customer, "buy", { ...meal, expectedTotal: 0 }));
    const placed = await call(customer, "buy", {
      ...meal,
      expectedTotal: quote.total,
    });
    const repeat = await call(customer, "buy", meal);
    assert.equal(placed.bill, repeat.bill);
    assert.equal(repeat.data.Subscriptions.length, 1);
    assert.equal(repeat.data.Addresses.length, 1);
    const cleaned = await call(customer, "removeAddress", { id: saved.id });
    assert.equal(cleaned.data.Addresses.length, 0);
    assert.ok(cleaned.data.Subscriptions[0].address.includes(address.address));
    const second = await login("9333333333");
    await call(customer, "logoutAll");
    assert.equal((await call(second, "read")).user, null);
    assert.ok((await call(other, "read")).user);
    assert.ok((await call(owner, "read")).setup.test);
  } finally {
    await db.close();
  }
});
import { execute, handle } from "./server.js";
test("vegetarian transition keeps receipts, holds older meals, prevents reactivation, audits refusals", async () => {
  const db = new PGlite();
  try {
    const env = {
      TEST_CODE: "secretGuest",
      TEST_STAFF_CODE: "secretStaff",
      OWNER_PHONE: "9000000000",
    };
    const tx = (fn) => db.transaction(fn);
    const call = (session, op, data = {}) =>
      execute(tx, { op, ...data }, env, "local", session);
    const owner = (
      await call("", "login", {
        phone: env.OWNER_PHONE,
        code: env.TEST_STAFF_CODE,
      })
    ).cookie;
    const phone = "9777777777";
    await call("", "send", { phone });
    await call("", "login", { phone, name: "Meera", code: "invalid-secret" });
    const customer = (
      await call("", "login", { phone, name: "Meera", code: env.TEST_CODE })
    ).cookie;
    const initial = (await call(customer, "read")).data;
    assert.ok(initial.Menu.every((m) => m.diet === "Veg"));
    const old = initial.Menu.find((m) => m.photo === "/rajma.jpg");
    const meal = {
      menu: old.id,
      zone: initial.Zones[0].id,
      meal: "Lunch",
      Lunch: "12:30",
      address: "Test apartment",
      pin: "000000",
      method: "COD",
      days: 1,
      start: add(ist(), 1),
    };
    const paid = (await call(customer, "buy", meal)).bill;
    await call(owner, "collect", { module: "Orders", id: paid });
    const sub = (await call(customer, "buy", { ...meal, days: 7 })).bill;
    const legacy = {
      ...old,
      diet: "Non-veg",
      name: "Chicken Curry Thali",
      contents: "Chicken",
      photo: "/2.jpg",
    };
    await db.query("UPDATE business SET data=$1 WHERE id=$2", [
      JSON.stringify(legacy),
      old.id,
    ]);
    const guest = await call("", "read");
    assert.equal(guest.data.Menu.length, 3);
    assert.equal(
      guest.data.Menu.filter((v) => v.photo === "/rajma.jpg").length,
      1,
    );
    assert.ok(
      guest.data.Menu.every((m) => m.diet === "Veg" && m.id !== old.id),
    );
    const upgraded = await call(owner, "read");
    assert.equal(upgraded.data.Orders[0].status, "Review required");
    assert.equal(upgraded.data.Subscriptions[0].status, "Review required");
    assert.equal(upgraded.stats.pending, 0);
    assert.equal(upgraded.data.Finance[0].amount, old.price);
    for (const m of ["Delivery", "Kitchen", "forecast"])
      assert.equal(upgraded.data[m].length, 0);
    await assert.rejects(call(customer, "buy", meal));
    await assert.rejects(
      call(owner, "archive", { module: "Menu", id: old.id, reason: "test" }),
    );
    await assert.rejects(
      call(owner, "status", { module: "Orders", id: paid, state: "Confirmed" }),
    );
    await assert.rejects(
      call(customer, "resume", {
        module: "Subscriptions",
        id: sub,
        reason: "test",
      }),
    );
    for (const changes of [
      { diet: "Non-veg" },
      { name: "Chicken Soup" },
      { contents: "Egg curry" },
      { ingredients: "Fish:10" },
      { confirmedVegetarian: "" },
    ]) {
      await assert.rejects(
        call(owner, "save", {
          module: "Menu",
          data: { ...old, confirmedVegetarian: "yes", ...changes },
        }),
      );
    }
    await call(owner, "save", {
      module: "Menu",
      data: {
        ...old,
        name: "Khichdi",
        contents: "Rice and dal",
        confirmedVegetarian: "yes",
      },
    });
    await assert.rejects(
      call(customer, "retireOrder", {
        module: "Orders",
        id: paid,
        reason: "cancel",
      }),
    );
    await call(owner, "retireOrder", {
      module: "Orders",
      id: paid,
      reason: "Customer accepted cancellation",
    });
    await call(owner, "refund", {
      module: "Orders",
      id: paid,
      reason: "Cash receipt verified",
    });
    await call(owner, "retireOrder", {
      module: "Subscriptions",
      id: sub,
      reason: "Customer accepted cancellation",
    });
    await execute(tx, { op: "schedule" }, env, "cron", "", true);
    const result = await call(owner, "audit");
    assert.equal(result.data.Finance.length, 2);
    const logs = result.data.Audit;
    assert.equal(logs.filter((l) => l.action === "Retire meal").length, 1);
    assert.equal(logs.filter((l) => l.action === "Hold for review").length, 2);
    for (const action of [
      "Schedule completed",
      "Verification rejected",
      "Rejected",
      "View history",
      "Refunded",
    ])
      assert.ok(
        logs.some((l) => l.action === action),
        action,
      );
    for (const secret of [
      owner,
      customer,
      env.TEST_CODE,
      env.TEST_STAFF_CODE,
      "invalid-secret",
    ])
      assert.ok(!JSON.stringify(logs).includes(secret));
    assert.ok(logs.every((l) => l.id && l.at && l.request && l.session));
    await assert.rejects(call(customer, "audit"));
  } finally {
    await db.close();
  }
});
test("HTTP API cookies and logout, cross-origin protection and malformed requests", async () => {
  const db = new PGlite();
  try {
    const env = {
      TEST_CODE: "guest",
      TEST_STAFF_CODE: "staff",
      OWNER_PHONE: "9000000000",
    };
    const post = (body, cookie = "", origin = "https://example.com") =>
      handle(
        new Request("https://example.com/api", {
          method: "POST",
          headers: { origin, "Content-Type": "application/json", cookie },
          body,
        }),
        (fn) => db.transaction(fn),
        env,
        "test",
      );
    assert.equal((await post("bad")).status, 400);
    assert.equal(
      (await post('{"op":"read"}', "", "https://other.example")).status,
      400,
    );
    const response = await post(
      JSON.stringify({
        op: "login",
        phone: env.OWNER_PHONE,
        code: env.TEST_STAFF_CODE,
      }),
    );
    const cookie = response.headers.get("Set-Cookie");
    for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"])
      assert.ok(cookie.includes(flag));
    assert.equal((await response.json()).cookie, undefined);
    assert.equal(
      (await (await post('{"op":"read"}', cookie)).json()).user.role,
      "Owner",
    );
    await post('{"op":"logout"}', cookie);
    assert.equal(
      (await (await post('{"op":"read"}', cookie)).json()).user,
      null,
    );
  } finally {
    await db.close();
  }
});

test("advanced service works with persisted configuration and customer records", async () => {
  const db = new PGlite();
  try {
    const env = {
      TEST_CODE: "customer",
      TEST_STAFF_CODE: "staff",
      OWNER_PHONE: "9000000000",
    };
    const call = (token, op, fields = {}) =>
      db.transaction((tx) => run(tx, { op, ...fields }, env, "test", token));
    const sign = async (phone, code = "customer") =>
      (await call("", "login", { phone, code, name: "Asha" })).cookie;
    const owner = await sign(env.OWNER_PHONE, "staff"),
      customer = await sign("9111111111"),
      other = await sign("9222222222");
    const save = (module, data) => call(owner, "save", { module, data });
    const day = add(ist(), 2);
    const { data } = await call(customer, "read");
    const meal = {
      menu: data.Menu[0].id,
      zone: data.Zones[0].id,
      start: day,
      days: 1,
      meal: "Lunch",
      Lunch: "12:30",
      address: "Test home 14",
      pin: "000000",
      method: "COD",
    };
    const config = await save("MealOptions", {
      name: "Extra roti",
      group: "Roti",
      price: 8,
      maximum: 4,
      ingredient: "Atta",
      grams: 30,
    });
    const roti = config.data.MealOptions[0].id;
    await save("RewardRules", {
      name: "Test rewards",
      purchasePoints: 10,
      referralPoints: 5,
      birthdayPoints: 4,
      renewalPoints: 3,
      couponPoints: 5,
      couponValue: 10,
      couponDays: 30,
    });
    await save("KitchenDiary", {
      title: "Test entry",
      date: ist(),
      type: "Thank you",
      details: "Thank you",
      visibility: "Published",
    });
    await save("KitchenDiary", {
      title: "Private draft",
      date: ist(),
      type: "Kitchen diary",
      details: "Private",
      visibility: "Draft",
    });
    assert.deepEqual(
      (await call("", "read")).data.KitchenDiary.map((d) => d.title),
      ["Test entry"],
    );
    const person = (await call(customer, "household", { name: "Parent" })).data
      .Households[0];
    await assert.rejects(
      call(other, "quote", { ...meal, recipient: person.id }),
    );
    await assert.rejects(
      call(customer, "quote", { ...meal, extras: { [roti]: 5 } }),
      /quantity/,
    );
    const orderData = {
      ...meal,
      recipient: person.id,
      extras: { [roti]: 2 },
      spice: "Mild",
      quantity: 3,
    };
    const quote = await call(customer, "quote", orderData);
    assert.equal(quote.food, (data.Menu[0].price + 16) * 3);
    const { bill } = await call(customer, "buy", {
      ...orderData,
      expectedTotal: quote.total,
    });
    const order = { module: "Orders", id: bill };
    assert.equal(
      (await call(customer, "read")).data.Orders[0].extras[0].quantity,
      2,
    );
    await call(customer, "changeMeal", {
      ...order,
      to: add(day, 1),
      slot: "12:30",
    });
    await assert.rejects(
      call(other, "changeMeal", { ...order, to: add(day, 2), slot: "12:30" }),
    );
    const subscription = (await call(customer, "buy", { ...meal, days: 7 }))
      .bill;
    const skip = await call(customer, "changeMeal", {
      module: "Subscriptions",
      id: subscription,
      from: day,
      meal: "Lunch",
    });
    assert.equal(skip.data.Subscriptions[0].remaining, 7);
    assert.equal(skip.data.Subscriptions[0].lastService, add(day, 7));
    await assert.rejects(
      call(customer, "changeMeal", {
        module: "Subscriptions",
        id: subscription,
        from: day,
        meal: "Lunch",
      }),
    );
    const corporate = (
      await call(customer, "corporate", {
        company: "Office",
        quantity: 20,
        date: day,
        meal: "Lunch",
      })
    ).data.Corporate[0];
    await assert.rejects(
      call(customer, "quote", {
        ...meal,
        corporate: corporate.id,
        quantity: 20,
      }),
    );
    await call(owner, "corporateReview", {
      module: "Corporate",
      id: corporate.id,
      state: "Approved",
      reason: "Capacity checked",
    });
    await call(customer, "buy", {
      ...meal,
      corporate: corporate.id,
      quantity: 20,
    });
    assert.equal(
      (await call(customer, "read")).data.Corporate[0].status,
      "Ordered",
    );
    await save("Staff", {
      name: "Rider",
      role: "Delivery Personnel",
      phone: "9333333333",
      salary: 0,
    });
    const rider = await sign("9333333333", "staff");
    const riderId = (await call(rider, "read")).user.id;
    for (const state of ["Confirmed", "Preparing", "Ready"])
      await call(owner, "status", { ...order, state });
    await call(owner, "assign", { ...order, driver: riderId });
    await call(rider, "status", { ...order, state: "Out for Delivery" });
    await call(rider, "deliveryIssue", {
      ...order,
      reason: "Customer unavailable",
    });
    await assert.rejects(
      call(rider, "retryDelivery", { ...order, reason: "Requested" }),
    );
    await call(owner, "retryDelivery", {
      ...order,
      reason: "Customer contacted",
    });
    await call(rider, "status", { ...order, state: "Out for Delivery" });
    await call(rider, "collect", order);
    const proof = (await call(customer, "read")).data.Orders.find(
      (o) => o.id === bill,
    ).otp;
    await call(rider, "status", { ...order, state: "Delivered", otp: proof });
    const wallet = await call(customer, "read");
    assert.equal(wallet.data.rewardBalance, 10);
    await call(customer, "redeem");
    assert.equal((await call(customer, "read")).data.rewardBalance, 5);
    await call(customer, "rateMeal", { ...order, rating: 5, details: "Good" });
    assert.equal((await call(other, "read")).data.Ratings.length, 0);
    const receipt = (await call(owner, "read")).data.cashReceipts[0];
    await call(owner, "cashCheck", {
      module: "CashChecks",
      id: receipt.id,
      counted: receipt.amount,
      reason: "Matched",
    });
    await assert.rejects(
      call(owner, "cashCheck", {
        module: "CashChecks",
        id: receipt.id,
        counted: receipt.amount,
        reason: "Duplicate",
      }),
    );
    await save("MealCosts", {
      order: bill,
      food: 40,
      packaging: 10,
      labour: 10,
      delivery: 10,
      reason: "Cost sheet",
    });
    const reports = (await call(owner, "audit")).data;
    assert.equal(
      reports.profitability.find((r) => r.id === bill).contribution,
      quote.total - 70,
    );
    assert.ok(reports.Audit.some((a) => a.action === "Reconcile cash"));
  } finally {
    await db.close();
  }
});

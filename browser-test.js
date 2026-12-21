import { chromium } from "@playwright/test";
import { add, ist } from "./shared.js";
const base = process.argv.includes("--demo")
  ? "http://127.0.0.1:4173"
  : "http://127.0.0.1:5173";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 840 } });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(12000);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  p.on("requestfailed", (r) => console.log("Request failed", r.url()));
  try {
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const fill = (k, v) => p.locator('[name="' + k + '"]').fill(v);
    async function login(phone, register = false) {
      await fill("phone", phone);
      await click("Continue");
      await p.locator('[name="code"]').waitFor();
      const name = p.locator('[name="name"]');
      if (register) {
        await fill("name", "   ");
        if (await name.evaluate((el) => !el.required || el.checkValidity()))
          throw Error("Name must be required");
        await fill("name", "Asha Verma");
      } else if (await name.count()) throw Error("Unexpected name field");
      await fill("code", phone === "9000000000" ? "654321" : "123456");
      await click(register ? "Register" : "Sign in");
    }
    await p.goto(base + "/", { waitUntil: "networkidle" });
    await p.screenshot({ path: "/tmp/tiffin390.png" });
    await p.goto(base + "/login");
    await fill("phone", "9888800011");
    await click("Continue");
    await p.locator('[name="code"]').waitFor();
    await click("Clear mobile number");
    if (
      (await p.locator('[name="phone"]').inputValue()) ||
      (await p.locator('[name="code"]').count())
    )
      throw Error("Failed to reset login");
    const freshPhone = "98" + String(Date.now()).slice(-8);
    await login(freshPhone, true);
    await p.waitForURL(base + "/");
    await click("Asha Verma");
    await click("Logout");
    await p.getByRole("button", { name: "Login", exact: true }).waitFor();
    await click("Choose 7 days");
    await login(freshPhone);
    await p.waitForURL(base + "/");
    await p
      .getByRole("dialog")
      .getByLabel(/Service days/)
      .waitFor();
    if ((await p.getByLabel(/Service days/).inputValue()) !== "7")
      throw Error("Plan lost on login");
    await click("Close");
    for (const width of [320, 390, 920, 1300]) {
      await p.setViewportSize({ width, height: 840 });
      await click("Asha Verma");
      const box = await p.locator("#customer-links").boundingBox();
      if (!box || box.x < 0 || box.x + box.width > width)
        throw Error("Menu overflow " + width);
      await p.keyboard.press("Escape");
    }
    await p.setViewportSize({ width: 390, height: 840 });
    for (const section of ["Profile", "Orders", "Subscriptions"]) {
      await click("Asha Verma");
      await p.getByRole("link", { name: "My " + section }).click();
      await p.getByRole("heading", { name: section, exact: true }).waitFor();
    }
    await click("Asha Verma");
    await p.getByRole("link", { name: "My Profile" }).click();
    await click("Add address");
    await fill("address", "Test House 40");
    await fill("pin", "000000");
    await click("Save address");
    await p.getByText("Test House 40", { exact: true }).waitFor();
    await click("Order Now");
    if (
      (await p.getByLabel("Street and house number").inputValue()) !==
      "Test House 40"
    )
      throw Error("Default not loaded");

    await p.getByLabel("Start date").fill(add(ist(), 1));
    await p.getByLabel("Street and house number").fill("House 22");
    await p.getByLabel("Pincode").fill("000000");
    await click("Apply code and check total");
    await p.getByText(/Saved ₹0/).waitFor();
    await click("Place order");
    await p.waitForURL("**/account**");
    await p.getByText("Status history").first().waitFor();
    await click("Order again");
    if (
      (await p.getByLabel("Street and house number").inputValue()) !==
      "House 22"
    )
      throw Error("Reorder dropped delivery address");
    await click("7 days");
    await p.getByLabel("Start date").fill(add(ist(), 1));
    await click("Apply code and check total");
    await p.getByText(/7 meals/).waitFor();
    await click("Place order");
    await p.getByText(/Subscription received/).waitFor();
    await click("Support");
    await click("Get support");
    await fill("details", "Check delivery");
    await click("Save");
    await click("Asha Verma");
    await click("Logout");
    await p.waitForURL("**/");
    await click("Login");
    if (await p.locator('[name="phone"]').inputValue())
      throw Error("Phone retained after logout");
    await login("9000000000");
    await p.waitForURL("**/account**");
    await click("Orders");
    await click("Mark Confirmed");
    await click("Kitchen");
    await click("Tomorrow");
    await p.getByText(/planned subscription meals included/).waitFor();
    await p
      .locator(".side")
      .getByRole("button", { name: "Menu", exact: true })
      .click();
    await click("+ Add record");
    if (await p.locator("[name=diet]").count())
      throw Error("Unexpected diet selector");
    if (
      !(await p
        .locator("[name=confirmedVegetarian]")
        .evaluate((e) => e.required))
    )
      throw Error("Missing vegetarian confirmation");
    await click("Close");
    await click("Audit");
    await p.getByText("Previous and new values").first().waitFor();
    console.log(
      "Customer checkout, support, owner confirmation and audit passed",
    );
  } catch (err) {
    console.error((await p.locator("body").innerText()).slice(0, 400));
    throw err;
  }
} finally {
  await b.close();
}

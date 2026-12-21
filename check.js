import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.argv.includes("--demo")
  ? "http://127.0.0.1:4173"
  : "http://127.0.0.1:5173";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url() + " " + r.status());
  });
  await page.goto(base);
  await page.getByText("Rajma Chawal Thali").waitFor();
  await page
    .getByRole("heading", { name: /Nawabi Andaaz, Ghar Ka Swaad/ })
    .waitFor();
  await page.evaluate(async () => {
    const images = [".kitchen-picture", ".family-grid img"];
    await Promise.all(
      images.map((selector) => {
        const image = document.querySelector(selector);
        image.loading = "eager";
        return image.decode();
      }),
    );
  });

  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect.getTiming().iterations !== Infinity)
      .every((a) => a.playState !== "running"),
  );
  for (const width of [320, 390, 768, 1024, 1350]) {
    await page.setViewportSize({ width, height: 900 });
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
    )
      console.log(
        width,
        await page.evaluate(() =>
          [...document.querySelectorAll("body *")]
            .filter((n) => n.getBoundingClientRect().right > innerWidth)
            .map((n) => [
              n.tagName,
              n.className,
              n.getBoundingClientRect().right,
            ])
            .slice(0, 8),
        ),
      );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Horizontal scroll at " + width,
    );
    assert.equal(await page.locator(".journey svg").count(), 6);
    if ([390, 1350].includes(width))
      await page.screenshot({
        fullPage: true,
        path: "/tmp/veg-" + width + ".png",
      });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  for (const path of [
    "/",
    "/menu",
    "/daily-menu",
    "/weekly-menu",
    "/plans",
    "/pricing",
    "/monthly-subscription",
    "/about",
    "/contact",
    "/terms",
    "/privacy",
    "/order",
    "/login",
    "/account",
  ]) {
    await page.goto(base + path);
    await page.locator("footer small").waitFor();
    if (["/", "/menu", "/daily-menu", "/order"].includes(path)) {
      assert.equal(await page.locator("#menu .veg").count(), 3);
      await page.locator("#menu").scrollIntoViewIfNeeded();
      await page.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll("#menu img")].map((i) => i.decode()),
        ),
      );
      if (path !== "/order") {
        await page.getByRole("button", { name: "Dinner", exact: true }).click();
        assert.equal(await page.locator("#menu .veg").count(), 3);
      }
    }
    if (path === "/weekly-menu") {
      assert.equal(await page.locator(".week-days button").count(), 7);
      await page.locator(".week-days button").nth(1).click();
      assert.equal(await page.locator(".weekly-service img").count(), 6);
      assert.equal(
        await page.locator(".week-days [aria-pressed=true]").count(),
        1,
      );
    }
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /chicken|non.veg|undefined|NaN/i,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Checked 14 routes, images, vegetarian meals, reduced motion and five widths",
    base,
  );
} finally {
  await browser.close();
}

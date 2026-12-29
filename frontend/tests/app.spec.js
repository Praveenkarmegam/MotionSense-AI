import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const open = async (page) => {
  await page.goto("/");
  await expect(page.locator(".health:visible")).toHaveText("Model ready");
  await expect(page.locator(".outcome")).toContainText("Walking");
  await expect(page.locator(".signals path.recharts-line-curve")).toHaveCount(
    3,
  );
};
const errors = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
});
test.afterEach(async ({}, testInfo) => {
  if (!testInfo.title.startsWith("Failure:")) expect(errors).toEqual([]);
});

test("All classes, distribution, local summary, signal charts and reset", async ({
  page,
}) => {
  await open(page);
  for (const name of [
    "Walking",
    "Walking upstairs",
    "Walking downstairs",
    "Sitting",
    "Standing",
    "Lying down",
  ]) {
    await button(page, name).click();
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/predict") && r.request().method() === "POST",
    );
    await button(page, "Analyze activity").click();
    const result = await (await response).json();
    await expect(page.locator(".actual")).toContainText("Actual: " + name);
    await expect(page.locator(".actual")).toContainText(
      result.sample.activity === result.activity ? "Correct" : "Incorrect",
    );
    await expect(page.locator(".distribution .prob")).toHaveCount(6);
    await expect(page.locator(".outcome")).toContainText(
      (result.confidence * 100).toFixed(1) + "%",
    );
    await expect(page.locator(".insights")).toContainText(result.explanation);
  }
  await page.getByLabel("Test window").selectOption("1451");
  await button(page, "Analyze activity").click();
  await expect(page.locator(".actual")).toContainText("Lying down");
  for (const tab of [
    "Body gyroscope",
    "Total acceleration",
    "Body acceleration",
  ]) {
    await button(page, tab).click();
    await expect(
      page.getByLabel(tab + " over time").locator("path.recharts-line-curve"),
    ).toHaveCount(3);
  }
  await button(page, "Reset").click();
  await expect(page.locator(".outcome")).toHaveCount(0);
  await expect(button(page, "Analyze activity")).toBeDisabled();
});

test("Light-only UI and optional sample library", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(
    page.getByRole("button", { name: /dark mode|light mode/i }),
  ).toHaveCount(0);
  const example = await page.request.get(
    "http://127.0.0.1:8000/api/samples/template",
  );
  await page.route("**/api/samples", (route) => route.fulfill({ json: [] }));
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("No local samples");
  await button(page, "Upload CSV").click();
  await page.getByText("Can I use my own recording?").click();
  await expect(page.locator(".format-help")).toContainText("rad/s");
  await page.getByLabel("Select CSV").setInputFiles({
    name: "recording.csv",
    mimeType: "text/csv",
    buffer: await example.body(),
  });
  await button(page, "Analyze activity").click();
  await expect(page.locator(".actual")).toContainText("No reference label");
});

test("Download and analyze CSV", async ({ page }) => {
  await open(page);
  await button(page, "Upload CSV").click();
  const download = page.waitForEvent("download");
  await button(page, "Download CSV template").click();
  const data = await readFile(await (await download).path());
  await page
    .getByLabel("Select CSV")
    .setInputFiles({ name: "sample.csv", mimeType: "text/csv", buffer: data });
  await button(page, "Analyze activity").click();
  await expect(page.locator(".actual")).toContainText("No reference label");
  await expect(page.locator(".outcome")).toContainText("Walking");
  await expect(page.locator(".signals path.recharts-line-curve")).toHaveCount(
    3,
  );
});

test("Failure: malformed CSV displays server feedback", async ({ page }) => {
  await open(page);
  await button(page, "Upload CSV").click();
  await page.getByLabel("Select CSV").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,b\n1,2"),
  });
  await button(page, "Analyze activity").click();
  await expect(page.getByRole("alert")).toContainText("Required columns");
});

test("Failure: unavailable API, retry, loading and recovery", async ({
  page,
}) => {
  await page.route(
    "**/api/predict",
    (route) => route.fulfill({ status: 503, json: { detail: "Unavailable" } }),
    { times: 1 },
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Unavailable");
  let resume;
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route(
    "**/api/predict",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await button(page, "Retry").click();
  await expect(page.getByText("Analyzing activity…")).toBeVisible();
  resume();
  await expect(page.locator(".outcome")).toContainText("Walking");
});

test("Quick guide, keyboard dismissal and mobile sidebar", async ({ page }) => {
  await open(page);
  await expect(page.locator(".rail .guide-link")).toHaveCount(0);
  await button(page, "How to use").click();
  await expect(page.getByRole("dialog")).toContainText("recording #32");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Open navigation").click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer.getByText("How to use")).toHaveCount(0);
  await expect(drawer.getByText("CPU inference")).toBeVisible();
  await expect(drawer.getByRole("status")).toHaveText("Model ready");
  await button(page, "Close navigation").click();
  await expect(button(page, "Open navigation")).toBeFocused();
  await button(page, "How to use").click();
  await button(page, "Got it").click();
  await expect(button(page, "How to use")).toBeFocused();
});

test("Sidebar model card retries a failed readiness check", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.route(
    "**/api/health",
    (route) =>
      route.fulfill({ json: { ready: false, gemini_configured: false } }),
    { times: 1 },
  );
  await page.goto("/");
  const card = page.getByRole("region", { name: "Model status" });
  await expect(card).toContainText("1D CNN");
  await expect(card.getByRole("status")).toHaveText("Not ready");
  await button(page, "Retry health check").click();
  await expect(card.getByRole("status")).toHaveText("Model ready");
  await expect(button(page, "Retry health check")).toHaveCount(0);
  await expect(page.locator(".outcome")).toContainText("Walking");
});

test("About plots real recordings for all six activities", async ({ page }) => {
  await page.goto("/about");
  const trace = page.locator(".trace polyline");
  await expect(trace).toBeVisible();
  for (const [name, id] of [
    ["Walking", 80],
    ["Walking upstairs", 134],
    ["Walking downstairs", 110],
    ["Sitting", 32],
    ["Standing", 1],
    ["Lying down", 56],
  ]) {
    await button(page, name).click();
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".trace figcaption")).toContainText("#" + id);
    const recording = await page.request.get(
      "http://127.0.0.1:8000/api/samples/" + id,
    );
    const values = (await recording.json()).window[0];
    const points = await trace.evaluate((el) =>
      Array.from(el.points, (p) => p.y),
    );
    expect(points).toHaveLength(128);
    points.forEach((y, i) => expect((75 - y) / 69).toBeCloseTo(values[i], 5));
  }
  await page.getByText("Model architecture and training").click();
  await expect(page.locator("details[open]")).toContainText("Adam");
  await page.getByRole("link", { name: "Analyze a recording" }).click();
  await expect(page.locator(".outcome")).toBeVisible();
});

test("About does not simulate unavailable recordings", async ({ page }) => {
  await page.route("**/api/samples", (route) => route.fulfill({ json: [] }));
  await page.goto("/about");
  await expect(
    page.getByText(/Example recordings are not installed/),
  ).toBeVisible();
  await expect(page.locator(".trace")).toHaveCount(0);
  await page.getByRole("link", { name: "View model performance" }).click();
  await expect(page.locator(".matrix td")).toHaveCount(36);
});

for (const width of [1366, 1152, 1024, 900, 768, 390, 360, 320])
  test("Navigation and layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    for (const [name, slug] of [
      ["Activity analysis", "analysis"],
      ["Model performance", "performance"],
      ["About", "about"],
    ]) {
      if (slug !== "analysis") {
        if (width <= 1000) await button(page, "Open navigation").click();
        await page.getByRole("link", { name, exact: true }).click();
      }
      await expect(page.locator("h1")).toContainText(name);
      await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
      if (slug === "performance") {
        await expect(page.locator(".matrix td")).toHaveCount(36);
        await expect(page.locator(".report tbody tr")).toHaveCount(6);
        await expect(
          page.locator(".chart path.recharts-line-curve"),
        ).toHaveCount(4);
      }
      if (slug === "about") {
        await expect(page.locator(".workflow li")).toHaveCount(6);
        await expect(page.locator(".trace polyline")).toBeVisible();
        await expect(page.locator(".about .panel")).toHaveCount(0);
      }
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (width === 1366 && ["1", slug].includes(process.env.SCREENSHOTS)) {
        await page.screenshot({
          path: "../docs/" + slug + "-" + width + ".png",
          fullPage: true,
        });
      }
    }
  });

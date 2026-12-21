// Loads the committed panel bundle in the screenshot harness (fake hass, sample data), once
// per scene in docs/screenshots/harness/shoot.sh, and fails if the panel throws, logs an
// error, renders nothing, or a scripted step (tab, click, room…) finds nothing to act on.
// It catches what tsc and the build can't: a panel that compiles but breaks when it runs,
// such as a React upgrade (#67).
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { type Contract, mismatches } from "./contract";

const repo = path.resolve(import.meta.dirname, "../..");
const harness = path.join(repo, "docs/screenshots/harness");
const ORIGIN = "http://harness.test";

const files: Record<string, [string, string]> = {
  "/harness.html": [path.join(harness, "harness.html"), "text/html"],
  "/harness.js": [path.join(harness, "harness.js"), "text/javascript"],
  "/icons.json": [path.join(harness, "icons.json"), "application/json"],
  "/hive-local-panel.js": [path.join(repo, "custom_components/hive_local/frontend/hive-local-panel.js"), "text/javascript"],
  "/hive-local-card.js": [path.join(repo, "custom_components/hive_local/frontend/hive-local-card.js"), "text/javascript"],
};

// The commands a view-only user may send (the backend's READS, #130).
const READS = [
  "hive_local/devices", "hive_local/subscribe", "hive_local/stats", "hive_local/settings", "hive_local/tidy",
  "hive_local/schedules", "hive_local/rooms/subscribe", "hive_local/rooms/candidates", "hive_local/rooms/valves",
  "hive_local/rooms/suggest", "hive_local/rooms/stats",
];

const contract: Contract = JSON.parse(readFileSync(path.join(harness, "contract.json"), "utf8"));

// `shot <name> <width>,<height> "<query>"`
const scenes = [...readFileSync(path.join(harness, "shoot.sh"), "utf8").matchAll(/^shot (\S+) (\d+),(\d+) "([^"]*)"/gm)].map(
  ([, name, width, height, query]) => ({ name, width: Number(width), height: Number(height), query }),
);

test("shoot.sh has scenes", () => {
  expect(scenes.length).toBeGreaterThan(10);
});

for (const scene of scenes) {
  test(scene.name, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(`uncaught: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && m.text().startsWith("missing icon"))) {
        problems.push(`console.${m.type()}: ${m.text()}`);
      }
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const file = url.origin === ORIGIN ? files[url.pathname] : undefined;
      if (file) return route.fulfill({ body: readFileSync(file[0]), contentType: file[1] });
      // The harness's web font: not needed, and keeps the test offline.
      if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return route.fulfill({ body: "", contentType: "text/css" });
      problems.push(`unexpected request: ${url.href}`);
      return route.abort();
    });

    await page.setViewportSize({ width: scene.width, height: scene.height });
    await page.goto(`${ORIGIN}/harness.html?${scene.query}`);
    // harness.js sets the title once every scripted step has run; an exception stops it short.
    await expect(page, problems.join("\n")).toHaveTitle("ready", { timeout: 30_000 });

    const { misses, replies, sent } = await page.evaluate(() => {
      const w = window as unknown as { harnessMisses: string[]; harnessReplies: { type: string; reply: unknown }[]; harnessSent: string[] };
      return { misses: w.harnessMisses, replies: w.harnessReplies, sent: w.harnessSent };
    });
    for (const miss of misses) problems.push(`harness step found nothing to act on: ${miss}`);
    // The fake's replies have to look like the real backend's (contract.json).
    for (const { type, reply } of replies) {
      if (contract[type]) for (const m of mismatches(contract[type], reply, type)) problems.push(`harness reply ${m}`);
    }
    expect(problems, "problems while loading the scene").toEqual([]);

    // A user who may not change the heating (#130), on the panel or a card: it only sent
    // commands that read, and no control is shown (the `write` class, and the mode and quick
    // action rows, which only write controls use where that user can go).
    const readOnly = new URLSearchParams(scene.query).get("readonly") === "1";
    if (readOnly) {
      for (const type of sent) expect(READS, `a view-only panel sent ${type}`).toContain(type);
      await expect(page.locator(".write:visible, .segmented:visible, .quick-action:visible")).toHaveCount(0);
    }

    // The dashboard card's scenes (#14): every card loaded the bundle and rendered.
    if (new URLSearchParams(scene.query).has("card")) {
      const texts = await page.locator("hive-local-card").evaluateAll((cards) =>
        cards.map((c) => c.querySelector("hive-local-card-content")?.shadowRoot?.textContent ?? ""),
      );
      expect(texts.length, "no cards").toBeGreaterThan(0);
      for (const t of texts) expect(t.length, `a card rendered almost nothing: ${t}`).toBeGreaterThan(30);
      // Each card shows its device (the shadow root's text includes the stylesheet, so the length
      // check alone can't tell an empty card), and everyone else gets each card's Boost (so the
      // view-only check can't pass by hiding it for all).
      const cards = page.locator("hive-local-card");
      for (let i = 0; i < (await cards.count()); i++) {
        await expect(cards.nth(i).locator(".device-name").first()).toBeVisible();
        if (!readOnly) await expect(cards.nth(i).locator(".write:visible").first()).toBeVisible();
      }
      return;
    }

    // React unmounts the whole tree after an uncaught render error, leaving an empty panel.
    const text = await page.locator("hive-local-panel").evaluate((el) => el.shadowRoot?.textContent ?? "");
    expect(text.length, "the panel rendered almost nothing").toBeGreaterThan(100);
    await expect(page.getByRole("tab").first()).toBeVisible();

    // Everyone else sees the controls (so the view-only checks below can't pass by hiding them for all).
    if (scene.name === "overview") await expect(page.getByRole("button", { name: "Boost", exact: true }).first()).toBeVisible();

    // ...and on the panel, the view-only note, no Settings and no control by name.
    if (readOnly) {
      await expect(page.getByText("View only: your account can't change the heating.")).toBeVisible();
      if (/click=Schedule/.test(scene.query)) await expect(page.getByText("Schedules are read from the devices")).toBeVisible();
      // A boosted room still says so (under its name), without its Boost button.
      if (/roomboost=1/.test(scene.query)) await expect(page.locator(".room-device", { hasText: "Lounge" }).getByText("Boost · 42 min left")).toBeVisible();
      await expect(page.getByRole("tab", { name: "Settings" })).toHaveCount(0);
      for (const label of ["Boost", "Back to schedule", "End", "Edit room", "Add a device", "Save", "Lower the target", "Raise the target"]) {
        await expect(page.getByRole("button", { name: label, exact: true }).filter({ visible: true })).toHaveCount(0);
      }
    }
  });
}

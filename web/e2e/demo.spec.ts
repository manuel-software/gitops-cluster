import { expect, test } from "@playwright/test";

type Probe = { scenarios: { id: string; steps: number; result?: string }[]; brokenRefs(): string[]; go(id: string, i: number): void; files: string[] };
const probe = (page: import("@playwright/test").Page) => page.evaluate(() => (globalThis as unknown as { stack: Probe }).stack);

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("demo/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
});
test.afterEach(async ({ page }) => { expect((page as unknown as { errors: string[] }).errors).toEqual([]); });

test("every scenario step points at a line that exists in the repo", async ({ page }) => {
  expect(await page.evaluate(() => (globalThis as unknown as { stack: Probe }).stack.brokenRefs())).toEqual([]);
  const files = await page.evaluate(() => (globalThis as unknown as { stack: Probe }).stack.files);
  expect(files).toEqual(expect.arrayContaining(["p1/scripts/master.sh", "p2/confs/ingress.yaml", "p3/argocd/application.yaml", "p3/confs/deployment.yaml"]));
});

test("scenarios end as the clusters do: three routes answered, a worker joined, v2 shipped, port 8888 refused", async ({ page }) => {
  const s = await probe(page);
  const result = Object.fromEntries(s.scenarios.map((x) => [x.id, x.result]));
  expect(result).toMatchObject({ app1: "ok", app2: "ok", default: "ok", join: "ok", p3: "ok", v2: "ok", heal: "ok", direct: "refused" });
});

test("stepping through app1.com highlights the ingress rule and the app @mobile", async ({ page }) => {
  await page.getByRole("button", { name: "curl app1.com" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-step", "1");
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-step", "2");
  await expect(page.locator("body")).toHaveAttribute("data-file", "p2/confs/ingress.yaml");
  await expect(page.locator("#code .hl")).toContainText("- host: app1.com");
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.locator('#map g.node[data-node="app1"]')).toHaveClass(/on/);
  await expect(page.locator('#map g.node[data-node="app2"]')).not.toHaveClass(/\bon\b/);
  expect(page.url()).toContain("#app1/3");
});

test("a refused request is marked refused", async ({ page }) => {
  await page.getByRole("button", { name: "curl the pod port 8888" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-result", "refused");
  await expect(page.locator("#code .hl")).toContainText("type: ClusterIP");
  await expect(page.locator('#map g.node[data-node="dev"]')).toHaveClass(/refused/);
});

test("a shared link opens the same step", async ({ page }) => {
  await page.goto("demo/#v2/2");
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-scenario", "v2");
  await expect(page.locator("body")).toHaveAttribute("data-step", "2");
  await expect(page.locator("#code .hl")).toContainText("path: p3/confs");
});

test("the highlighted line is scrolled into view in a long file @mobile", async ({ page }) => {
  await page.goto("demo/#app2/2");
  await page.reload();
  await expect(page.locator("#code .hl")).toContainText("replicas: 3");
  const [hl, code] = await Promise.all([page.locator("#code .hl").boundingBox(), page.locator("#code").boundingBox()]);
  expect(hl!.y).toBeGreaterThanOrEqual(code!.y);
  expect(hl!.y + hl!.height).toBeLessThanOrEqual(code!.y + code!.height);
});

test("tapping a part shows its files @mobile", async ({ page }) => {
  await page.locator('#map g.node[data-node="argocd"]').click();
  await expect(page.locator("#tabs button")).toHaveText(["application.yaml", "setup-argocd.sh"]);
  await page.getByRole("tab", { name: "application.yaml" }).click();
  await expect(page.locator("#code")).toContainText("selfHeal: true");
});

test("play runs to the last step", async ({ page }) => {
  await page.clock.install();
  await page.getByRole("button", { name: "Someone scales by hand" }).click();
  await page.getByRole("button", { name: "Play" }).click();
  await page.clock.runFor(6000);
  await expect(page.locator("body")).toHaveAttribute("data-step", "3");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("version stamp", async ({ request }) => {
  const v = await (await request.get("demo/version.json")).json();
  expect(v.sha).toMatch(/^[0-9a-f]{7,40}$/);
  if (process.env.EXPECT_SHA) expect(v.sha).toBe(process.env.EXPECT_SHA);
});

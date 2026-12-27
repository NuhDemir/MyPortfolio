import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.failures = [];
  page.on("pageerror", (error) => page.failures.push(error.message));
  page.on("console", (message) => { if (/Content Security Policy/i.test(message.text())) page.failures.push(message.text()); });
  await page.route(/\/api\//, (route) => route.fulfill({ status: /\/(auth|site\/redirect)/.test(route.request().url()) ? 404 : 200, headers: { "access-control-allow-origin": "http://localhost:4188", "access-control-allow-credentials": "true" }, json: [] }));
});
test.afterEach(async ({ page }) => expect(page.failures).toEqual([]));

for (const path of ["/", "/projects", "/blog", "/kaynaklar", "/hakkimda", "/iletisim"]) {
  test(`${path} hatasız açılır`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeAttached();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test("olmayan adres 404 sayfası gösterir", async ({ page }) => {
  await page.goto("/boyle-bir-sayfa-yok");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});
test("panel girişsiz açılmaz", async ({ page }) => {
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login/);
});

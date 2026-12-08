import { test, expect } from "@playwright/test";

test.describe("Handy App", () => {
  test("dev server responds", async ({ page }) => {
    // Just verify the dev server is running and responds
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
  });

  test("page has html structure", async ({ page }) => {
    await page.goto("/");

    // Verify basic HTML structure exists
    const html = await page.content();
    expect(html).toContain("<html");
    expect(html).toContain("<body");
  });

  for (const query of ["", "?raw", "?import&raw", "?import&url&inline"]) {
    test(`dev server denies Git metadata${query}`, async ({ request }) => {
      const response = await request.get(`/.git/config${query}`);
      expect(response.status()).toBe(403);
    });
  }

  test("translations initialize and switch languages", async ({ page }) => {
    await page.goto("/");

    const translations = await page.evaluate(async () => {
      const modulePath = "/src/i18n/index.ts";
      const { default: i18n } = await import(modulePath);
      await i18n.changeLanguage("en");
      const english = i18n.t("common.save");
      await i18n.changeLanguage("de");
      const german = i18n.t("common.save");
      await i18n.changeLanguage("en");
      return { english, german };
    });

    expect(translations).toEqual({ english: "Save", german: "Speichern" });
  });
});

import { test, expect } from "@playwright/test";
import { PROTOTYP_LIVE } from "../src/lib/prototyp-live";

// Prototyp-Phase: "/" ist die statische Seite aus public/start.html, die Shop-Seiten leiten auf "/" um.
test.skip(!PROTOTYP_LIVE, "Prototyp nicht live");

test.describe("Prototyp als Startseite", () => {
  test("Startseite lädt ohne Fehler, Katalog per Hash-Route", async ({ page }) => {
    const fehler: string[] = [];
    page.on("pageerror", (e) => fehler.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });

    await page.goto("/");
    await expect(page).toHaveTitle(/chromepeps/);
    await expect(page.getByRole("navigation", { name: "Hauptnavigation" })).toBeVisible();

    await page.goto("/#katalog");
    await expect(page.locator("tr[data-href^='#produkt-']").first()).toBeVisible();

    // Schriften kommen vom eigenen Server
    const schriften = await page.evaluate(async () => {
      await document.fonts.ready;
      return [document.fonts.check('700 16px Saira'), document.fonts.check('400 16px "Mona Sans"')];
    });
    expect(schriften).toEqual([true, true]);
    expect(fehler).toEqual([]);
  });

  test("Shop-Seiten leiten auf die Startseite um", async ({ page }) => {
    await page.goto("/products");
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/chromepeps/);
  });

  test("Rechtstexte bleiben erreichbar und sind verlinkt", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('footer a[href="/impressum"]')).toHaveCount(1);
    const antwort = await page.goto("/impressum");
    expect(antwort?.status()).toBe(200);
    await expect(page).toHaveURL(/\/impressum$/);
  });
});

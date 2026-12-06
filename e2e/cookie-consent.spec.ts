import { test, expect } from "@playwright/test";
import { PROTOTYP_LIVE } from "../src/lib/prototyp-live";

// Shop ist während der Prototyp-Phase durch die statische Startseite ersetzt (e2e/prototyp.spec.ts)
test.skip(PROTOTYP_LIVE, "Shop durch Prototyp ersetzt");

test.describe("Cookie Consent Banner", () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage before each test so the banner shows up.
    // Direkt im Anschluss den ResearchDisclaimer-Accept wieder setzen,
    // damit der Disclaimer-Modal nicht die Cookie-Banner-Klicks blockiert.
    // (Default-storageState aus playwright.config.ts setzt diesen Wert
    // beim Context-Setup, aber localStorage.clear() löscht ihn auch.)
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem("research-disclaimer-accepted", "true");
    });
    await page.reload();
  });

  test("banner is visible on first visit", async ({ page }) => {
    // Der Cookie-Banner ist bewusst role="region" (nicht-modal, kein
    // Fokus-Trap) mit aria-label "Cookie-Hinweis" — siehe cookie-banner.tsx.
    const banner = page.getByRole("region", { name: /cookie/i });
    await expect(banner).toBeVisible({ timeout: 5_000 });
  });

  test("banner disappears after accepting", async ({ page }) => {
    // Der Cookie-Banner ist bewusst role="region" (nicht-modal, kein
    // Fokus-Trap) mit aria-label "Cookie-Hinweis" — siehe cookie-banner.tsx.
    const banner = page.getByRole("region", { name: /cookie/i });
    await expect(banner).toBeVisible({ timeout: 5_000 });

    await page.getByRole("button", { name: /akzeptieren/i }).click();
    await expect(banner).not.toBeVisible();
  });

  test("banner stays hidden after reload when accepted", async ({ page }) => {
    // Der Cookie-Banner ist bewusst role="region" (nicht-modal, kein
    // Fokus-Trap) mit aria-label "Cookie-Hinweis" — siehe cookie-banner.tsx.
    const banner = page.getByRole("region", { name: /cookie/i });
    await expect(banner).toBeVisible({ timeout: 5_000 });

    await page.getByRole("button", { name: /akzeptieren/i }).click();
    await expect(banner).not.toBeVisible();

    // Reload — banner should stay hidden (persisted in localStorage)
    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    // Give it a moment, then assert it's not there
    await expect(banner).not.toBeVisible({ timeout: 3_000 });
  });

  test("banner disappears after rejecting", async ({ page }) => {
    // Der Cookie-Banner ist bewusst role="region" (nicht-modal, kein
    // Fokus-Trap) mit aria-label "Cookie-Hinweis" — siehe cookie-banner.tsx.
    const banner = page.getByRole("region", { name: /cookie/i });
    await expect(banner).toBeVisible({ timeout: 5_000 });

    await page.getByRole("button", { name: /ablehnen/i }).click();
    await expect(banner).not.toBeVisible();
  });
});

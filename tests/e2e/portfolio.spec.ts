import { expect, test } from "@playwright/test";
import { PortfolioPage, SupportedLocale } from "../../src/pages/PortfolioPage";
import { attachRuntimeGuards, expectNoHorizontalOverflow } from "../../src/utils/assertions";

test.describe("Portfolio E2E & Responsive Layout (devid-derda.pages.dev)", () => {
  test("loads cleanly with zero console errors, zero failed requests, and no horizontal overflow", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page, {
      allowedHostnames: ["devid-derda.pages.dev"],
    });
    const portfolio = new PortfolioPage(page);

    await portfolio.goto();
    await page.waitForLoadState("networkidle");

    await expect(portfolio.heading).toContainText("Devid Derda");
    await expectNoHorizontalOverflow(page);
    guards.assertClean();
  });

  test("renders primary navigation links and key project showcase cards", async ({ page }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.goto();

    await expect(portfolio.navLinks).toHaveCount(3);
    await expect(portfolio.navLinks.nth(0)).toHaveAttribute("href", "#work");
    await expect(portfolio.navLinks.nth(1)).toHaveAttribute("href", "#capabilities");
    await expect(portfolio.navLinks.nth(2)).toHaveAttribute("href", "#contact");

    const cardCount = await portfolio.projectCards.count();
    expect(cardCount, "Expected at least 8 project cards in #work").toBeGreaterThanOrEqual(8);

    for (const projectName of ["AgentFlow Studio", "EdgeProbe", "LedgerPulse", "nemoroen.com"]) {
      await expect(page.locator("#work")).toContainText(projectName);
    }
  });

  test("switches UI language cleanly across EN, ET, RU, and CS without breaking layout", async ({
    page,
  }) => {
    const portfolio = new PortfolioPage(page);
    await portfolio.goto();

    const seenHeadings = new Set<string>();
    const locales: SupportedLocale[] = ["en", "et", "ru", "cs"];

    for (const locale of locales) {
      await portfolio.switchLanguage(locale);
      const headingText = await portfolio.getSectionHeadingText();
      expect(headingText.length, `Section heading should be non-empty for ${locale}`).toBeGreaterThan(0);
      seenHeadings.add(headingText);
      await expectNoHorizontalOverflow(page);
    }

    expect(
      seenHeadings.size,
      "Expected distinct translated headings across supported locales"
    ).toBeGreaterThanOrEqual(3);
  });
});

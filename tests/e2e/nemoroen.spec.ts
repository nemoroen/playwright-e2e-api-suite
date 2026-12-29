import { expect, test } from "@playwright/test";
import { NemoroenHomePage } from "../../src/pages/NemoroenHomePage";
import { attachRuntimeGuards, expectNoHorizontalOverflow } from "../../src/utils/assertions";

test.describe("Consumer Platform E2E & Responsive Suite (nemoroen.com)", () => {
  test("loads homepage, first-party brand assets, and live article feed without layout overflow", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page, {
      allowedHostnames: ["nemoroen.com"],
    });
    const home = new NemoroenHomePage(page);

    await home.goto();
    await home.waitForFeedLoaded();

    // Verify first-party brand image loaded cleanly with non-zero natural dimensions
    await expect(home.brandImage).toBeVisible();
    const brandImageLoaded = await home.brandImage.evaluate(
      (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
    );
    expect(brandImageLoaded, "First-party brand logo should load with naturalWidth > 0").toBe(true);

    // Verify no broken first-party images on the page
    const brokenFirstPartyImages = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("img"));
      return imgs
        .filter((img) => {
          try {
            return new URL(img.src, location.origin).hostname === "nemoroen.com";
          } catch {
            return false;
          }
        })
        .filter((img) => img.complete && img.naturalWidth === 0)
        .map((img) => img.src);
    });
    expect(brokenFirstPartyImages, "No broken first-party images").toEqual([]);

    await expectNoHorizontalOverflow(page);
    guards.assertClean();
  });

  test("supports category tab filtering and light/dark theme switching", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const home = new NemoroenHomePage(page);
    await home.goto();
    await home.waitForFeedLoaded();

    await expect(home.categoryTabs).toHaveCount(5);
    await home.selectCategoryTab("cybersecurity");
    await home.selectCategoryTab("hardware");
    await home.selectCategoryTab("all");

    const themeResult = await home.toggleTheme();
    expect(themeResult.after).not.toBe(themeResult.before);
    expect(["light", "dark"]).toContain(themeResult.after);
  });

  test("navigates cleanly to /games/ and /apps/ sub-sections with HTTP 200", async ({ page }) => {
    for (const path of ["/games/", "/apps/", "/about"]) {
      const res = await page.goto(`https://nemoroen.com${path}`, {
        waitUntil: "domcontentloaded",
      });
      expect(res?.status(), `Status for ${path}`).toBe(200);
      await expectNoHorizontalOverflow(page);
    }
  });
});

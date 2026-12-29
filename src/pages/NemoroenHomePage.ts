import { expect, Locator, Page } from "@playwright/test";

export class NemoroenHomePage {
  static readonly URL = "https://nemoroen.com/";

  readonly brandLink: Locator;
  readonly brandImage: Locator;
  readonly navChips: Locator;
  readonly categoryTabs: Locator;
  readonly themeToggle: Locator;
  readonly feedRoot: Locator;

  constructor(private readonly page: Page) {
    this.brandLink = page.locator("header.site-header a.brand");
    this.brandImage = page.locator("header.site-header img.brand-mark");
    this.navChips = page.locator("header.site-header nav.nav-links a.nav-chip");
    this.categoryTabs = page.locator('.tabs[role="tablist"] button[role="tab"]');
    this.themeToggle = page.locator("button.theme-toggle");
    this.feedRoot = page.locator("#feed-root");
  }

  async goto(): Promise<void> {
    const response = await this.page.goto(NemoroenHomePage.URL, {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await expect(this.brandLink).toBeVisible();
  }

  async waitForFeedLoaded(): Promise<void> {
    await expect(this.feedRoot.locator("a, article, .card, .feature-wide").first()).toBeVisible({
      timeout: 15_000,
    });
  }

  async selectCategoryTab(filter: "all" | "hardware" | "ai" | "cybersecurity" | "space"): Promise<void> {
    const tab = this.page.locator(`button[role="tab"][data-filter="${filter}"]`);
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }

  async toggleTheme(): Promise<{ before: string | null; after: string | null }> {
    const html = this.page.locator("html");
    const before = await html.getAttribute("data-theme");
    await this.themeToggle.click();
    const after = await html.getAttribute("data-theme");
    return { before, after };
  }
}

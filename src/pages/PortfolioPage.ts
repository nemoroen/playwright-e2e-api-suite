import { expect, Locator, Page } from "@playwright/test";

export type SupportedLocale = "en" | "et" | "ru" | "cs";

export class PortfolioPage {
  static readonly URL = "https://devid-derda.pages.dev/";

  readonly heading: Locator;
  readonly navLinks: Locator;
  readonly projectCards: Locator;
  readonly languageButtons: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.locator("main h1");
    this.navLinks = page.locator("header .nav-links a");
    this.projectCards = page.locator("#work article");
    this.languageButtons = page.locator("header .lang button[data-lang]");
  }

  async goto(): Promise<void> {
    const response = await this.page.goto(PortfolioPage.URL, {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await expect(this.heading).toBeVisible();
  }

  async switchLanguage(locale: SupportedLocale): Promise<void> {
    const button = this.page.locator(`header .lang button[data-lang="${locale}"]`);
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(this.page.locator("html")).toHaveAttribute("lang", locale);
  }

  async getSectionHeadingText(): Promise<string> {
    const text = await this.page.locator("#work h2").first().textContent();
    return (text ?? "").trim();
  }
}

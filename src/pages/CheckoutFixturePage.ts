import { expect, Locator, Page } from "@playwright/test";

export class CheckoutFixturePage {
  readonly loginEmail: Locator;
  readonly loginPassword: Locator;
  readonly loginSubmit: Locator;
  readonly authError: Locator;

  readonly checkoutSection: Locator;
  readonly sessionBanner: Locator;
  readonly customerName: Locator;
  readonly customerEmail: Locator;
  readonly planSelect: Locator;
  readonly seatQuantity: Locator;
  readonly orderSubmit: Locator;
  readonly retrySubmit: Locator;
  readonly checkoutError: Locator;
  readonly checkoutSuccess: Locator;

  constructor(private readonly page: Page) {
    this.loginEmail = page.getByLabel("Work email");
    this.loginPassword = page.getByLabel("Password");
    this.loginSubmit = page.getByRole("button", { name: "Sign in" });
    this.authError = page.locator("#auth-error");

    this.checkoutSection = page.locator("#checkout-section");
    this.sessionBanner = page.locator("#session-banner");
    this.customerName = page.getByLabel("Full name");
    this.customerEmail = page.getByLabel("Receipt email");
    this.planSelect = page.getByLabel("Plan");
    this.seatQuantity = page.getByLabel("Seats");
    this.orderSubmit = page.getByRole("button", { name: "Place order" });
    this.retrySubmit = page.getByRole("button", { name: "Retry submission" });
    this.checkoutError = page.locator("#checkout-error");
    this.checkoutSuccess = page.locator("#checkout-success");
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await expect(this.page.getByRole("heading", { name: "Subscription Checkout" })).toBeVisible();
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.loginEmail.fill(email);
    await this.loginPassword.fill(password);
    await this.loginSubmit.click();
  }

  async fillOrder(opts: {
    customerName: string;
    email?: string;
    plan?: "starter" | "pro" | "team";
    quantity?: number;
  }): Promise<void> {
    await this.customerName.fill(opts.customerName);
    if (opts.email !== undefined) {
      await this.customerEmail.fill(opts.email);
    }
    if (opts.plan) {
      await this.planSelect.selectOption(opts.plan);
    }
    if (opts.quantity !== undefined) {
      await this.seatQuantity.fill(String(opts.quantity));
    }
  }
}

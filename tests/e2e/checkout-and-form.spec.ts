import { expect, test } from "@playwright/test";
import { CheckoutFixturePage } from "../../src/pages/CheckoutFixturePage";

test.describe("Deterministic Checkout & Network Fault-Injection E2E Suite", () => {
  test("rejects invalid login, accepts valid credentials, and enforces accessible ARIA validation", async ({
    page,
  }) => {
    const checkout = new CheckoutFixturePage(page);
    await checkout.goto();

    // Negative auth case
    await checkout.signIn("qa@example.com", "wrong-password");
    await expect(checkout.authError).toBeVisible();
    await expect(checkout.authError).toHaveAttribute("role", "alert");
    await expect(checkout.authError).toContainText("Invalid credentials");

    // Valid auth case
    await checkout.signIn("qa@example.com", "SecurePass!2026");
    await expect(checkout.checkoutSection).toBeVisible();
    await expect(checkout.sessionBanner).toContainText("qa@example.com");

    // Client-side validation & ARIA state checks
    await checkout.fillOrder({ customerName: "", quantity: 2 });
    await checkout.orderSubmit.click();
    await expect(checkout.customerName).toHaveAttribute("aria-invalid", "true");
    await expect(checkout.checkoutError).toContainText("Full name is required.");

    await checkout.fillOrder({ customerName: "Devid Derda", quantity: 15 });
    await checkout.orderSubmit.click();
    await expect(checkout.seatQuantity).toHaveAttribute("aria-invalid", "true");
    await expect(checkout.checkoutError).toContainText("Seats must be between 1 and 10.");
  });

  test("recovers gracefully from an injected HTTP 503 outage via page.route() and completes idempotent retry", async ({
    page,
  }) => {
    const checkout = new CheckoutFixturePage(page);
    await checkout.goto();
    await checkout.signIn("qa@example.com", "SecurePass!2026");
    await expect(checkout.checkoutSection).toBeVisible();

    let attempts = 0;
    await page.route("**/api/orders", async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Service Unavailable" }),
        });
        return;
      }
      await route.continue();
    });

    await checkout.fillOrder({
      customerName: "Devid Derda",
      plan: "team",
      quantity: 2,
    });
    await checkout.orderSubmit.click();

    // Verify graceful degradation & retry affordance
    await expect(checkout.checkoutError).toBeVisible();
    await expect(checkout.checkoutError).toContainText("HTTP 503");
    await expect(checkout.retrySubmit).toBeVisible();

    // Retry succeeds on second attempt with the same Idempotency-Key
    await checkout.retrySubmit.click();
    await expect(checkout.checkoutSuccess).toBeVisible();
    await expect(checkout.checkoutSuccess).toContainText("€258 (team x2)");
    expect(attempts).toBe(2);
  });

  test("prevents duplicate order creation on rapid repeat submission via Idempotency-Key", async ({
    page,
  }) => {
    const checkout = new CheckoutFixturePage(page);
    await checkout.goto();
    await checkout.signIn("qa@example.com", "SecurePass!2026");
    await expect(checkout.checkoutSection).toBeVisible();

    await checkout.fillOrder({
      customerName: "Devid Derda",
      plan: "starter",
      quantity: 4,
    });

    await checkout.orderSubmit.click();
    await expect(checkout.checkoutSuccess).toBeVisible();
    const firstOrderId = await checkout.checkoutSuccess.getAttribute("data-order-id");
    expect(firstOrderId).toMatch(/^ord_[a-f0-9]{8}$/);

    // Second submit with same session Idempotency-Key replays the identical order
    await checkout.orderSubmit.click();
    await expect(checkout.checkoutSuccess).toBeVisible();
    const secondOrderId = await checkout.checkoutSuccess.getAttribute("data-order-id");
    expect(secondOrderId).toBe(firstOrderId);
  });
});

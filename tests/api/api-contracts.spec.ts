import { expect, test } from "@playwright/test";
import { EdgeProbeClient } from "../../src/api/EdgeProbeClient";
import { PublicApiClient } from "../../src/api/PublicApiClient";

test.describe("REST API Contract, Security Headers & Negative Edge-Case Suite", () => {
  test("validates live /api/articles JSON schema, pagination limit, and category filter", async ({
    request,
  }) => {
    const api = new PublicApiClient(request);

    const { response, data } = await api.getNemoroenArticles({ limit: 5 });
    expect(data.items.length).toBeLessThanOrEqual(5);
    expect(response.headers()["cache-control"]).toContain("public");
    expect(response.headers()["access-control-allow-origin"]).toBe("*");

    const cybersecurity = await api.getNemoroenArticles({ category: "cybersecurity", limit: 3 });
    expect(cybersecurity.data.items.length).toBeLessThanOrEqual(3);
    for (const item of cybersecurity.data.items) {
      expect(item.category).toBe("cybersecurity");
    }
  });

  test("validates PWA webmanifest JSON schema and content type", async ({ request }) => {
    const api = new PublicApiClient(request);
    const { response, data } = await api.getNemoroenManifest();

    expect(data.name).toBe("Nemoroen");
    expect(response.headers()["content-type"]).toContain("manifest+json");
  });

  test("enforces edge security headers and response-time SLA on production origins", async ({
    request,
  }) => {
    const probe = new EdgeProbeClient(request);

    const portfolio = await probe.getTimed("https://devid-derda.pages.dev/");
    expect(portfolio.response.status()).toBe(200);
    expect(portfolio.durationMs, "Portfolio TTFB budget (< 5000ms)").toBeLessThan(5_000);
    const pHeaders = portfolio.response.headers();
    expect(pHeaders["x-content-type-options"]).toBe("nosniff");
    expect(pHeaders["x-frame-options"]).toBe("DENY");
    expect(pHeaders["strict-transport-security"]).toContain("max-age=");
    expect(pHeaders["content-security-policy"]).toContain("default-src 'self'");

    const nemoroen = await probe.getTimed("https://nemoroen.com/");
    expect(nemoroen.response.status()).toBe(200);
    expect(nemoroen.durationMs, "Nemoroen TTFB budget (< 5000ms)").toBeLessThan(5_000);
    expect(nemoroen.response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(nemoroen.response.headers()["x-frame-options"]).toBe("DENY");
  });

  test("returns proper 404 on nonexistent route on nemoroen.com", async ({ request }) => {
    const res = await request.get("https://nemoroen.com/__qa_nonexistent_route_404__");
    expect(res.status()).toBe(404);
  });

  test("validates fixture API health, auth, negative status codes (400/401/404/405/422), and idempotency", async ({
    request,
  }) => {
    const api = new PublicApiClient(request);
    const probe = new EdgeProbeClient(request);

    const health = await api.getFixtureHealth();
    expect(health.status).toBe("ok");

    // 405 Method Not Allowed on GET /api/orders
    const wrongMethod = await request.get("/api/orders");
    expect(wrongMethod.status()).toBe(405);
    expect(wrongMethod.headers()["allow"]).toBe("POST");

    // 401 Unauthorized when calling /api/orders without Bearer token
    const unauth = await probe.sendMethod("POST", "/api/orders", {
      customerName: "Devid",
      email: "qa@example.com",
      plan: "pro",
      quantity: 1,
    });
    expect(unauth.status()).toBe(401);

    // 400 Bad Request on missing login fields & 401 on wrong password
    const missingFields = await api.loginFixture("", "");
    expect(missingFields.status()).toBe(400);
    const badCreds = await api.loginFixture("qa@example.com", "wrong-password");
    expect(badCreds.status()).toBe(401);

    // Valid login + 422 validation error on out-of-range seats
    const session = await api.loginFixtureValid();
    const invalidOrder = await api.createFixtureOrder(session.token, "idem-invalid-1", {
      customerName: "Devid Derda",
      email: "invalid-email",
      plan: "pro",
      quantity: 99,
    });
    expect(invalidOrder.response.status()).toBe(422);

    // 201 Created + Idempotent Replay (200 with same orderId)
    const idempotencyKey = `idem-contract-${Date.now()}`;
    const first = await api.createFixtureOrder(session.token, idempotencyKey, {
      customerName: "Devid Derda",
      email: "qa@example.com",
      plan: "pro",
      quantity: 3,
    });
    expect(first.response.status()).toBe(201);
    const createdOrder = await first.parseOrder();
    expect(createdOrder.totalEur).toBe(147);
    expect(createdOrder.idempotentReplay).toBe(false);

    const replay = await api.createFixtureOrder(session.token, idempotencyKey, {
      customerName: "Devid Derda",
      email: "qa@example.com",
      plan: "pro",
      quantity: 3,
    });
    expect(replay.response.status()).toBe(200);
    const replayedOrder = await replay.parseOrder();
    expect(replayedOrder.orderId).toBe(createdOrder.orderId);
    expect(replayedOrder.idempotentReplay).toBe(true);

    // 404 Not Found on nonexistent order ID
    const missingOrder = await request.get("/api/orders/ord_00000000", {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(missingOrder.status()).toBe(404);
  });
});

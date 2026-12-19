import { APIRequestContext, expect } from "@playwright/test";
import {
  ArticlesResponseSchema,
  FixtureHealthSchema,
  FixtureLoginSchema,
  FixtureOrderSchema,
  WebManifestSchema,
} from "./schemas";

export class PublicApiClient {
  constructor(private readonly request: APIRequestContext) {}

  async getNemoroenArticles(params: { limit?: number; category?: string } = {}) {
    const search = new URLSearchParams();
    if (params.limit !== undefined) search.set("limit", String(params.limit));
    if (params.category) search.set("category", params.category);
    const qs = search.toString();
    const url = `https://nemoroen.com/api/articles${qs ? `?${qs}` : ""}`;

    const response = await this.request.get(url);
    expect(response.status(), `GET ${url} status`).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/json");
    const json = await response.json();
    return {
      response,
      data: ArticlesResponseSchema.parse(json),
    };
  }

  async getNemoroenManifest() {
    const response = await this.request.get("https://nemoroen.com/manifest.webmanifest");
    expect(response.status()).toBe(200);
    const json = await response.json();
    return {
      response,
      data: WebManifestSchema.parse(json),
    };
  }

  async getFixtureHealth() {
    const response = await this.request.get("/health");
    expect(response.status()).toBe(200);
    const json = await response.json();
    return FixtureHealthSchema.parse(json);
  }

  async loginFixture(email: string, password: string) {
    const response = await this.request.post("/api/auth/login", {
      data: { email, password },
    });
    return response;
  }

  async loginFixtureValid() {
    const response = await this.loginFixture("qa@example.com", "SecurePass!2026");
    expect(response.status()).toBe(200);
    return FixtureLoginSchema.parse(await response.json());
  }

  async createFixtureOrder(
    token: string,
    idempotencyKey: string,
    payload: { customerName: string; email: string; plan: string; quantity: number }
  ) {
    const response = await this.request.post("/api/orders", {
      headers: {
        Authorization: `Bearer ${token}`,
        "Idempotency-Key": idempotencyKey,
      },
      data: payload,
    });
    return {
      response,
      parseOrder: async () => FixtureOrderSchema.parse(await response.json()),
    };
  }
}

import { APIRequestContext, APIResponse } from "@playwright/test";

export interface TimedResponse {
  response: APIResponse;
  durationMs: number;
}

/**
 * Lightweight HTTP probe client for verifying edge security headers,
 * caching policies, status codes, and response-time budgets.
 */
export class EdgeProbeClient {
  constructor(private readonly request: APIRequestContext) {}

  async getTimed(url: string): Promise<TimedResponse> {
    const start = Date.now();
    const response = await this.request.get(url);
    return { response, durationMs: Date.now() - start };
  }

  async sendMethod(
    method: "POST" | "PUT" | "DELETE" | "PATCH",
    url: string,
    data?: Record<string, unknown>,
    headers?: Record<string, string>
  ): Promise<APIResponse> {
    return this.request.fetch(url, {
      method,
      data,
      headers,
    });
  }
}

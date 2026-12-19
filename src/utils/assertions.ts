import { expect, Page } from "@playwright/test";

export interface PageErrorTracker {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  assertClean: () => void;
}

/**
 * Attaches console, uncaught pageerror, and failed first-party network listeners.
 * Optionally filters out external third-party origins so upstream CDN flakiness
 * does not mask regressions in the target application.
 */
export function attachRuntimeGuards(
  page: Page,
  options: { allowedHostnames?: string[] } = {}
): PageErrorTracker {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("response", (res) => {
    if (res.status() < 400) return;
    if (options.allowedHostnames && options.allowedHostnames.length > 0) {
      try {
        const host = new URL(res.url()).hostname;
        if (!options.allowedHostnames.includes(host)) return;
      } catch {
        return;
      }
    }
    failedRequests.push(`${res.status()} ${res.url()}`);
  });

  return {
    consoleErrors,
    pageErrors,
    failedRequests,
    assertClean() {
      expect(pageErrors, "Uncaught page errors").toEqual([]);
      expect(consoleErrors, "Console errors").toEqual([]);
      expect(failedRequests, "Failed first-party HTTP requests").toEqual([]);
    },
  };
}

/**
 * Verifies the document does not overflow horizontally at the active viewport width.
 */
export async function expectNoHorizontalOverflow(page: Page, tolerancePx = 2): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth (${metrics.scrollWidth}px) > clientWidth (${metrics.clientWidth}px)`
  ).toBeLessThanOrEqual(metrics.clientWidth + tolerancePx);
}

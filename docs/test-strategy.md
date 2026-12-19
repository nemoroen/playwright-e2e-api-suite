# QA Test Strategy

## 1. Test Pyramid & Coverage Scope

| Layer | Suite | Execution Target | What It Proves |
| --- | --- | --- | --- |
| **API Contract & Edge** | `tests/api/api-contracts.spec.ts` | Live origins + local fixture API | Zod runtime schema validation, security headers (`CSP`, `HSTS`, `X-Frame-Options`), response-time budgets, `400/401/404/405/422` negative paths, and `Idempotency-Key` replay safety |
| **Deterministic Stateful E2E** | `tests/e2e/checkout-and-form.spec.ts` | Built-in Node fixture app (`webServer`) | Auth token flow, ARIA validation states, `page.route()` 503 fault injection & retry recovery, double-submit protection |
| **Live Production E2E & Responsive** | `tests/e2e/portfolio.spec.ts`, `tests/e2e/nemoroen.spec.ts` | `devid-derda.pages.dev` & `nemoroen.com` (Desktop `1440×900` + Mobile `390×844`) | Zero console/uncaught errors, zero horizontal overflow, i18n locale switching, theme toggles, first-party asset integrity |

## 2. Flake Prevention Policy
- **Zero arbitrary sleeps:** No `waitForTimeout()` calls anywhere; every assertion uses Playwright's auto-waiting web-first matchers.
- **Origin isolation on network guards:** Runtime error listeners scope HTTP error checks to first-party origins so third-party CDN hiccups do not cause false positives.
- **Deterministic fixture server:** Complex stateful flows (auth, 503 fault injection, idempotent orders) run against a zero-dependency local server started automatically by Playwright's `webServer`.
- **Trace-on-first-retry:** CI runs with `retries: 2` and `trace: "on-first-retry"`, capturing full DOM snapshots, network waterfalls, and screenshots on any failure.

## 3. Triage Severity Matrix
- **S1 (Blocker):** Release halted immediately — auth/checkout failure, 5xx spike, or security header regression.
- **S2 (High):** Fix within 24 hours — core navigation, API contract drift, or broken primary workflow.
- **S3 (Medium):** Fix in current sprint — mobile overflow, non-blocking i18n mismatch, or edge validation bug.
- **S4 (Low):** Backlog — minor visual polish or copy inconsistency.

# Playwright E2E & REST API QA Automation Suite

[![Playwright QA Suite](https://github.com/nemoroen/playwright-e2e-api-suite/actions/workflows/ci.yml/badge.svg)](https://github.com/nemoroen/playwright-e2e-api-suite/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E%20%26%20API-2EAD33?logo=playwright&logoColor=white)

A production-grade **TypeScript + Playwright** QA automation framework covering **Desktop & Mobile E2E**, **REST API contract validation with Zod**, **edge security headers**, and **network fault-injection & idempotency testing** against a deterministic local fixture app.

**Live Playwright HTML Report:** [nemoroen.github.io/playwright-e2e-api-suite](https://nemoroen.github.io/playwright-e2e-api-suite/)

## What Is Tested

- **Portfolio E2E & Responsive Layout (`tests/e2e/portfolio.spec.ts`)** — Tests [devid-derda.pages.dev](https://devid-derda.pages.dev/) on Desktop (`1440×900`) and Mobile (`390×844`): zero console/uncaught errors, zero failed first-party requests, zero horizontal overflow, navigation integrity, project showcase cards, and 4-locale (`EN / ET / RU / CS`) i18n switching.
- **Consumer Platform E2E (`tests/e2e/nemoroen.spec.ts`)** — Tests [nemoroen.com](https://nemoroen.com/) on Desktop and Mobile: live feed loading, first-party image integrity, category tab filtering, light/dark theme toggle, and sub-route health (`/games/`, `/apps/`, `/about`).
- **REST API Contracts & Negative Edge Cases (`tests/api/api-contracts.spec.ts`)** — Uses Playwright `APIRequestContext` + **Zod** schemas to validate live JSON payloads, pagination/filtering, PWA webmanifest, response-time SLAs, security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`), `404` handling, `405 Method Not Allowed`, `401 Unauthorized`, `422` validation errors, and `Idempotency-Key` replay safety.
- **Deterministic Checkout & Fault-Injection (`tests/e2e/checkout-and-form.spec.ts`)** — Runs against a zero-dependency Node fixture server (`fixture-app/server.mjs`) started automatically via Playwright `webServer`: auth token flow, accessible ARIA validation (`role="alert"`, `aria-invalid`), `page.route()` HTTP `503` outage simulation + retry recovery, and duplicate-submit prevention.

## Project Structure

```text
playwright-e2e-api-suite/
├── .github/
│   ├── ISSUE_TEMPLATE/bug_report.md   # Structured QA bug report template
│   └── workflows/ci.yml               # Push, PR, & daily scheduled CI + HTML report
├── docs/
│   └── test-strategy.md               # Test pyramid, flake policy, severity matrix
├── fixture-app/
│   └── server.mjs                     # Deterministic local Auth & Checkout fixture API/UI
├── src/
│   ├── api/
│   │   ├── EdgeProbeClient.ts         # Timed HTTP & security-header probe helper
│   │   ├── PublicApiClient.ts         # Typed API client with Zod contract parsing
│   │   └── schemas.ts                 # Zod runtime schemas for live & fixture APIs
│   ├── pages/
│   │   ├── CheckoutFixturePage.ts     # Page Object Model for checkout fixture
│   │   ├── NemoroenHomePage.ts        # Page Object Model for nemoroen.com
│   │   └── PortfolioPage.ts           # Page Object Model for devid-derda.pages.dev
│   └── utils/
│       └── assertions.ts              # Runtime error guards & overflow assertions
├── tests/
│   ├── api/api-contracts.spec.ts      # REST API contract & negative edge-case tests
│   └── e2e/
│       ├── checkout-and-form.spec.ts  # Auth, ARIA validation, 503 fault injection
│       ├── nemoroen.spec.ts           # Live consumer platform E2E (desktop + mobile)
│       └── portfolio.spec.ts          # Live portfolio E2E & i18n (desktop + mobile)
├── playwright.config.ts
├── tsconfig.json
└── package.json
```

## Quick Start (One Command)

```bash
npm ci && npx playwright install chromium && npm test
```

Useful scripts:
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run test:api` — Run REST API contract & security-header suite only
- `npm run test:e2e` — Run desktop & mobile E2E suites
- `npm run report` — Open the interactive Playwright HTML report locally

## CI & Reports

GitHub Actions runs automatically on every push to `main`, every pull request, and daily at `06:00 UTC`, uploading both the **Playwright HTML Report** and **JUnit XML** artifacts and publishing the latest interactive HTML report to [GitHub Pages](https://nemoroen.github.io/playwright-e2e-api-suite/).

## Author

Built by **Devid Derda** — [devid-derda.pages.dev](https://devid-derda.pages.dev/)

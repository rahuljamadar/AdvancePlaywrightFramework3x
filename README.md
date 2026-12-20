# TTACart Playwright Framework (`AdvancePlaywrightFramework3x`)

End-to-end UI test automation for **TTACart**, The Testing Academy's Playwright practice app — <https://app.thetestingacademy.com/playwright/ttacart/>

Built with **Playwright Test + TypeScript**, using the **Page Object Model** and **data-driven (JSON) test data**.

## Tech stack

| Concern | Choice |
| --- | --- |
| Test runner | `@playwright/test` 1.64 |
| Language | TypeScript (strict) |
| Test data | JSON files in `src/testdata` |
| Reporting | Custom TTA HTML reporter (`src/utils/CustomReporter.ts`) |

## Prerequisites

- Node.js 18+
- npm

## Setup

```bash
npm ci
npx playwright install --with-deps
```

## Running the tests

```bash
npm test                 # all configured projects
npm run test:chromium    # chromium only
npm run test:mobile      # mobile-chromium only

npx playwright test tests/cart.spec.ts       # one spec file
npx playwright test -g "sorts the products"  # one test by title
npx playwright test tests/web-mobile/mobile.spec.ts --project=mobile-chromium
```

Browsers run **headed** locally and **headless** when `CI` is set. Only the `chromium` project is enabled — `firefox` and `webkit` are commented out in `playwright.config.ts`.

## Project structure

```
src/
  pages/       Page objects - LoginPage, InventoryPage, CartPage
  fixtures/    step-screenshot.fixture.ts - extended `test` plus a `step` helper
  testdata/    JSON test data - login, inventory, cart
  utils/       CustomReporter - generates the TTA HTML report
tests/
  login.spec.ts       4 scenarios (data-driven)
  inventory.spec.ts   7 tests
  cart.spec.ts        8 tests (data-driven)
  web-mobile/
    mobile.spec.ts    mobile login and cart workflows
```

## Conventions

- **Page Object Model** — locators and actions live in `src/pages`; specs contain no selectors of their own.
- **Data-driven tests** — scenarios are iterated from JSON in `src/testdata`, so adding a case usually means adding data rather than code.
- **Stable locators** — TTACart exposes a `data-test` attribute on every element, and `testIdAttribute: 'data-test'` is set in `playwright.config.ts`, so specs resolve elements with `getByTestId`.

## Test credentials

The app is a public practice site. Valid credentials are kept in `src/testdata/login.json`:

- username: `standard_user`
- password: `tta_secret`

## Reporting

Running the suite produces a self-contained HTML report:

```
tta-report/report_<timestamp>.html   # this run
tta-report/index.html                # redirects to the latest run
tta-report/history.html              # previous runs
```

The report shows per-test status, every test step with console output, screenshots, video and trace. It opens automatically at the end of a local run — set `OPEN_CUSTOM_REPORT=false` to suppress that.

### Test artefacts

Capture is configured in `playwright.config.ts`:

- `screenshot: 'only-on-failure'`
- `video: 'retain-on-failure'`
- `trace: 'on-first-retry'`

On top of that, `src/fixtures/step-screenshot.fixture.ts` attaches a screenshot at the end of **every** `test.step`, so the report includes a walkthrough of each step. Specs import `test` from that fixture and call the `step` helper instead of `test.step`.

## LLM gateway

`src/AI/LLMGateway.ts` provides one JSON-generation interface for OpenAI, Anthropic
Claude, Groq, OpenRouter, and DeepSeek. Configure `LLM_PROVIDER`, `LLM_MODEL`, and
the matching provider API key in `.env` (see `.env.example`), then use it from
TypeScript:

```ts
import { LLMGateway } from './AI/LLMGateway';

const llm = LLMGateway.fromEnv();
const result = await llm.generateJson<{ summary: string }>(
  'Summarize the test run as JSON with a summary field.',
);
```

`generateJson<T>()` returns the parsed JSON value and throws if the provider fails
or its output is not valid JSON. API availability, model access, pricing, and free
usage limits depend on each provider and account; a configured API key does not
guarantee that a model is free.

New AI agents should use `src/AI/AgentFactory.ts` with a prompt file and an Ajv
output schema. The three agent definitions live under `src/AI/agents` for
checkout data generation, failure RCA, and flaky-test analysis. See
[docs/ai-agents-and-report.md](./docs/ai-agents-and-report.md) for the report
behavior and deliberate failure demo.

The checkout E2E journey uses this gateway to generate synthetic customer details,
so it requires `LLM_PROVIDER`, `LLM_MODEL`, and the matching API key. For DeepSeek,
set `LLM_PROVIDER=deepseek`, `LLM_MODEL=deepseek-chat`, and `DEEPSEEK_API_KEY`.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `TEST_ENV` | `UAT` | Environment label shown in the report |
| `TEST_AUTHOR` | `TTA-QA` | Author column in the report |
| `OPEN_CUSTOM_REPORT` | *(opens)* | Set to `false` to stop the report opening |
| `CI` | *(unset)* | Headless, retries and a single worker when set |

A local `.env` is git-ignored and loaded by `playwright.config.ts`.

## Continuous integration

`.github/workflows/playwright.yml` runs the suite on pushes and pull requests to `main`.

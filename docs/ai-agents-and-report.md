# AI agents and custom report

The framework uses the provider-agnostic `LLMGateway` for JSON generation and
`createAgent` to pair a prompt filename with a system instruction, temperature,
and Ajv output schema. The agents live under `src/AI/agents`:
`dataGenerationAgent.ts`, `rcaAgent.ts`, `flakyTestAgent.ts`, and
`selfHealAgent.ts`.

## Data generation agent

`dataGenerationAgent` runs the checkout-customer prompt and validates the
generated name and postal code. Call `checkoutCustomer` with Playwright
`testInfo` to attach the generated JSON as `ai-data`; the custom report collects
the attachment in its **AI Data** tab, including on failed tests.

## Failure RCA agent

The custom reporter analyzes failed and timed-out tests using the failure RCA
prompt and schema. A successful response appears in **AI Verdict**, with
severity, priority, root cause, and suggested fixes. Every failed test gets an
entry there; when the provider is missing or fails, a labeled heuristic verdict
is used instead of omitting the test.

The analysis context includes the test title, source location, error message, and
stack trace. Configure only a provider you trust with this test output.

## Flaky test analyzer

The reporter saves the last two runs' test statuses in
`tta-report/build-history.json`. On subsequent runs it compares matching test
names and identifies status changes as flaky. The **Flaky** tab shows the
comparison and counts even without an LLM; when configured, the flaky agent
also adds an evidence-based summary. If the provider is unavailable, the agent
shows a labeled deterministic summary. The first run explains that another run
is needed for comparison.

## Locator self-healer

The page-object test fixture detects locator-related failures, captures a
screenshot and a sanitized page-structure snapshot, and passes the failure and
snapshot to `selfHealAgent`. Candidate CSS locators are checked against the
live page before they are attached for the custom report's **Self-Heal** tab.
Suggestions are report-only; the test code is never rewritten. The prompt is
`src/AI/prompts/self-heal-locator.md`.

`tests/e2e/e2e-checkout-self-heal.spec.ts` demonstrates this flow with a mocked
gateway, so it does not send page data to an external provider.

## Demonstration test

`tests/e2e/e2e-checkout-failure.spec.ts` completes the checkout flow and then
deliberately expects an incorrect total. It uses a mocked gateway response for
the checkout-data agent so the report demo does not need provider credentials.
Run it by itself to create a custom report containing one failed test, its
generated data, and an AI Verdict card. Playwright treats the assertion failure
as expected, so the demo remains visible in the custom report without making
the suite fail. A real RCA is generated when the LLM provider is configured;
otherwise the report shows a labeled heuristic verdict. The regular checkout
journey attaches generated customer data through the shared mocked gateway so
the suite does not require external LLM credentials:

```powershell
$env:OPEN_CUSTOM_REPORT = 'false'
npx playwright test tests/e2e/e2e-checkout-failure.spec.ts
```

The generated report is written under `tta-report/`.

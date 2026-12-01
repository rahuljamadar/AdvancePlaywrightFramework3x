# Framework Patterns

- Use `src/fixtures/` for Playwright fixtures and import the project fixture in tests that need its extensions.
- Use `ApiHelper` for API calls so request behavior, retry handling, and safe logging stay consistent.
- Keep API endpoint paths and shared API types in `src/api/`.
- Keep page interactions in page objects under `src/pages/`; tests should describe user workflows and assertions.
- Prefer Playwright's per-test fixtures for isolated state. Share mutable state only when a workflow is deliberately serial.
- Use existing environment helpers for required configuration and avoid hard-coding credentials or environment-specific URLs.
- Preserve the project's established formatting and naming conventions when editing nearby code.

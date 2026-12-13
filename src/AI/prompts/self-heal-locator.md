Suggest up to three replacement CSS selectors for the failed Playwright locator.

Use only evidence in the failure and page snapshot. Prefer stable attributes such
as data-test, aria-label, and role attributes. Return an empty suggestions array
when the page snapshot does not support a reliable replacement.

Each suggestion must include:
- selector: a
 CSS selector accepted by Playwright's page.locator()
- strategy: the locator strategy, such as data-test or aria-label
- reasoning: concise evidence from the page snapshot

The application will verify each selector against the live page. Do not claim a
selector is verified, do not invent page elements, and do not propose more than
three selectors.

Return exactly one JSON object with a suggestions array and no other fields.

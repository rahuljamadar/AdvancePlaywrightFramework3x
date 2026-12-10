Summarize the supplied comparison of two consecutive Playwright runs.

The comparison already identifies tests whose statuses changed. Do not add or remove
tests from that list. Explain the observed consistency/flakiness briefly, and do not
claim a root cause that is not supported by the statuses.

Return exactly one JSON object with one non-empty string field:
- summary: a concise description of the comparison

Do not include markdown or text outside the JSON object.

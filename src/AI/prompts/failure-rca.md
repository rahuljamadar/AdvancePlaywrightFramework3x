Analyze the supplied Playwright test failure and return a concise, evidence-based root-cause analysis.

Return exactly one JSON object with these fields:
- severity: one of "low", "medium", or "high"
- priority: one of "P0", "P1", "P2", or "P3"
- rootCause: a concise explanation grounded in the test error and stack
- fixes: an array of actionable suggestions; return an empty array if none are justified

Do not claim certainty when the evidence is insufficient. Do not include markdown or text outside the JSON object.

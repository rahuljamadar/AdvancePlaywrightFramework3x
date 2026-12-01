# Avoiding AI-Generated Slop

Treat generated code as a draft, not as evidence that the problem is solved.
Before keeping a change:

- Confirm the requirement and inspect the existing implementation patterns.
- Keep only code that directly supports the requested behavior.
- Remove speculative fallbacks, duplicate helpers, unused types, and redundant comments.
- Prefer explicit errors over swallowed exceptions or success-shaped defaults.
- Check that names and abstractions describe actual responsibilities.
- Run the smallest relevant test, lint, or type-check command and report its result accurately.

Do not claim behavior is verified when it has only been reasoned about or test
collection succeeded.

# Avoiding Overengineering

- Make the smallest change that fully addresses the request.
- Reuse existing helpers, fixtures, and framework conventions before adding new ones.
- Do not add a dependency, abstraction, configuration option, or generic utility without a concrete need.
- Avoid unrelated refactors and changes to neighboring behavior.
- Keep APIs and types no broader than their actual use.
- If multiple approaches work, prefer the clearest approach with the fewest moving parts.
- Add tests for changed behavior and important edge cases, not for trivial implementation details.

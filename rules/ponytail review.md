# Ponytail Review Checklist

Use this checklist when reviewing a change:

1. **Purpose:** Does the change meet the request and avoid unrelated scope?
2. **Behavior:** Are success, failure, and relevant edge cases handled explicitly?
3. **Consistency:** Does it follow existing framework patterns and preserve public behavior?
4. **Safety:** Are secrets, user data, and external side effects handled appropriately?
5. **Verification:** Do focused tests, lint, and type checks pass where applicable?
6. **Clarity:** Can unnecessary code, indirection, or comments be removed?

Report actionable findings with the affected file and the reason the behavior
is incorrect or risky. Distinguish confirmed defects from suggestions.

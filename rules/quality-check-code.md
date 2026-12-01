# Code Quality Checks

Run the basic ESLint checks with:

```sh
npm run lint
```

The ESLint configuration checks TypeScript files for:

- Loose equality comparisons (`eqeqeq`)
- Constant conditions (`no-constant-condition`)
- Debugger statements (`no-debugger`)
- Unreachable code (`no-unreachable`)
- Focused Playwright tests (`playwright/no-focused-test`)
- Skipped Playwright tests (reported as a warning)

Generated reports, test results, and installed dependencies are excluded.
These checks are a lightweight baseline, not a substitute for the TypeScript
compiler or a full code review. Type-check the project separately with:

```sh
npx tsc --noEmit
```

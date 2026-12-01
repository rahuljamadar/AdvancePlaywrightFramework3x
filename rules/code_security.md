# Code Security Checks

- Never commit credentials, tokens, private keys, or populated environment files. Use environment variables and keep `.env` local.
- Do not log passwords, authorization headers, tokens, or other sensitive values. Use the existing API helper's redaction behavior.
- Keep authentication checks explicit in API tests; cover unauthenticated and invalid-credential cases where relevant.
- Validate external input at the boundary and avoid constructing commands, queries, or URLs from untrusted input without appropriate validation.
- Avoid broad exception catches, silent failure, and permissive defaults that conceal security-relevant errors.
- Keep dependencies current through the project's normal review process; inspect security advisories before upgrades.
- Treat linting and automated tests as useful checks, not as proof that code is secure.

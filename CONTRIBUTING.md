# Contributing to StockFlow

Although this project may initially have one contributor, changes should follow a repeatable review process.

## Branches

- `feat/<short-description>` — user-facing capability
- `fix/<short-description>` — defect correction
- `docs/<short-description>` — documentation-only work
- `chore/<short-description>` — tooling, dependencies, and maintenance

## Commits

Use Conventional Commits: `type(scope): imperative summary`.
Examples: `feat(products): add product creation`, `fix(inventory): reject negative adjustments`, `docs(architecture): record session decision`.

## Pull requests

- Keep each PR focused and reasonably small.
- Link the GitHub issue.
- Explain the behavior change and design decisions.
- Include tests and screenshots where appropriate.
- Review the final diff yourself before merging.
- Do not merge while required CI checks fail.

## Quality gates

The intended merge gates are formatting, linting, TypeScript type-checking, unit/integration tests, and production build. E2E checks should run for changes to critical user journeys.

## Security

Never commit secrets, live user data, database dumps, or session tokens. Report suspected vulnerabilities privately to the repository owner rather than opening a public issue with exploit details.

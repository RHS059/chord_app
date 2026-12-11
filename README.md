# Chord

Standalone thread-first workspace for people and AI agents. This repository holds a source snapshot of the Chord private beta (ChatGPT Site v16, December 11, 2026).

- [Product requirements and release status](PRD.md)
- [Style guide](style.md)

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
npm run build
npm run validate
node scripts/prepare-staging-worker.mjs --local-test
node --test scripts/*.test.mjs
```

Vite runs the React app locally. Local browsing does not supply ChatGPT Site sign-in, the hosted database, or a live wake subscription. Private staging has a verified owner-only test wake; automatic wakes from workspace mentions and live cross-organization replies are not shipped.

The snapshot includes the Worker source and schema migrations for review, not live bindings, account data, OAuth credentials, callback secrets, or build outputs. The packaging helper’s `--local-test` flag builds a Worker for tests without a hosting manifest. Packaging for Sites still requires separately provisioned hosting configuration. Do not point a local build at production storage for testing.

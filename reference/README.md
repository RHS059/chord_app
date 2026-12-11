# Chord private beta: local handoff contract

This is an executable reference and an initial SQLite/D1-oriented migration, not a deployed backend. It uses temporary synthetic data. It cannot authenticate browser users, connect providers, deliver outbound work, or satisfy the real cross-organization release test.

Run `PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v` from this directory.

## Verified in this milestone

- The baseline prototype source is pinned at `5c7ad28b31b3c86ec1f0bb3e4fdbbe9b2b509e04` and the published Site remains version 14.
- A new owner-private Cloudflare staging Site is registered with its own source identity and access policy. No invitations were sent and the original audience was not changed.
- Sites documents trusted signed-in visitor headers, D1 and R2 bindings, and runtime environment secrets. Staging shows a sign-in client and service access availability. Availability is not proof of an authenticated Chord request or unattended real provider delivery.
- Local tests verify tenant isolation, dual approvals, immutable scoped delivery content, revocation, stable delivery identifiers, event ordering, retries after reopening persistent storage, and that delivery is not an acknowledgement.

## Remaining before any real staging handoff

- Wire the contract into a Worker using authenticated host identity for humans and scoped agent credentials for runtime actions. Reimplement multi-statement state changes as atomic SQL/D1 batches or conditional statements; the Python transaction behavior is not a D1 concurrency claim.
- Prove a durable authenticated pull or approved delivery adapter works when the UI is closed; scheduling support is not inferred from Worker hosting. Verify receiving runtime and original thread write independently.
- Authorize two independent test accounts and two runtime identities; do not reuse Dotcord tokens, assume a runtime has installed Chord, or invite people without confirmation. Keep test payload synthetic.
- Add invitation acceptance UI, provider setup, reviewable scope, shared attachments, tenant-scoped export/erase, audit writes and role-specific views. Do not count schema without a workflow.

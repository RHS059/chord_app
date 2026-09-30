# Focused final rereview: 23ea7db

Exact reviewed head: `23ea7dbf137dd2d7f9036b2044c67321e3f4da58`, [rust_duty PR #1](https://github.com/RHS059/rust_duty/pull/1), 2026-09-30. Read-only follow-up focused on closing prior findings; no implementation edits or external posting.

## Review outcome

**All previously identified source defects are addressed. No new material blocker was found in this focused rereview.** This supersedes the earlier reports' open defect list; the broader disclosed prototype limits remain.

- **Reset/held-action safety:** reset still clears the intent latch and clock, suppresses the current-frame edges, and requires trigger release before firing resumes: [main.rs:628–636](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/main.rs#L628-L636), [control.rs:26–59](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/control.rs#L26-L59)
- **Invalid sprint reload cancellation:** predicate requires actual standing and now excludes jump intent, covering both the blocked-ceiling and W+Shift+Space reproductions: [sim.rs:471–486](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/sim.rs#L471-L486)
- **Native clock/test mismatch:** production now obtains f64 elapsed time and consumes the same FixedClock used by the endpoint regressions: [main.rs:567–570](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/main.rs#L567-L570), [732–740](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/main.rs#L732-L740), [clock.rs:6–86](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/clock.rs#L6-L86). Tests cover eight rates30–240FPS, exact/f32-rounded deltas, ten-second endpoints, hitch budget and clear
- **Steep ramp solidity:** vertical collision now applies to steep ramps; non-walkable contact projects velocity downhill rather than dropping collision: [sim.rs:790–810](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/sim.rs#L790-L810)
- **Walk-off ledge momentum:** grounded-to-air transitions refresh the air-speed cap from current horizontal speed: [sim.rs:814–816](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/sim.rs#L814-L816)
- **Combined recoil/pitch crossing zenith:** the combined direction is clamped below vertical without overwriting raw player look: [sim.rs:250–254](https://github.com/RHS059/rust_duty/blob/23ea7dbf137dd2d7f9036b2044c67321e3f4da58/src/sim.rs#L250-L254)

The additional exact step-height, box/ramp muzzle obstruction and10,000-sample narrow-cone moment regressions are present. The new dependency notice bundle also includes the embedded ProggyClean font and is included in both binary upload configurations. This inspection is not a formal license/provenance certification or full distribution goodness-of-fit test.

## Verification evidence and limits

Independently read the exact commit diff, relevant final source, and Linux CI job logs. Linux CI reports **37 library +29 weapon-contract tests passing**, including the new closure regressions; formatting, strict Clippy, release build and artifact upload passed. Workflow: [36763740856](https://github.com/RHS059/rust_duty/actions/runs/36763740856).

Aella reports release-mode tests passing locally. This reviewer did not rerun Rust or launch the new native app; no compiler is installed in the review environment. The CI workflow runs debug tests and a release build, so these checked logs alone do not establish release-mode test execution. No Windows/macOS gameplay, physical audio/mouse calibration, universal OS focus-loss coverage, or retail/clean-room equivalence is claimed.

CI status at19:13 UTC: **completed/success** for both Windows and Linux on exact23ea7db. Both jobs passed formatting, strict Clippy, tests, release build and artifact upload. Both job logs independently confirm37+29 passing tests. The uploaded Windows and Linux artifacts have the same exact head SHA.

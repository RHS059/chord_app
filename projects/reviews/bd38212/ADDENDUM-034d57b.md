# Review addendum: 034d57b

Read-only follow-up, 2026-09-30, exact commit `034d57bc918bc3fff1a33b2a6182408fd6a3ed25` on PR #1. This supersedes the original report's first two specific reproductions at bd38212. Remaining findings below refer to the new commit. Verification is source inspection, not local Rust execution.

## Original findings resolved

1. **Reset-held-fire and pending-action defect: resolved in code.** [main.rs:625–629](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/main.rs#L625-L629) now clears the IntentLatch and accumulator and treats reset as a just-resumed frame. [control.rs:26–59](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/control.rs#L26-L59) clears pending jump/reload/fire and disarms firing until release; main suppresses new edges on that same frame. Regression [control.rs:82–95](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/control.rs#L82-L95) covers clear while held, no stale action, release, and repress. The original F2 reproduction is no longer a current finding.

2. **Blocked-stance tactical-reload cancellation: resolved in code.** [sim.rs:468–479](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L468-L479) now requires actual !crouched and !prone before a sprint request can cancel reload. The newly added `blocked_standing_cannot_cancel_tactical_reload` regression runs the original crouch-tunnel scenario and asserts reload remains active. The original low-ceiling reproduction is no longer a current finding.

The additional short-click IntentLatch is wired into each consumed simulation step ([main.rs:729–736](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/main.rs#L729-L736)); new tests cover short-click retention, held trigger, reset, and resume click. This improves native adapter coverage. It does not change the native clock issue below.

## Original findings still present

- **Native clock mismatch:** [main.rs:729–736](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/main.rs#L729-L736) still uses the same f32 accumulator operations, while render replay tests use f64 plus epsilon. The executed arithmetic reproduction remains applicable: 10s at 144 FPS leaves1199 consumed ticks versus1200 at30/60 FPS. This is a one-step endpoint residual, not a demonstrated progressive speed drift
- **Airborne steep-ramp penetration:** [sim.rs:786–798](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L786-L798) still excludes slope>1.0001 from vertical collision. The existing50° fixture remains non-solid to falling players
- **Stale air-speed cap after leaving a ledge:** cap initialization remains jump-only at [sim.rs:669–673](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L669-L673); it is applied on every airborne update at [707–709](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L707-L709). The original sprint-edge reproduction remains applicable

The original additional pitch-plus-recoil/zenith check is also unchanged; no new native visual evidence was collected.

## Related reload eligibility variant remains

The original report noted that the cancellation predicate also omits the jump exclusion. That was not changed. At [sim.rs:468–479](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L468-L479), a standing, grounded player with an active tactical reload can press W+Shift+Space. The predicate cancels the reload; actual sprint at [616–626](https://github.com/RHS059/rust_duty/blob/034d57bc918bc3fff1a33b2a6182408fd6a3ed25/src/sim.rs#L616-L626) then rejects jumping, and the player launches instead. This is a separate invalid-sprint variant; it does not invalidate the low-ceiling fix.

Minimal public-API reproduction: create default Simulation/Settings, set ammo=7, update once with reload=true, then update with movement=(0,1), sprint=true, jump=true. Assert !sprinting and reload_left>0. Current code leaves reload_left=0. A prepared regression is in `review_reload_jump_variant.rs`; it has not been compiled in this environment.

## Verification status

Fetched the exact commit into an isolated read-only review checkout, inspected the full diff and relevant new source, and confirmed production files remain unchanged. No review test was installed in the implementation tree or executed here. Aella reports56 tests and local fmt/strict Clippy passing; the diff adds four latch tests plus one blocked-stance test to the previous51.

At18:59 UTC, GitHub reports [run36762255721](https://github.com/RHS059/rust_duty/actions/runs/36762255721) **in progress**, with no conclusion. The earlier successful bd38212 CI is not evidence that this newer commit's CI has passed.

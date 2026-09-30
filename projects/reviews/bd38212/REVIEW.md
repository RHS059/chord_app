# Independent review: Vector Range, PR #1

> Update: the first two specific reproductions below are resolved in newer commit 034d57bc918bc3fff1a33b2a6182408fd6a3ed25. This report remains the record for bd38212. See ADDENDUM-034d57b.md for exact current findings and verification status.

Reviewed 2026-09-30, exact head `bd38212c092773348d05620138e86b62c3bd0e84` on `aella/rust-fps-prototype`.

Scope: read-only behavioral, test, and provenance review against the supplied standalone Rust FPS behavioral specification. No production edits, external comments, merges, or deployments were made by this reviewer. The isolated checkout is clean.

## Result

The original primitive range has a substantial deterministic weapon test suite, clear provenance boundaries, and passing Linux/Windows CI. Do not call the broader behavioral checklist complete yet. Five actionable defects follow, plus an additional camera-limit check. They are source-inspected findings with prepared public-API regressions; no Rust compiler is installed in this review environment. Only the floating-point arithmetic reproduction was independently executed here.

## Actionable findings

### 1. P2: Reset keeps held fire and pending actions alive

Source: [src/main.rs:629–635](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/main.rs#L629-L635), interacting with [input sampling:680–733](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/main.rs#L680-L733).

F2 replaces the simulation and clears traces/impacts, but does not clear `pending_jump`, `pending_reload`, `accumulator`, or the already-armed fire input. The same frame samples held LMB and can fire from the fresh inventory immediately. Pending actions collected on a render frame without a simulation tick also survive the reset. Pause/resume already has some of the required disarming logic; reset bypasses it.

Reproduce in the native app: start firing, keep LMB down, press F2. The spawn inventory is immediately consumed again without a fresh press. At high render FPS, queue R or Space on a no-tick frame then reset before the next tick; the old pending edge can enter the new simulation.

Expected: reset clears held-action/pending intent and starts at the known 30/90 spawn state until appropriate fresh input. This is the explicit units/timing contract, not a complaint that direct `Simulation::reset()` fails to restore fields. A native input-adapter regression is needed; simulation-only reset tests cannot cover this.

### 2. P2: An impossible sprint cancels a tactical reload under a low ceiling

Source: [src/sim.rs:468–480](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L468-L480), versus actual sprint eligibility at [614–624](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L614-L624).

The pre-movement `can_sprint` predicate checks input.crouch/input.prone, but not actual stance or the ability to stand. Start a tactical reload while crouched inside the existing tunnel at (10,0,-4); release the crouch key and hold W+Shift. The reload is canceled, then the stance clearance check correctly refuses standing and actual sprint remains false. The same predicate also omits the jump exclusion used by actual sprint eligibility.

Expected: only an otherwise valid sprint request may cancel a tactical reload. An invalid blocked-standing request must preserve it. Repro: `blocked_stand_up_does_not_cancel_tactical_reload` in the accompanying test file.

### 3. P2: Render independence tests do not exercise the native clock

Source: native [src/main.rs:726–729](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/main.rs#L726-L729), versus the f64-plus-epsilon fixture at [src/sim.rs:1193–1210](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L1193-L1210) and the integration-test replay fixture.

The application accumulates and subtracts f32 frame times without an epsilon. Both passing replay fixtures instead use an f64 accumulator, an exact f64 1/120 step, and an epsilon. An independent NumPy IEEE-f32 reproduction of the application loop over ten seconds gives:

- 30 FPS: 1200 ticks
- 60 FPS: 1200 ticks
- 144 FPS: 1199 ticks, residual about 0.008333333 seconds

This is a one-tick boundary/residual discrepancy, not evidence of progressively diverging game speed. At settled forward speed, one tick is approximately 1.583 reference units, beyond M05's 0.5-unit cross-render-rate position tolerance if final authoritative state is compared at the same wall-clock endpoint. The renderer currently displays the latest state without interpolation, so it also exposes the residual visually.

Expected: test the same clock implementation used by the native app, define the authoritative endpoint convention, and distinguish fractional presentation interpolation from consumed simulation ticks. Using f64 alone while continuing to subtract the f32 approximation of FIXED_DT does not necessarily solve the boundary. Repros: `native_f32_accumulator_matches_30_60_144_fps_after_ten_seconds` and the separately executed `native_accumulator_repro.py`.

### 4. P2: Airborne players fall through the solid 50-degree ramp

Source: [src/sim.rs:784–796](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L784-L796).

Vertical ramp collision is conditional on `ramp.slope() <= 1.0001`. That makes the 50-degree fixture non-solid for falling players. Horizontal rejection at 739–763 only restores x/z and does not repair vertical penetration. Place an airborne player at (-8,2,-18.5), above the visible steep wedge; with no input, it falls below the local approximately 0.596m surface toward the floor inside the wedge.

Expected: the walkability threshold must not remove physical collision. A steep surface may reject uphill movement or cause a slide, but cannot let a falling player pass through it. Repro: `steep_ramp_is_solid_to_an_airborne_landing`. The existing ramp test only approaches each slope while grounded and therefore misses this.

### 5. P2: Sprinting off a ledge applies a stale air-speed cap

Source: [src/sim.rs:667–671](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L667-L671), [699–707](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L699-L707), default cap at line 242.

`air_speed_limit` is updated only when a jump is accepted. Walking/sprinting off an edge becomes airborne via ground detection instead and retains the default 5.0673m/s cap or a previous jump's cap. On the next airborne update a 7.239m/s sprint is abruptly clamped to 5.0673m/s even with air input released. That loses 30% of momentum before landing.

Expected: preserve takeoff momentum and apply the authored 105% growth cap relative to the current takeoff, including falling off edges. Repro: `air_entry_from_sprint_edge_preserves_takeoff_momentum`; it uses a separate one-meter ledge fixture and public simulation state only.

## Additional targeted camera check

At the native raw-pitch clamp of 1.48 radians ([main.rs:695–701](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/main.rs#L695-L701)), the allowed 6-degree recoil offset makes total pitch exceed 90 degrees. [Player::direction at sim.rs:250–252](https://github.com/RHS059/rust_duty/blob/bd38212c092773348d05620138e86b62c3bd0e84/src/sim.rs#L250-L252) applies that sum directly. `forward.cross(Y)` changes horizontal sign across the zenith, as does the camera basis with fixed world-up. Hold the view at its upper limit and fire a sustained burst. The supplied `recoil_does_not_flip_horizontal_look_at_pitch_limit` test checks for the predicted horizontal reversal. Confirm the visible consequence in native gameplay before choosing the intended combined-pitch clamp/basis behavior.

## What was independently verified

- Cloned the repository, checked out the exact requested commit, read the entire gameplay/settings/input/render/audio implementation, weapon contract tests, build configuration and provenance/verification documents
- The checkout remains unchanged; tests and review notes are in a separate directory
- Queried PR metadata: draft PR #1 has exact requested head
- Queried commit workflow run 36761329465: completed/success
- Queried both jobs: Windows and Ubuntu each passed formatting, strict Clippy, cargo test, release build, and artifact upload
- Read Ubuntu job logs: 22 library tests and 29 integration tests passed; no binary/doc test failures
- Confirmed both executable artifacts belong to exact bd38212 and are not expired
- Independently executed the Python f32 accumulator arithmetic reproduction

CI: [run 36761329465](https://github.com/RHS059/rust_duty/actions/runs/36761329465). The logs establish these CI checks passed, not that the new review regressions passed. No native launch, physical input/audio test, Rust execution, or retail comparison was performed by this reviewer.

## Acceptance coverage and remaining scope

Strongest coverage: authored weapon defaults, cadence, rapid re-press timing, reload credit/ready boundaries and cancellation, ammunition conservation, ADS reversal, single-shot recoil recovery, bloom, cone bounds, deterministic separate random streams, and static obstruction by boxes. Existing public-API tests are useful and should be kept when fixing regressions.

Material remaining gaps:

- M05/G14: native accumulator/input/presentation path differs from headless replay fixtures; the current tests do not prove native render-rate independence
- G15: arbitrary OS focus loss is an acknowledged application limitation; no end-to-end focus/hitch regression. Reset has the separate defect above
- C02/C03: no full exact 10/17/18/19/25-unit and prone threshold assertions, acute-corner/sliding/thin-wall matrix, or airborne steep-ramp collision test
- J04/J05: no reported exact run/sprint-jump horizontal displacement checks or ten-cycle landing-penalty trace; edge takeoff cap is incorrect
- G10: no 10,000-sample statistical fit. A mathematically correct sampling formula and cone-bound tests are not that acceptance run
- G16: existing obstruction test covers a box between eye and target; no dedicated muzzle-embedded/adjacent-cover regression. Eye-to-muzzle first-leg checks include boxes but not ramps, worth extending the fixture coverage
- Telemetry is sampled at 10Hz and records a subset of state. It does not preserve configuration version, seed, input trace, or the ordered per-shot/milestone event log requested for exact boundary replay
- The map omits several proposed diagnostic fixtures: a clearly labeled 5m timing-marker cadence, 0.25m floor subdivisions, 72-unit clearance lane, jump ruler/apex ceiling, and acute corner. Existing crouch clearance is 1.35m rather than exact 52 units (1.3208m); prone roof is about 32 units. Decorative geometry is not uniformly collision geometry
- Presentation choices differ from the proposed profile: instantaneous sprint viewmodel lowering, 45mm rearward shot kick without the proposed ADS amplitude blend or rotation, non-configurable viewmodel bob, and no case ejection. These are fidelity/polish gaps rather than weapon-timer failures
- No native Windows/macOS gameplay, actual angular mouse-travel calibration, physical audio output, blind feel test, or retail equivalence evidence

## Provenance assessment

The inspected implementation contains procedural primitive geometry, an original grid texture, generated in-memory audio, a fictional weapon name, and ordinary pinned Macroquad dependencies. No game-install loader, retail asset file, game-data download, or original-game repository dependency was found in the delivered tree. The root docs correctly state source-informed research and unverified retail fidelity. This supports the standalone architecture claim; source inspection is not a forensic guarantee of authorship, third-party license audit, or strict legal clean-room certification.

Maintain those limits in user-facing claims. Verify transitive dependency license/notices for binary distribution separately; the current provenance document names dependency licensing broadly but does not itself supply a complete license/notice bundle.

## Reproduction files

`review_regressions.rs` is review-only and has NOT been compiled here. To run it without touching the implementation owner's working tree, use a separate checkout at bd38212, copy it into that checkout's tests directory, and run `cargo test --locked --test review_regressions -- --nocapture`. Keep failing assertions while repairing production code. F2/native input and camera visibility need native adapter/gameplay verification in addition to public-API checks.

`native_accumulator_repro.py` is a NumPy arithmetic model of the exact f32 accumulator operations. It has been executed and produced the tick counts above. It is not a replacement for running the Rust test or the application.

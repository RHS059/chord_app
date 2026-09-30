# Standalone Rust FPS behavioral specification

Prepared 30 September 2026 for the implementation and integration owner

## Recommended baseline

Build a responsive keyboard-and-mouse FPS with one original fictional rifle and one procedurally authored UV-grid test level. Use explicit, independently authored movement and weapon states, fixed simulation time, and reproducible input traces. The target is a recognizable late-2000s military-FPS feel. It is not a verified reproduction of retail Modern Warfare 2, and indistinguishability must not be promised without measurement.

The requirements and acceptance tests below are implementation-neutral. They do not prescribe Rust types, an engine, source structure, or a translation of either reference repository. Macroquad rendering can run independently of the simulation clock. No implementation repository was edited or tested during this research.

### Evidence labels

- **R — Repository verified:** directly observed in the pinned reference source or documentation, by static inspection. This establishes what that repository says or implements, not what retail MW2 does.
- **D — Derived:** a mathematical consequence of stated assumptions; not an observed runtime result.
- **P — Proposed:** an independently selected requirement for this new prototype. It may deliberately differ from either reference.
- **U — Unverified:** no adequate runtime or retail evidence was collected.

Every acceptance test in this document is **prepared but not run** against the standalone prototype. A passing implementation test establishes conformance to this specification only.

## Scope and provenance boundaries

Required scope is one rifle, one primitive test map, movement, sprint, jump, crouch/prone, ADS, firing, recoil, spread, reload, collision, basic target feedback, and a reset control. Multiplayer, perks, killstreaks, aim assist, mantle, ladders, penetration, sliding, and additional weapons are outside this baseline.

All deliverable code, meshes, materials, UI, sounds, animations, and tests must be newly authored or use separately verified compatible third-party dependencies. Do not acquire, load, extract, redistribute, or translate original-game data. No original executable, install directory, weapon table, animation, map, texture, shader, font, sound, or trademarked presentation is required by this specification. Use a fictional rifle silhouette and neutral naming.

The research inspected source from a public reimplementation. It is therefore **source-informed research**, not a certification of a strict legal clean-room process. No original game source, binary layouts, internal state IDs, copied tests, source snippets, or translated procedures are included here. A stronger implementation separation would give an implementer the behavioral requirements and tests while keeping repository source out of the implementation workflow.

## Reference evidence and its limits

The two repositories were pinned as follows:

- IW4L: `11514ea37d1e80d75bf2c1ba332bbd68fac5db4e`
- 2010 Rust Rewrite Mashup: `7842b9e70e9aac22ed176b655dd63302618ee023`

IW4L describes an experimental from-scratch Rust runtime that reads an owned MW2 installation. Its documentation describes Bevy/wgpu, a fixed 17 ms physics step, and a shared simulation path for authority, prediction, and replay. Its README says no game assets ship and limits its Apache-2.0 license to its own source. These are repository statements, not a provenance audit. [S1, S2]

The mashup identifies itself as an IW4L fork adding skating and Minecraft functionality. Its MW2 mode still requires game data; its Minecraft mode downloads original files. Those dependency paths are unsuitable for this independent asset-free prototype. [S3, S4]

The pinned trees share identical acceleration, friction, air, walking, and command-scaling files. Their weapon recoil, spread, reload, and weapon-definition files also share blob identities. Inspected changes in jump, stance, and sprint files mostly replace symbolic flag names. Agreement between the two repositories is shared lineage, not independent corroboration of retail behavior.

### Static movement facts

| Quantity | Observed reference value | Status and source |
| --- | ---: | --- |
| Base movement speed | 190 units/s | R, S5 |
| Gravity | 800 units/s² | R, S5 |
| Jump height input | 39 units | R, S6 |
| Sprint multiplier / base budget | 1.5 / 4 seconds | R, S6 |
| Backward / sideways multiplier | 0.7 / 0.8 | R, S6 |
| Crouch / prone multiplier | 0.65 / 0.15 | R, S7 |
| Standing / crouching / prone eye height | 60 / 40 / 11 units | R, S7 |
| Standing / crouching / prone collision height | 70 / 50 / 30 units | R, S7 |
| Player horizontal half-width | 15 units | R, S6 |
| Standing / crouching / prone acceleration coefficient | 9 / 12 / 19 | R, S8; coefficients are not speeds or plain units/s² |
| Ordinary ground friction coefficient / low-speed control value | 5.5 / 100 units/s | R, S9 |
| Air acceleration coefficient | 1 | R, S10 |
| Ordinary / prone step size | 18 / 10 units | R, S11 |
| Stand to crouch / crouch to stand view transition | 200 / 200 ms | R, S7 |
| Crouch to prone / prone to crouch view transition | 400 / 400 ms | R, S7 |
| Jump gate | Fresh press; at least 500 ms since last jump; standing eligibility | R, S12; other state gates exist |

Weapon speed modifiers and action state affect final speed; 190 is not verified as the effective speed of every retail weapon. The source contains integer velocity rounding and collision/landing interactions, so merely matching the constants does not reproduce its trajectories. The README's 17 ms physics statement also does not prove that every movement command always receives exactly 17 ms.

### Static gunplay facts

- ADS has continuous progress with separately supplied entering/leaving rates. Weapon-specific values are supplied by the runtime; a helper default is not a measured rifle timing. [S13]
- Actual camera/aim recoil and visual gun-model recoil are separate channels. Their profile-selection rules differ. [S14]
- Hip accuracy changes with stance, movement, turning, airborne state, firing, and recovery. The inspected implementation switches some spread and recoil behavior at full ADS rather than continuously blending every effect. [S14, S15]
- Reload distinguishes an ammunition-credit milestone from a ready milestone, and can distinguish empty from nonempty reloads. [S16]
- Weapon sprint has entry, sustained, and exit states. A sprint-exit gate matters separately from locomotion stopping. [S17]
- Cadence and other weapon parameters are data inputs, not a universal weapon profile. No retail weapon tuning asset was inspected for this report. [S18]

**Still U:** actual retail effective speed for a chosen loadout, exact acceleration traces, retail sprint recharge rules, landing penalties, rifle cadence/reload/ADS values, FOV convention, camera curves, sway/bob, platform differences, and perceptual equivalence. Neither repository was built or played during this research.

## Units and timing contract

Use meters internally if convenient, but give all tuning a documented scale. The proposed mapping is **1 reference unit = 0.0254 m**. This is a P conversion convention for the prototype, not a measured assertion about physical scale in retail MW2.

- 190 units/s = 4.826 m/s; sprint 285 units/s = 7.239 m/s
- Gravity 800 units/s² = 20.32 m/s²
- Jump rise 39 units = 0.9906 m
- Standing height 70 units = 1.778 m; eye height 60 units = 1.524 m

P: Run gameplay on a fixed **120 Hz** simulation clock, or another explicitly documented fixed rate if the implementation owner chooses it. At 120 Hz one step is 8.333 ms. Camera presentation may interpolate; render frame time must not directly drive stamina, acceleration, recoil recovery, ammunition, or cadence.

An event is delivered on the first simulation step at or after its deadline. Cadence uses an accumulated time schedule, not a repeatedly rounded interval. The delay may be less than one step; it must not accumulate shot by shot. For coincident milestones and newly sampled input, process due non-shot milestones such as ammo credit and readiness first, sample the new input second, and decide whether to accept a shot third. A shot deadline is eligibility, not an unconditional stored shot. Timestamped replay must use the same rule.

Mouse displacement is an angular input, not a velocity to multiply by frame duration. Consume a look delta once, including when a render frame advances multiple simulation steps. Input sampled only once per rendered frame can still add input latency; fixed simulation by itself does not solve that issue.

Pause, focus loss, and reset must clear held-action input and pending one-shot intents. Do not fire a backlog of stale input on focus return. P: support at least 100 ms of simulation catch-up for the hitch test. If a larger frame hitch exceeds the documented catch-up budget, enter an explicit pause/recovery state rather than silently stretching gameplay time or firing an uncontrolled batch.

## Movement behavior targets

### Horizontal movement

P: Use the reference base and directional values as the initial tuning target, with the fictional rifle's ordinary movement multiplier set to 1.0. Speed is horizontal movement speed, measured on an unobstructed level floor after acceleration.

| Input and state | Proposed settled speed |
| --- | ---: |
| Standing forward | 190 units/s |
| Standing sideways | 152 units/s |
| Standing backward | 133 units/s |
| Forward plus sideways | 190 units/s total |
| Backward plus sideways | 152 units/s total |
| Forward sprint | 285 units/s |
| Crouched forward | 123.5 units/s |
| Prone forward | 28.5 units/s |
| Fully aimed, standing forward | 95 units/s |

Diagonal input must not grant a square-root-of-two boost. The diagonal entries above are explicit authored targets inspired by the reference command scaling, not a claim that every angle in retail has been measured. Apply stance and ADS movement changes continuously; at full ADS use 50% of the corresponding non-sprint stance speed. P: backward and strafe ratios still apply while aimed.

P response envelopes for ordinary standing movement:

- From rest, reach at least 99% of forward target in **160–220 ms**
- After releasing forward at settled speed, fall below 1 unit/s within **275–325 ms**
- Reversing from full forward to full backward should cross zero promptly and reach its new target without an instantaneous velocity flip; tune separately from acceleration out of rest
- Expose ground response and braking parameters independently. Avoid a floaty exponential tail at very low speed

These envelopes are tuning proposals. For intuition, a continuous idealized model using a forward drive corresponding to coefficient 9, friction 5.5, and low-speed control 100 predicts about **187 ms** to 190 and **299 ms** to stop. These D predictions do not account for discrete command stepping, rounding, collisions, or the retail game.

P air behavior: preserve takeoff horizontal momentum; no ordinary ground braking in free flight. Permit weaker steering than on the ground, with nominal lateral response near **190 units/s²**. For this initial prototype, cap air-control speed growth at 5% above the greater of run speed or takeoff speed. This cap is a deliberate simplification, not a repository or retail fidelity claim. Neither looking up nor looking down changes horizontal movement speed.

### Jump and landing

P: A grounded, standing, fresh jump press initiates one jump. Holding the key cannot auto-repeat. Use a minimum 500 ms separation between accepted launches, and require grounding for every launch. No double jump, variable-height hold boost, wall jump, or jump queue is part of the baseline.

A jump press while crouched or prone requests standing if there is clearance; a separate fresh press after standing launches the jump. Changing stance in the air must not add vertical energy or move the feet upward. This input choice is P and should be documented in controls.

Using constant gravity 800 and rise 39 gives these D ideal ballistic values:

- Initial upward speed: **249.800 units/s**
- Apex after **312.250 ms**, at **39 units** above takeoff
- Return to equal-height ground after **624.500 ms**
- With unchanged horizontal momentum, run-jump travel **118.655 units**, sprint-jump travel **177.982 units**

P acceptance allows a 1-unit apex tolerance and two simulation steps of timing tolerance. A ceiling contact ends upward velocity without adding bounce. Ground detection must not immediately cancel a newly launched jump.

P initial landing tuning: retain 65% of horizontal impact speed once on an ordinary jump landing and allow normal movement response to rebuild speed. Do not apply this penalty once per frame. This is an authored placeholder; reference landing behavior has interacting penalties that were not runtime-validated. Tune by actual playtest before claiming a familiar landing rhythm.

### Sprint

P: Default keyboard sprint is hold-to-sprint for clear prototype controls. This is an explicit product choice; the inspected reference has press/release latch behavior that should not be silently described as the same input scheme.

- Sprint requires standing, forward input, and no active fire, ADS, or blocking reload intent. Empty reload blocks sprint; a cancelable tactical reload is expressly exempt and may be interrupted as described below. For analog input, use a forward threshold around 0.83; keyboard forward qualifies
- Full budget 4 seconds; drain one second of budget per second sprinted
- Recharge one second per second while not sprinting; maximum 4 seconds
- At least 1 second of budget is required to start
- Exhaustion ends sprint and requires releasing and pressing sprint again before restarting; holding after exhaustion must not stutter-start
- Fire or ADS cancels sprint, followed by the weapon's 200 ms exit gate
- Jump ends locomotion sprint but preserves takeoff momentum. Crouch/prone ends sprint without creating a slide
- The speed increase is responsive and independent of the 170 ms gun-pose entry animation

Recharge, hold mode, and jump cancellation are P choices, not verified retail rules. Make them easy to change after measurement.

### Stance and collision

P: Use the reference eye/collision heights and 15-unit horizontal radius/half-width as initial scale targets. A capsule or box is acceptable if the observable clearance tests pass; this does not mandate the reference collision algorithm.

- Keep feet anchored while changing height on level ground
- Stand/crouch transition target 200 ms; crouch/prone 400 ms; stand/prone routes through crouch
- Camera height and presentation interpolate smoothly. Use newly authored monotonic easing, not the reference's pose-curve tables
- Shrinking is allowed; expanding requires a clearance query. Failed stand-up leaves the player in a valid lower stance and never pushes through the ceiling
- Ordinary steps at 18 units or below should be traversable when clear; steps above 18 units should block walking. Prone step target is 10 units
- P slope baseline: walkable up to 45 degrees; steeper faces cannot be climbed by holding into them. This angle is an authored target, not a verified MW2 value
- Glancing wall contacts preserve tangential travel; head-on contacts do not accumulate velocity that launches the player when the wall ends
- No penetration, tunneling through thin walls, camera popping through low ceilings, or frame-rate-dependent stair speed

## Fictional rifle specification

The proposed weapon is **Kestrel-30**, an original, medium-fast automatic rifle. Every numeric value in this section is **P**. These are not retail MW2 weapon statistics or extracted weapon data.

### Firing and ammunition

| Parameter | Proposed value |
| --- | ---: |
| Magazine / spawn reserve | 30 / 90 rounds |
| Interval | 90 ms, about 667 rounds/minute |
| Extra initial trigger delay from ready | 0 ms |
| Tactical reload ammo credit / ready | 1350 / 1950 ms |
| Empty reload ammo credit / ready | 1800 / 2550 ms |
| ADS in / out | 220 / 160 ms |
| Visual sprint entry / exit fire gate | 170 / 200 ms |

Fresh valid fire accepts a shot immediately. Held fire continues at cadence; release discards future shot requests. Rapid release/repress cannot bypass the prior shot's cadence deadline. A later fresh press starts a new sequence when both that press and the prior cooldown permit it; do not replay missed shots from elapsed idle time. Once the new sequence starts, its cadence schedule advances from that first eligible shot time. There is no chambered-round capacity bonus.

Each accepted shot consumes one round and emits one shot event, one trace, one recoil impulse, and one corresponding visual/audio response. Sample the shot using current look plus existing recoil and current spread, then apply the new shot's recoil. Blocked fire and dry fire produce no bullet, kick, flash, or ejected case.

Use hitscan against the primitive targets. Optional target-health tuning is 34 body damage through 25 m, linearly reducing to 24 at 55 m, with a 1.5 head multiplier and no penetration. These values are optional game balancing, not fidelity evidence. Wall obstruction must win over a target behind it. Visual muzzle location must not permit shooting through cover when the muzzle is embedded or obstructed.

With an empty magazine and available reserve, automatic reload may start after the last shot's cadence gate, when not sprinting. With no reserve, produce at most one dry click per fresh press. Reset reloads to the known spawn inventory.

### Aiming and sprint exit

ADS progresses from 0 to 1 in 220 ms and returns from 1 to 0 in 160 ms. Reversing input continues from the current fraction. Fire remains allowed during transitions. Full ADS halves movement speed as specified above.

P: Blend accuracy and recoil continuously through ADS for this original rifle. This intentionally differs from the inspected reference's full-ADS threshold changes. Aiming suppresses visible hip inaccuracy without erasing stored hip bloom prematurely.

Aim and fire intent cancel sprint. Fire may be accepted after 200 ms of uninterrupted sprint exit, provided reload, ammo, and cadence gates also permit it. ADS may begin concurrently; from hip it reaches full aim at 220 ms, so a shot at 200 ms can still be partially aimed. Releasing fire before eligibility cancels that intent; do not store an involuntary delayed shot.

Fire/ADS intent wins over a simultaneous request to re-enter sprint. After those intents are released, a valid sprint request may cancel an unfinished sprint exit. A fresh later exit restarts its 200 ms gate.

Reload moves aim toward hip; held aim resumes when ready. Empty-magazine ADS is permitted. FOV and sensitivity transitions must never overwrite base look direction.

P initial camera configuration: 90-degree horizontal hip FOV at 16:9 and 65-degree horizontal ADS FOV at 16:9, explicitly converted to the renderer's FOV convention. Allow user adjustment. Keep world-camera FOV and weapon-view FOV distinct if needed for clipping. Do not label these as retail defaults. Sensitivity is configurable; verify actual angular travel rather than relying on a bare multiplier.

### Spread and recovery

Angles below are **cone half-angles**, not full cone width:

| State | Base half-angle | Movement / airborne addition |
| --- | ---: | ---: |
| Standing hip | 1.60 degrees | Up to 1.00 moving; plus 1.80 airborne |
| Crouched hip | 1.15 degrees | Same movement/air additions |
| Prone hip | 0.80 degrees | Same movement/air additions |
| Fully aimed | 0.08 degrees | Up to 0.06 moving; plus 0.35 airborne |

Moving additions scale from zero to their stated maximum over 0–190 units/s and clamp at the maximum. Air additions apply in addition to the movement term. Hip firing adds 0.35 degrees of bloom per shot, capped at 2.4 degrees; after 100 ms without a shot, recover at 4 degrees/s. Full ADS does not add hip bloom. Partial-ADS bloom increments are weighted by the unaimed fraction.

Use reproducible, unbiased direction sampling within the current cone; choose and document the distribution, preferably uniform solid angle. Recoil and spread use distinct random streams so cosmetic random effects cannot alter hits. Crosshair radius must be calculated from the same cone and projection as hit detection. Do not draw a fixed decorative crosshair that contradicts the actual dispersion.

### Recoil and presentation

- Aimed shot impulse: upward 0.42–0.62 degrees, horizontal -0.18 to +0.18 degrees
- Hip impulse: upward 0.65–0.90 degrees, horizontal -0.30 to +0.30 degrees
- Accumulate recoil in a separate aim-offset channel, clamped to 6 degrees upward and plus/minus 2 degrees horizontally
- After 120 ms without a shot, recover at least 95% of the remaining offset during the next 280 ms; by 450 ms after the last shot, residual offset must be below 0.02 degrees
- Recovery removes recoil only. A player's look changes during recovery must remain intact
- Viewmodel-only impulse: approximately 25 mm rearward / 2 degrees upward at hip, 14 mm / 1 degree aimed, visibly returning within 120 ms
- Visual gun kick is not an extra independent shot-ray rotation

All curves are newly authored. Recoil, flash, and sound start from the accepted-shot event. Keep head bob and weapon sway mild, separately adjustable, and suppressible for objective tests. They must not inject unreported changes into the shot direction.

### Reload and interruption

Reload can start only below capacity with useful reserve available. Until ammo credit, retain existing ammunition. At credit, transfer exactly the available rounds needed to fill the magazine. The total magazine-plus-reserve count changes only through accepted shots or an explicit reset.

A valid manual reload request while sprinting or in sprint exit cancels sprint and starts the reload immediately. Reload readiness replaces the prior sprint-exit gate; it is not delayed by an additional stacked sprint-exit timer. An invalid reload request does not cancel sprint.

Held fire waits for ready, never merely ammo credit. Tactical reload may be canceled by an otherwise valid sprint request:

- Before credit: retain original magazine and reserve
- After credit: retain credited magazine and reduced reserve
- In either case: invalidate all old reload milestones so they cannot transfer again or overwrite a new action

P simplification: empty reload is uninterruptible once started. A held sprint request may become eligible after ready; fire/ADS priority still applies. This avoids adding a chamber/bolt state in the first prototype and is not a retail behavior claim.

A held reload button cannot restart the action repeatedly. At equal sampled timestamps, due ammo credit happens before new cancellation input. A new valid reload press takes priority over held fire; if reload is invalid, it does not suppress otherwise legal firing. These choices must be deterministic and surfaced in the tests.

## Primitive UV-grid test level

P: One newly authored level, approximately 64 m square, with original grid material and simple neutral shapes. Keep a resettable spawn on the flat lane. A 1 m major grid with 0.25 m subdivisions and labeled directions makes speed and scale legible.

Include these fixtures in the same map:

1. A flat, clear 40 m timing lane with 5 m markers
2. A straight wall, thin wall, acute corner, and perpendicular corridor for sliding and tunneling checks
3. Steps of 10, 17, 18, 19, and 25 reference units, with adequate run-up
4. A 30-degree ramp, 45-degree ramp, and 50-degree blocker ramp
5. Low-ceiling lanes with 32-, 52-, and 72-unit clearances to exercise prone, crouch, and stand
6. A jump-height ruler and an equal-height landing pad; a ceiling just below the intended apex
7. Stationary neutral targets at 10, 25, and 50 m, plus a target deliberately occluded by a wall
8. A plain impact board for recording shot dispersion and burst patterns

All labels and art are original. No recreated retail map layout, logos, or imported weapon animation is needed. A minimal debug overlay should expose simulation time, speed, grounded/stance state, sprint budget, ADS fraction, weapon state, shot count, ammo, spread half-angle, and recoil offset.

## Acceptance tests

Unless stated otherwise, use the authored 120 Hz profile, exact input replay, level ground, no head bob, no external modifiers, and a fixed random seed. Position tolerance for cross-render-rate replay is 0.5 reference units; normal speed tolerance is 1%; event-delivery tolerance is one simulation step. Cosmetic interpolation is evaluated separately.

| ID | Stimulus | Expected observable result |
| --- | --- | --- |
| A01 Standalone | Start offline with no retail game installed | One gun and level load; no request for original files or asset downloads |
| M01 Speeds | Hold each cardinal/diagonal movement direction after warm-up | Match the movement table; diagonal speed never receives a square-root-of-two boost |
| M02 Response | From rest hold forward, then release after settled speed | 99% target in 160–220 ms; below 1 unit/s in 275–325 ms after release |
| M03 View independence | Repeat forward travel looking level, up, and down | Same horizontal speed/distance |
| M04 Reversal | Reverse forward/back and left/right repeatedly | Smooth velocity transitions; no speed explosion, stuck residual drift, or instant direction teleport |
| M05 Render independence | Replay same 10 s input sequence at 30/60/144 render FPS | Same authoritative motion, state transitions, and inventory within the stated tolerances |
| J01 Jump | Fresh standing jump on flat ground | Apex 39 ±1 units; apex about 312 ms and landing about 624 ms, each within two simulation steps |
| J02 Held jump | Hold jump for 3 s | Exactly one launch; no bounce on landing |
| J03 Jump eligibility | Try fresh presses airborne, under ceiling, and in lower stance | No double jump or ceiling penetration; lower-stance policy works without vertical boost |
| J04 Momentum | Run/sprint jump with air input released | Pre-impact travel approximately 118.655/177.982 units; record deviation from ideal and explain it |
| J05 Landing | Repeat ten run-jump-land cycles | One landing penalty per impact; no energy accumulation or repeated per-frame penalty |
| S01 Budget | Hold forward+sprint from full budget | Sprint ends after 4 s ±one step; cannot restart while held; refills at documented rate |
| S02 Eligibility | Try sprint with backward/side-only input, ADS, fire, and blocked stand-up | No invalid sprint; no low-ceiling clipping or slide |
| C01 Clearance | Attempt stance changes in all low tunnels | Only fitting stances permitted; feet stay anchored; eye/collider remain valid |
| C02 Steps | Walk into each step and ramp | 18-unit normal and 10-unit prone thresholds; 45-degree slope threshold obeyed within collision tolerance |
| C03 Walls | Run diagonally into wall, head-on, and into corner | Tangential sliding, no penetration, no stored launch velocity, no endless jitter |
| G01 Cadence | Ready at t=0, hold fire during [0,900 ms) | Ten shots due at 0–810 ms, magazine 20; shot 11 becomes due at 900; rounding does not accumulate |
| G02 Tap limit | Repeatedly release/repress faster than 90 ms | No accepted-shot intervals shorter than the cadence schedule permits |
| G03 ADS reversal | Aim for 110 ms, then release for 80 ms | Halfway then hip, allowing step quantization; no discontinuity or look-direction reset |
| G04 Sprint gate | Fire+aim from sprint at t=0 | No shot before 200 ms; full ADS at 220 ms; releasing fire one step before eligibility prevents shot |
| G05 Tactical reload | Magazine 7/reserve 10, uninterrupted reload | 7/10 until 1350 ms; 17/0 after credit; no shot before 1950 ms |
| G06 Cancel boundaries | Cancel tactical reload one step before, at, and one step after credit | Old/new/new ammunition respectively; no delayed second transfer or stale ready event |
| G07 Empty reload | Magazine 0/reserve 90, hold fire/aim/sprint | 30/60 after 1800 ms; no fire before 2550 ms; no cancellation exploit |
| G08 Invalid reload | Full magazine; then no reserve; then hold reload | No ammo change, invalid blocking, or repeated reload starts |
| G09 Spread bounds | Record seeded shots for each stance/ADS/movement state | Every spread offset stays in declared cone; standing full ADS rest half-angle 0.08 degrees |
| G10 Spread distribution | At least 10,000 seeded samples in a fixed cone | No directional bias; distribution agrees with the declared sampling rule; gameplay independent of cosmetic RNG |
| G11 Bloom | Burst, then wait without firing; ADS in/out during recovery | Bloom respects cap/recovery; ADS does not destroy unrecovered hip penalty |
| G12 Recoil | One shot; then known user look delta during recovery | One impulse; recoil settles below 0.02 degrees by 450 ms; user's look delta remains |
| G13 Ammo conservation | Mix firing, tactical cancel, empty reload, repeated input | Magazine+reserve decreases only by accepted shots; no duplication or negative inventory |
| G14 Event independence | Replay gun sequence at 30/60/144 render FPS | Same shots, ammo milestones, recoil seeds, and hit directions; at most one step delivery difference |
| G15 Hitch and focus | Inject a 100 ms hitch, then focus loss/return | Due events resolved once in order; no stale firing after focus return or duplicated look input |
| G16 Obstruction | Aim at exposed target, then same target behind a wall/with muzzle obstructed | Hit only when permitted by world obstruction; no through-wall damage |
| G17 Reload from sprint | Press valid reload while sprinting, then repeat during sprint exit | Reload starts immediately; readiness follows its own timer without a stacked sprint-out delay |

The compact table is a checklist, not a substitute for logging. Save each run's configuration version, input trace, seed, simulation step, output events, and measured timings. Tests involving exact boundaries must be aligned to the selected simulation grid; do not claim a 1 ms boundary distinction if the input sampler can only resolve 8.333 ms.

## Tuning and retail comparison plan

First prove correctness and render independence. Then tune movement alone, then sprint/ADS transitions, then gun cadence/reload, then recoil/spread, and finally presentation. Freeze other parameters while changing one group. Otherwise a FOV change can mask a movement error and a camera kick can mask a recoil error.

If later authorized access to a legitimate retail installation becomes available, make black-box measurements using a documented version, platform, mode, exact weapon/attachments/perks, FOV, aspect ratio, sensitivity, render rate, and input method. Record repeated runs with input and video timestamps; prefer directly observable outcomes such as distance/time, jump apex, accepted-shot audio intervals, ADS completion, ammo-credit frame, and first legal shot after reload/sprint. Do not extract code or assets for this comparison.

Establish reference distributions rather than a single remembered number. Separate input latency from simulation delay and presentation delay. Use matched reference footage and blind A/B feel tests only after objective traces are reasonably aligned. At this research stage, the appropriate statement is **an independently authored MW2-inspired behavioral proposal with fidelity unverified**. After testing, report the actual measured prototype results without turning conformance to this specification into a retail-equivalence claim.

## Pinned source register

- S1 [IW4L README](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/README.md)
- S2 [IW4L NOTICE](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/NOTICE)
- S3 [Mashup README](https://github.com/chasmlol/2010-rust-rewrite-mashup/blob/7842b9e70e9aac22ed176b655dd63302618ee023/README.md)
- S4 [Mashup NOTICE](https://github.com/chasmlol/2010-rust-rewrite-mashup/blob/7842b9e70e9aac22ed176b655dd63302618ee023/NOTICE)
- S5 [IW4L player initialization](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/sim/src/world.rs#L3553-L3559)
- S6 [IW4L movement context](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/sim/src/step.rs#L1853-L1902)
- S7 [IW4L stance behavior](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/stance.rs)
- S8 [IW4L ground acceleration](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/walk.rs)
- S9 [IW4L friction](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/friction.rs)
- S10 [IW4L air movement](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/air.rs)
- S11 [IW4L steps and sliding](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/slide.rs)
- S12 [IW4L jump gates](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/jump.rs)
- S13 [IW4L ADS progress](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/ads_frac.rs)
- S14 [IW4L recoil channels](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/weapon_iw4/src/kick.rs)
- S15 [IW4L spread](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/weapon_iw4/src/spread.rs)
- S16 [IW4L reload](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/weapon_iw4/src/reload.rs)
- S17 [IW4L weapon sprint](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/weapon_iw4/src/sprint.rs)
- S18 [IW4L weapon data contract](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/weapon_iw4/src/weapondef.rs)
- S19 [IW4L sprint movement](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/sprint.rs)
- S20 [IW4L command scaling](https://github.com/vladtrc/iw4L/blob/11514ea37d1e80d75bf2c1ba332bbd68fac5db4e/crates/movement_iw4/src/cmdscale.rs)

Sources were inspected read-only on 30 September 2026. Pinned links identify exactly the versions supporting the static observations.

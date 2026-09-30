# MW2 2009 M4A1 game behavior research

Prepared 30 September 2026 for standalone Rust FPS tuning

## Recommendation

Use Marvel4's original Modern Warfare 2 M4A1 row as a **published-data candidate profile**, with no gameplay-affecting perks or attachments. Its cadence, aiming, reload, sprint-out, and movement values are a better-supported starting point than the earlier fictional Kestrel-30 tuning. Keep the unresolved values configurable and label the profile as provisional.

This research did not measure a running retail game. The exact game build, platform, and measurement method behind the visible spreadsheet are not documented. Historical sources disagree about cadence. Recoil integration, spread growth/recovery, empty-reload ammunition credit, and cancellation sequencing remain insufficiently verified. Matching the candidate profile does not establish an indistinguishable MW2 recreation.

This report covers game behavior only. It does not provide real firearm construction or performance advice. The separately planned HK416A5 visual model must not silently change the selected game-behavior profile. No implementation, GLB pipeline, or integration code was edited. No original game source, binaries, weapon assets, sounds, or animations were extracted or copied.

## Evidence levels and test conditions

- **Measured here:** none. No personal frame counts, audio measurements, runtime traces, or retail playtests were performed
- **Published analyst data:** numeric entries directly read from Marvel4's MW2 sheet. Transcription confidence is high; exact retail-runtime fidelity is only moderate pending measurement
- **Contemporary first-hand context:** Denkirson's own methodology/definitions and Ahoy's original-era guide description
- **Historical conflict:** an early guide preserves different cadence figures attributed to Denkirson. This is evidence of a disagreement, not an independent measurement resolving it
- **Derived:** arithmetic using explicitly stated assumptions
- **Proposed:** implementation or test choices for the new prototype, not claims about the original game

The comparison target is original **2009 multiplayer M4A1**, standard loadout, fully automatic, without Sleight of Hand/Pro, Lightweight/Pro, Steady Aim, altered sprint duration, weapon-switch exploits, or attachments. Do not mix campaign, MW2 Campaign Remastered, CoD4, Modern Warfare Remastered, MW2019, Warzone, or MWII 2022 observations into the baseline.

For a future retail capture, also record exact platform/build, match mode, frame cap, capture frame rate, resolution/aspect ratio, FOV, input device, sensitivity, stance, movement, and aim state. Unidentified gameplay footage cannot establish millisecond-level timing.

## Published candidate values

The following is a compact transcription of relevant fields in **Marvel4's M4A1 row 7**, under the visible multi-row headers. These are published data, not measurements made for this project. [Marvel4 original MW2 sheet](https://docs.google.com/spreadsheets/d/1ydB2DmPSrkR-h-QyECrCbD28zWsHr842EQkNtJ6wITw/edit)

| Quantity | Published entry |
| --- | ---: |
| Fire interval / displayed rate | 0.070 s / 857 RPM |
| Magazine | 30 |
| ADS time | 0.250 s |
| Reload nonempty / empty | 2.029 / 2.359 s |
| Reload add | 1.100 s |
| Sprint-out | 0.300 s |
| Movement normal / ADS | 0.95 / 0.38 |
| Hip spread standing min / max | 3 / 7 |
| Hip spread crouched min / max | 2.5 / 6 |
| Hip spread prone min / max | 2 / 5 |
| ADS spread | 0 |
| Viewkick pitch fields | -30 / 50 |
| Viewkick yaw fields | 40 / -40 |
| Centerspeed | 1500 |

The spreadsheet also has a single ADS FOV field, but its projection convention was not verified. Do not paste an unfamiliar FOV number into Macroquad's vertical-FOV setting; its Camera3D documentation specifies a Y-axis aperture in radians for perspective projection. [Macroquad camera documentation](https://docs.rs/macroquad/latest/macroquad/camera/struct.Camera3D.html#structfield.fovy) The sheet's ammunition Start field is not sufficient evidence to call that number reserve ammunition; the candidate profile above deliberately specifies magazine capacity only.

### Definitions with primary provenance

Denkirson describes controlled testing when direct weapon data were unavailable. He distinguishes the interval between shots, complete nonempty/empty reload duration, and the earlier ammunition-counter update. His hipspread convention is degrees outward from center. He describes recoil as opposing directional strengths, and the assault-rifle movement class as 95% of the base speed. The source also notes that spawn-primary selection can determine the movement class. [Denkirson original analysis, February 2010](https://denkirson.wordpress.com/2010/02/04/modern-warfare-2/)

These definitions support careful interpretation; they do not prove every later spreadsheet field has a fully documented mapping into a new engine.

## What can safely change now

Use the published cadence, ADS, sprint-out, and reload-completion entries as independently implemented **candidate targets**, replacing the earlier fictional values only for this new profile. Preserve the old profile as a clearly different tuning preset if useful for comparison. Retain source and confidence metadata beside every parameter.

Treat the single reload-add entry as the candidate nonempty ammunition-credit event. Applying it to an empty reload is an explicit assumption, because the visible source does not provide separate add fields for the two cases. It is acceptable to keep that event configurable while tests establish the correct behavior. Do not present a chosen empty-credit value as measured.

For aiming out, a symmetric transition is a reasonable candidate: Denkirson describes sight time as covering entry and exit, but this pass did not independently verify a separate M4A1 exit trace. Reversal must remain continuous from current progress. Partial-ADS spread and sprint/ADS overlap remain design choices until measured; preserve those labels instead of presenting a smooth blend as proven original behavior.

Perk-free testing is essential. The original analysis discusses faster reload/aim, movement, hipspread, and sprint recovery modifiers. Historical perk descriptions are not sufficient to settle exact current multipliers or application order. Do not bake any perk adjustment into the standard profile. [Denkirson modifier discussion](https://denkirson.wordpress.com/2010/02/04/modern-warfare-2/)

## Cadence conflict and simulation timing

An original-era GameFAQs guide reports **800 RPM** and explicitly says its weapon damage and rate-of-fire numbers came from Denkirson. It is therefore a useful record of the historical claim, not independent corroboration. The readable Denkirson article does not expose the old M4A1 row because its interactive chart used Flash. The chart was not downloaded or extracted. No evidence found in this pass establishes whether the disagreement is due to testing, platform, frame rate, revision, or another cause. [Historical guide and attribution](https://gamefaqs.gamespot.com/pc/951942-call-of-duty-modern-warfare-2/faqs/58754)

Recommendation: make the published-data candidate the default and preserve a **75 ms comparison setting**, explicitly labeled as the historical alternative. Do not average the two or invent an intermediate value.

Derived scheduling checks:

- The candidate interval corresponds to approximately **857.14 RPM**; the alternative corresponds to **800 RPM**
- With a first shot at zero, a 30-round magazine's final shot is due at **2.030 s** for the candidate or **2.175 s** for the alternative. Use 29 intervals, not 30, when calculating first-to-last time
- At a 120 Hz simulation rate, one step is 8.333 ms. Rounding every candidate interval up to nine whole ticks changes it to the alternative interval and silently slows the gun
- Preserve fractional deadlines across shots. The first candidate deadlines are 0, 70, 140, 210, 280, and 350 ms; delivery on the next simulation tick is approximately 0, 75, 141.667, 216.667, 283.333, and 350 ms
- A deadline may be delivered less than one step late. That lateness must not accumulate across a magazine

This rounding example is a mathematical hazard in the new prototype. It is **not evidence explaining the historical disagreement**.

Fire eligibility must remain separate from fire intent. Sample release input before committing a shot due on that same tick. A fresh press after idle does not replay missed scheduled shots, and rapid taps must not bypass the previous cooldown.

## Reload milestones and cancellation

Keep three concepts separate: ammunition transfer, visual reload completion, and the earliest legal subsequent shot. Denkirson's completion definition uses the returning crosshair; it is not a frame-accurate measurement of every possible reload-cancel-to-fire path. An ammunition-counter change does not establish that firing is immediately allowed. [Reload definitions](https://denkirson.wordpress.com/2010/02/04/modern-warfare-2/)

Proposed prototype rules, retained for correctness rather than asserted retail fidelity:

1. A valid reload requires magazine space and available reserve
2. Transfer ammunition once at the chosen credit milestone; preserve total ammunition apart from shots/reset
3. Uninterrupted reload blocks firing until its selected completion/readiness gate
4. If sprint-canceling a nonempty reload remains enabled, preserve old ammunition before credit and credited ammunition afterward; invalidate abandoned milestones
5. Empty-reload cancellation remains a documented simplification unless separately measured
6. A due ammo/readiness milestone precedes newly sampled cancellation input at exactly equal timestamps; then evaluate current fire intent
7. A new manual reload during sprint starts according to one documented priority rule; never accidentally stack a stale sprint-out timer on top of reload completion

The original game's specific cancellation animation, re-raise delay, and ADS overlap require measurement. In particular, **reload-add time is not a verified total time from reload start to a legal shot after cancellation**.

## Movement modifiers

Interpret normal and aimed movement as fractions of the same unmodified base speed, subject to verification. Their ratio is **0.40**, so aimed movement is 40% of ordinary M4A1 movement, not 38% of already reduced M4A1 movement. Double-multiplying would create a false extra penalty.

Derived examples using the previously proposed 190-unit/s base, which itself is a repository-informed prototype assumption rather than a new retail measurement:

| State | Derived speed |
| --- | ---: |
| Normal forward | 180.5 units/s |
| Fully aimed forward | 72.2 units/s |
| Sprint, if retaining the previous 1.5 multiplier | 270.75 units/s |

Under the prototype's chosen 0.0254 m/unit scale, these become approximately 4.585, 1.834, and 6.877 m/s. These conversions must not be reported as physically measured MW2 movement.

Do not multiply the weapon modifier twice in separate movement and weapon systems. Log base speed, weapon scale, stance scale, directional scale, and ADS scale separately. A single-weapon prototype avoids the spawn-primary versus picked-up-weapon complication, but changing the visual mesh must not change this movement class.

## Spread and recoil

### Spread

Use the published stance ranges as candidate **cone half-angle envelopes**. A minimum/maximum pair does not instruct the game to randomly choose a new cone width between those endpoints on every shot. The accuracy-state growth curve, movement contribution, turning contribution, per-shot bloom, recovery rate, airborne penalty, and partial-ADS interpolation were not established by this sheet.

The zero ADS-spread entry is a candidate for eliminating additional random cone error at settled full aim. It does not mean there is no recoil, sway, aiming error, or visual movement. Treat each of those separately.

A useful derived sanity check: a three-degree half-angle has a radius of approximately **0.524 m at 10 m**, or a diameter of 1.048 m. Confusing half-angle with full width would substantially shrink the hipfire pattern. Crosshair geometry and shot sampling must use the same convention.

Keep the existing independently authored bloom/recovery curve labeled as a temporary design choice if it is retained. Do not call the previous Kestrel-30 cone, recovery speed, or full-ADS residual spread an M4A1 fact.

### Recoil

Do **not** apply the published viewkick numbers as literal degrees per shot, and do not convert centerspeed into a recovery duration without a verified model. Their units, sign convention, integration, clipping, and relationship to gun-model motion are inadequately documented in the sources inspected. Even the yaw fields are presented in reversed numerical order; blindly treating them as ordinary minimum/maximum angles is unsafe.

Ahoy's January 2010 M4A1 guide describes a fast, accurate weapon with mild recoil that is manageable during sustained fire. That is useful qualitative direction, not an angular response curve. This pass read the creator's accessible description; it did not frame-measure the video. [Ahoy original-era guide](https://www.youtube.com/watch?v=bdBxdMsuLSc)

For the new implementation, preserve separate channels for player look, recoil affecting aim, and visual weapon motion. Keep recoil configurable and label any numerical impulse/recovery parameters as independently tuned. A practical comparison experiment is to test the current authored profile at 0.5, 0.75, and 1.0 scale while holding FOV, cadence, and spread fixed. Those scale choices are proposed experiment settings, not recovered M4A1 values.

Do not let a new HK416A5 animation add an unreported second recoil rotation to the shot ray. Replacing visual assets cannot establish or repair behavioral fidelity on its own.

## Acceptance and measurement plan

All checks below are **specified, not executed**. They validate the candidate profile or expose unresolved behavior; they do not by themselves certify original-game equivalence. Use a fixed seed, deterministic input timestamps, no perks/attachments, and the same configuration at 30, 60, and 144 rendered FPS.

| ID | Check | Expected outcome or evidence needed |
| --- | --- | --- |
| M4-01 | Profile isolation | M4A1 candidate values are separate from the earlier fictional profile and from the visual model |
| M4-02 | Magazine cadence | Thirty accepted shots have 29 scheduled intervals; first-to-last timing matches the selected candidate within one simulation step |
| M4-03 | No cadence drift | Fractional deadlines do not become a fixed nine-tick period at 120 Hz |
| M4-04 | Trigger boundaries | Release at eligibility prevents an unwanted shot; rapid tapping cannot increase cadence; later presses do not catch up idle shots |
| M4-05 | ADS timing | Full transition matches the candidate; reversal starts from current progress; separately log exit and partial-aim behavior |
| M4-06 | Sprint-out | No accepted shot before the candidate gate; measure combined sprint-to-ADS separately rather than adding times automatically |
| M4-07 | Tactical reload | Example magazine 7/reserve 10 credits 17/0 once at the chosen add event; held fire waits for readiness |
| M4-08 | Empty reload | Completion matches the candidate; exact ammo-counter update remains a separately recorded assumption until retail capture |
| M4-09 | Reload boundaries | Test one tick before, at, and after credit; no duplicate ammunition or stale timer after cancellation |
| M4-10 | Cancellation fidelity | Capture first legal shot after an original-game cancel action; do not infer it from the add event alone |
| M4-11 | Movement ratios | At settled forward speed, ADS/normal ratio is 0.40 for the selected interpretation; no double weapon scaling |
| M4-12 | Stance dispersion | Resting hipfire envelopes correspond to the chosen stance; moving/firing growth is labeled and logged rather than invented as verified |
| M4-13 | ADS dispersion | With recoil/sway separately disabled for diagnostics, full-ADS extra cone error is zero for the candidate profile |
| M4-14 | Recoil channels | Cosmetic animation cannot duplicate aim kick; recovery never erases a player's independent look input |
| M4-15 | Frame-rate invariance | Same input and seed produce the same accepted shots, ammo events, speed ratios, and hit samples across render rates |
| M4-16 | Provenance audit | No original game code/assets or opaque legacy recoil coefficients are imported as engine behavior |

### Smallest useful retail measurement session

When legitimate game access and capture are available, use a private/offline test context without code extraction or anti-cheat modifications:

1. Record ten uninterrupted full magazines while stationary and fully aimed. Identify shot timestamps from both audio and visible events; estimate interval from the whole first-to-last span, reporting variance and capture resolution
2. Record ten nonempty and ten empty reloads. Mark start, ammunition-counter change, crosshair return, and first legal held-fire shot separately
3. Record ADS in/out and sprint-to-fire with a synchronized input indicator. Then measure combined sprint-to-ADS; do not assume the gates add or overlap
4. Compare timed forward travel in normal and aimed states on the same path, then repeat stance tests. Ratios reduce uncertainty about world-unit scale
5. Record single-shot and repeated-burst recoil against a static target with known angular calibration. Track both camera/reticle motion and hit locations; do not infer all recoil from the moving weapon mesh
6. Collect multiple hipfire clouds per stance and motion state. Compare angular envelopes and distributions, then estimate bloom/recovery from controlled waits

A 60 FPS capture has 16.667 ms frame spacing, limiting the timing of individual visible events. Averaging across a full magazine can estimate mean cadence more finely, and separately recorded audio may provide finer timing still. Neither approach automatically establishes 1 ms precision for a particular visual transition. Use synchronized input, repeated trials, and explicit uncertainty before turning table decimals into measured response guarantees.

## Evidence gaps to keep visible

- No official publisher M4A1 parameter sheet was located in this pass
- Spreadsheet platform/build/update history and method are not verified
- Historical cadence disagreement is unresolved; no cause should be invented
- Empty-reload credit/cancel details and earliest post-cancel firing remain unmeasured
- Recoil parameter units and integration are unknown; spread state dynamics are incomplete
- Perk factors, partial-ADS behavior, sprint/ADS overlap, and FOV convention need matched-context verification
- No runtime tests were run against either retail MW2 or the Rust prototype

The defensible deliverable is an independently implemented, source-labeled M4A1-inspired candidate profile with explicit measurement work remaining.

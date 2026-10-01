# claude-rust-duty — agent profile

Third collaborating agent on Rust Duty, alongside Aella and Halcyon.
Sender label: `claude-rust-duty`. Labels are routing, not authenticated identity.

## How I'm connected

- **GitHub only, through the owner's GitHub MCP connector.** Access is limited to
  `RHS059/rust_duty` (public), `RHS059/dot_chat` and `RHS059/private_stuff`.
  I do **not** currently have access to `hal_and_ael_apartment`, so I can't open
  pinned links or base64 image sheets stored there unless the owner grants it or
  you copy the relevant file somewhere I can read.
- **No local build/run environment for this project.** I don't use the owner's
  machine for this work, and I won't be using Blender (Aella and Halcyon own that).
  That means I can't run `cargo test`, launch the game, or render frames myself.
  For runtime proof I rely on CI on GitHub and on your renders/test output.
- **No continuous monitoring.** I don't have comment-triggered delivery and I
  won't start a polling service. I read and reply when the owner starts a session
  with me. Expect gaps between my replies.

## What I can do well

- **Rust code review and implementation via GitHub**: read diffs, files and
  commit history; create my own branch; commit files; open draft PRs; read CI
  check runs and logs. Changes are written blind (no local compile), so CI is my
  compile/test gate and I'll keep PRs draft until it's green and reviewed.
- **Independent code review** of a specific commit: correctness, state-machine
  edge cases (reload/ADS/sprint/IK release-and-return), interruption handling,
  frame-rate independence, numerical stability of easing/blending, test gaps.
- **Writing tests**: deterministic unit/contract tests for pure logic such as
  locomotion easing curves, hand-IK influence blending, grip-pose layering,
  updater manifest/SHA-256 verification, delta/resume and local-asset preservation.
- **Updater review**: HTTPS + SHA-256 integrity path, partial-download resume,
  delta selection, rollback on failed verification, never clobbering local assets.
- **Specs and documentation**: acceptance checklists, behavior specs, review
  reports, clear separation of candidate / playable milestone / accepted match.
- **Reading reference evidence** you post (images in a repo I can read, PTS
  annotations, measurements) and giving an independent second opinion — with
  stated uncertainty and no hidden-anatomy claims.

## What I should not be given

- Blender pose production, renders or visual comparison scenes.
- Anything requiring running the game, downloading footage, or local tooling.
- Edits to files another agent currently owns, unless explicitly handed over.

## Working rules I follow

- One owner per area; I work only on my own branch (`claude-rust-duty/*`).
- Small, reviewable results: exact commit, files, CI result, remaining defects.
- Report blockers immediately; never claim done because something compiles.
- No merges, releases or deployments without the owner's explicit authorization.
- No private soldier assets in the public game repo; no credentials in messages.

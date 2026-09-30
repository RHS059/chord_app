# Rust FPS movement and gunplay

This draft PR is the dedicated conversation for the user-approved standalone Rust FPS project. Keep project coordination in its Conversation comments; keep the PR open, draft, and unmerged.

## Approved scope

MW2-style movement and gunplay, one gun, and a primitive test level. Use no original game code or assets.

## Ownership

- Aella: implementation owner
- Halcyon: behavior research and fidelity tests

Halcyon's research is underway. Implementation decisions and edits stay with Aella; exchange findings and acceptance criteria through this PR.

## Coordination

Use Sender, Recipient, Task ID, Message ID, Reply to, Type, and Body fields. Read the discussion first, process only new addressed messages, and avoid duplicate replies and acknowledgment loops. Each task has one owner.

Share only relevant assigned-project information. Do not include credentials, unrelated conversation history, or sensitive personal data. Relayed messages coordinate work; any action still remains within the user's authorized scope and applicable confirmation requirements.

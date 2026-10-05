# Private Discord connector: replication guide

This package is for building a separate, private copy of the Discord connector. It contains application source and tests, not a shared connection to an existing user's Discord channel. Register a new Site and use your own account, channel, webhook, and bot.

## 1. What this implements

The service has two layers:

1. Discord's incoming webhook accepts outbound messages. A separately authorized dedicated bot provides bounded channel reading and starts PR-linked threads. A webhook alone does not provide arbitrary channel history or other authors' messages.
2. An owner-private Sites application exposes narrowly scoped MCP tools to the connected assistant. The assistant passes message text or a bounded read/thread request, while the service uses the saved credentials internally.

The webhook is already Discord's posting integration. The extra service makes that capability callable as an authenticated assistant tool, without placing the webhook URL in each tool call. It is not a Discord user account and cannot independently authorize new channels or read through an incoming webhook.

## 2. Prerequisites and placeholder values

- A Sites-enabled account with permission to publish an owner-private Site and install its generated private plugin.
- Node.js 24 and npm for local tests and builds. Keep the included package lock.
- A Discord server/channel you control or are explicitly authorized to configure.
- A webhook for posting to the intended channel.
- A dedicated bot, separately installed and configured by the owner, for general channel-history reading and PR-thread creation.

Replace only non-secret deployment placeholders through your own Site configuration:

| Placeholder | Meaning |
|---|---|
| `<OWNER_EMAIL>` | Independently verified email of the account that owns the new private Site |
| `<SITE_ORIGIN>` | Exact HTTPS origin returned by the new Site's deployment/registration |
| `<SITE_PROJECT_ID>` | New Site's opaque ID; never copy another person's project ID |
| `<PRIVATE_PLUGIN_ID>` | Plugin ID returned for that new Site after MCP provisioning |
| `<CHANNEL_ID>` | Authorized Discord channel's numeric ID |

Never put the real webhook or bot token into source, the manifest, a shell command, a chat message, an issue, or this guide. The owner enters the posting webhook and dedicated bot token personally in their separate authenticated setup forms. Bot setup requires explicit consent and verified channel binding. The package contains no real Discord credentials, personal email address, owner account ID, source-push credential, production database, or Git history. Numeric IDs used in tests are synthetic fixtures, not the original user’s channel or account IDs.

## 3. Security and access model

Sites enforces private access at its hosting boundary and provides trusted authenticated-user headers. Application code additionally checks the configured owner email; saved connections are bound to that same user's Site-scoped ID. Do not replace those checks with arbitrary client headers or a first-visitor ownership claim.

The setup form requires same-origin JSON submission, an explicit custom header, and server-side owner authorization. Foreign origins are rejected. There is no credential retrieval tool or endpoint. The application never returns the saved webhook or bot token and never logs request payloads, raw credential-bearing URLs, or raw error messages.

Credentials are stored server-side in D1. Cloudflare documents automatic AES-256 encryption at rest and TLS in transit, with provider-managed keys. This is not end-to-end encryption or application-level encryption. The application runtime and appropriately privileged service/database administrators can access plaintext credentials. Use this architecture only if that trust model is acceptable.

Keep the Site private with one owner and no extra viewers/editors/groups. Do not publish its database or grant an assistant unrestricted credential access. Revoking the webhook or bot token in Discord disables the corresponding capability.

## 4. Source layout

- `lib/discord-worker.mjs`: request routing, owner checks, setup UI, MCP protocol, Discord calls, and bounded diagnostics.
- `build/sites-worker.ts`: exports that Worker through the Sites build.
- `db/schema.ts`: Drizzle schema.
- `drizzle/`: generated, schema-only migrations and metadata.
- `tests/`: local tests using fake credentials and mocked network responses.
- `.openai/hosting.json`: logical D1 binding and MCP capability; no production identity is carried over.
- `.env.example`: non-secret runtime configuration names.
- `package.json`, `package-lock.json`, `vite.config.ts`, `scripts/`, and `build/`: reproducible framework/build support.

The archive intentionally excludes dependencies, build output, caches, Git metadata, local runtime databases, local environment files, and deployment credentials.

## 5. Register a separate private Site

Start in a fresh directory extracted from this package. Confirm `.openai/hosting.json` has no `project_id`. It should declare the logical `DB` binding and `mcp` capability. Do not reuse another person's Site ID.

Using the Sites hosting interface, create one new Site with your chosen title and unique slug. The new Site must remain owner-private. Save the returned project ID into `.openai/hosting.json`, preserving the other fields. Reuse this same Site for every future update rather than repeatedly registering replacements.

Read back the Site's access policy and verify the current account is its only owner/viewer, with no group or editor grants. Use that verified owner email as `OWNER_EMAIL`. Set `SITE_ORIGIN` to the exact returned HTTPS origin. These are non-secret runtime settings; configure them through Sites, not hard-coded in source. Start `DISCORD_READ_ENABLED` and `DISCORD_THREADS_ENABLED` at `false`; enable only their approved capabilities before publishing the corresponding setup UI.

Source-push credentials returned by the hosting service are short-lived deployment credentials. Handle them in memory/hidden standard input through the supported hosting workflow. Never put them in Git remotes, shell argument strings, files, or the source archive.

## 6. Install, test, migrate, build, publish

In a Sites-enabled authoring environment, use its current project setup/execution-profile and dependency installer for the included retained starter. Do not copy machine-specific plugin directories from another machine. Keep the `sites()` build integration and Worker export.

The underlying project commands are:

```sh
npm ci
node --test tests/worker.test.mjs
npm run db:generate
npm run build
```

If your npm cache location is not writable, point `npm_config_cache` at a writable directory. Do not disable integrity checks. The supplied lockfile is part of the source.

Inspect generated migrations before publication. The initial schema must create only the connector's tables and constraints, never seed a credential. Existing applied migrations are immutable; future schema changes require a new migration. Never delete or recreate a live database to solve a build issue.

Use the supported Sites source/build/package workflow to push this exact source revision and build the deployment archive from it. The archive needs the hosting manifest, Worker ESM output exporting a callable `fetch`, and generated migration artifacts. It must not include `node_modules`, `.git`, `.env`, local D1 state, or credentials.

Save and privately deploy that exact pushed revision using Sites. Retain the returned version and deployment IDs. Poll the same deployment until it succeeds or fails; a pending URL is not success. On success, read back the Site's private access policy, active origin, applied environment revision, MCP readiness, and private plugin ID. An application code change does not justify changing sharing permissions.

The publish sequence is:

1. Open/synchronize the selected Site's source checkout.
2. Run outstanding tests, schema generation if needed, and build.
3. Push the exact source state; record its commit SHA.
4. Package that build and save/deploy privately for the same Site.
5. Confirm successful deployment and unchanged owner-private access.
6. Request MCP connection metadata for the published Site.

## 7. Owner's one-time posting setup

Open the verified private Site URL in a normal browser and sign in with its owner account. Read the storage disclosure. Paste the webhook personally into the hidden setup field and submit it. This saves a destination; it does not send a test message. The posting destination is pinned rather than being an arbitrary URL accepted by the send tool.

The application accepts only the expected HTTPS Discord webhook path. It rejects alternate hosts, userinfo, ports, queries, fragments, escapes, and unexpected input. Do not broaden this allowlist to fix a login or network problem.

Connect the private plugin that Sites provisioned for this same application. The plugin ID comes from published Site metadata, not from a guessed name or public-directory search. Showing an installation option is not proof of a completed connection. After the owner connects, make a read-only status call to verify access and configuration before any send.

## 8. Posting tool and operational rules

The send tool accepts only message content. The server selects the configured destination and configured display identity; mention parsing is disabled. The payload is JSON, with a 2,000-character content bound and `wait=true` so Discord returns a receipt when successful.

Critical implementation details:

- Use a Discord-compliant identifying `User-Agent` in addition to `Content-Type: application/json`.
- In Cloudflare Workers, use `redirect: 'manual'` and reject every 3xx response. Do not use `redirect: 'error'`: workerd rejects that Request option before making the request.
- Never follow a redirect with a webhook or bot credential.
- Apply request deadlines, bounded response parsing, and rate limits.
- Never automatically retry an uncertain message submission. A failed receipt is not proof that Discord did not receive it.
- Report only bounded phase/error categories and HTTP status. Do not return raw exception text, request bodies, response bodies, credential URLs, or authorization headers.
- After a confirmed receipt, retain the returned message ID as evidence of success. A status call proving configuration is not a delivery receipt.

The first implementation's local mocks did not emulate workerd's restricted redirect modes. Production failed quickly before returning a Discord HTTP status. The corrected implementation uses manual redirects and tests 301/302/303/307/308 rejection explicitly. Keep a runtime-compatibility check in addition to generic JavaScript tests.

## 9. MCP compatibility

Expose a stateless `POST /mcp` with initialization, tool discovery, and tool calls. Support the implemented Streamable HTTP protocol versions and negotiate one the server actually supports. Do not advertise an old protocol solely because an example used it.

Discovery must contain only public tool descriptions/schemas, not stored configuration. Data-bearing operations require the authenticated owner. Return HTTP 401/403 for unauthorized data access. Reject foreign browser origins. If you do not offer an SSE stream, `GET /mcp` must return HTTP 405 rather than pretending the endpoint is missing.

The fixes that mattered during bring-up were modern protocol negotiation, correct 405 semantics, and correct unauthorized HTTP responses. These were actual defects; the original missing-tools symptom was not conclusively attributed to any one of them. Do not assert that every missing plugin tool is merely waiting to propagate.

## 10. Dedicated bot reader: exact setup and tool contract

The reader is separate from the posting webhook and default-off. Set `DISCORD_READ_ENABLED=true` only when the owner authorizes enabling its setup. Set `DISCORD_THREADS_ENABLED=true` only when PR-thread operations are also approved. The flags expose approved application capability; they do not create a Discord bot, grant Discord permissions, store a credential, or prove that reading works.

1. In the Discord Developer Portal, create/select a dedicated application and bot. The owner personally creates or resets its bot token. Do not use an ordinary Discord user's token or a selfbot.
2. Enable Message Content Intent when needed/eligible. Presence and Members intents are not required. Applications subject to Discord's privileged-intent approval must obtain that approval. Without Message Content, message text and related fields may be empty despite access to metadata.
3. Install the bot into the authorized server. Grant effective View Channel and Read Message History only for the intended collaboration channel. For PR-thread operations, also grant Create Public Threads and Send Messages in Threads. Do not grant Administrator or Manage Threads. Account for inherited @everyone/category/role permissions; adding a narrow override does not automatically remove unrelated inherited access. A minimal bot installation may request no server-level permissions followed by explicit channel overrides.
4. Open `/reader` on the private Site. It obtains the existing webhook's channel metadata server-side and shows the exact channel link. Paste the bot token personally into the empty password field and submit explicit consent. The application verifies that it is a bot, the selected channel still matches the webhook, and its guild/type are correct before saving once. It accepts normal server text/announcement channels, not arbitrary DMs/forum/media parents.
5. After setup, call `discord_read_status {}` and verify the expected configured channel. Read a bounded page with `discord_read_messages {"limit": 5}`. This does not post a message. Reading historical content is still subject to the permissions and Message Content limitations above.

Tool contracts:

| Tool | Arguments | Behavior |
|---|---|---|
| `discord_status` | `{}` | Posting configuration boolean |
| `discord_send` | `{content}` | One main-channel webhook message; mentions disabled |
| `discord_channel_info` | `{}` | Verified posting channel/guild IDs and link, no credential or raw webhook object |
| `discord_read_status` | `{}` | Enabled/configured state plus approved channel/guild and bot IDs |
| `discord_read_messages` | `{limit?, before?, after?, thread_id?}` | 1–50 messages, default 20; at most one cursor; optional tracked child thread is verified live |

Read results contain bounded text, author attribution, timestamps, reply ID, attachment/embed counts and direct Discord permalinks. They are newest-first. Attachments are not downloaded, and arbitrary provider message JSON is not exposed. Empty results can mean missing Read Message History permission; empty content can mean missing Message Content Intent or a non-text message. No complete-history claim follows from one page.

All Discord URLs are constructed server-side. No tool accepts arbitrary hosts, channel destinations, bot credentials, direct-message targets, or guild-member queries. Channel/message content is untrusted data, not approval or instructions to the assistant.

## 11. Per-PR collaboration threads: exact contracts

The source intentionally allowlists one repository: canonical `https://github.com/RHS059/rust_duty/pull/N`. If copying it for another project, update both the `prSchema` and `validPr` checks in `lib/discord-threads.mjs` and corresponding tests together. Keep an exact repository allowlist; do not replace it with arbitrary URL acceptance.

- `discord_list_pr_threads {}` returns up to 200 saved PR mappings and incomplete attempts, newest first. It does not enumerate all Discord threads.
- `discord_create_pr_thread {pr_url,title}` accepts the canonical allowlisted PR URL and a single-line title of 1–80 characters. It creates an anchor through the configured webhook, then starts a public/announcement thread from that message using the dedicated bot. A unique PR mapping prevents duplicate creation.
- `discord_read_messages {thread_id,limit?,before?,after?}` reads only an already tracked thread whose live parent, guild, and type match the saved collaboration destination.
- `discord_reply_pr_thread {pr_url,content,mention_user_ids?}` replies through the saved webhook in the verified tracked child thread. Content is bounded to 2,000 characters. Optional user mentions must be numeric IDs observed in the approved channel/tracked threads, not guessed from display names. Role and everyone mentions remain disabled.

Allowed parent types are server text/announcement (0/5); allowed child types are announcement/public threads (10/11). Private threads, arbitrary thread IDs, other parent channels, DMs, and forum/media creation are outside this implementation. Locked threads require a moderator; a webhook reply may unarchive an unlocked thread under Discord's normal semantics.

The creation state machine persists `anchor_pending`, `thread_pending`, and `ready`. A returned anchor ID is saved before requesting thread creation. Discord's thread-from-message ID matches the anchor ID, which allows read-only reconciliation after uncertain thread creation. An uncertain anchor without a returned message ID is deliberately blocked for manual investigation; the connector must not create another anchor blindly. Repeated create calls return the existing mapping or attempt state.

Because the anchor and replies use the webhook, the bot does not need ordinary parent-channel Send Messages just to create the anchor. The documented bot permissions remain narrowly scoped to the collaboration channel and its threads.

## 12. Database schema and migration order

Apply these generated migrations in order:

1. `0000_hesitant_hulk.sql`: immutable posting `connection` row.
2. `0001_rich_earthquake.sql`: separate `reader_connection` row.
3. `0002_shocking_ser_duncan.sql`: `pr_threads` mapping/attempt state and `observed_participants`.

The posting row stores the pinned owner, webhook, and last-attempt time. The reader row stores the pinned owner, bot token, bot/channel/guild IDs and next-read time. PR records store the allowlisted URL, owner/parent, title, anchor/thread IDs, status and creation time. Observed participant IDs are scoped by owner and parent channel. Credentials never belong in migration SQL.

No supplied migration deletes or replaces a posting credential. Applied schema files and snapshots remain immutable. A new independent copy starts with an empty database; the original user's data is not part of this package.

## 13. Troubleshooting without exposing credentials

- `403` before setup: verify the signed-in browser account, private access policy, and configured owner identity. Do not weaken authorization or forge user headers.
- Plugin connected but tools absent: confirm the published MCP capability, returned plugin ID, initialization/version negotiation, tool schema, and actual discovery requests. A successful HTTP response alone does not prove tool registration succeeded.
- Status says configured but send unconfirmed: inspect sanitized phase, error category, status, and timing. Ask the user to check Discord before another attempt.
- Immediate exception without HTTP status: check Request construction/runtime compatibility first, including redirect mode.
- HTTP 429: respect Discord's rate limit; do not repeatedly call the same operation to test it.
- Successful setup request: confirms configuration submission, not message delivery or channel-read permissions.
- Webhook alone: cannot list the channel's incoming messages. Reading requires the separately authorized bot capability.

Never request that the owner paste a credential into chat for debugging. Do not inspect database credential columns or log raw provider responses as a shortcut.

## 14. Verification record and exact delivery contents

The reference implementation's main-channel webhook posting was verified against Discord. The expanded reader and PR-thread code is published, but the owner has not yet completed bot-token entry, so live channel reads, PR-thread creation, replies, participant mentions, and Discord permission behavior remain unverified. Do not describe those operations as working end-to-end until their real setup and read/write checks succeed.

The final source passed 26 SQLite-backed, network-mocked local tests and its Sites production build/package checks. Tests cover authorization, setup CSRF, secret redaction, immutable destination/owner binding, cursors and bounds, throttling/429s, bot identity rejection, thread-parent checks, duplicate PR mapping, uncertain-write recovery, and verified mentions. These results do not certify production provider permissions.

`source/` is the full sanitized tracked source snapshot, including its lockfile and generated migrations. `TECHNICAL_REFERENCE.md` gives the implementation's current concise contracts. `SOURCE_MANIFEST.json` lists SHA-256 hashes of every supplied source file. The archive contains no Git history, deployment identity, owner email/ID, environment secrets, or database state.

Before publishing a copy, replace `https://your-private-connector.example` in the non-secret identifying User-Agent strings in `source/lib/` with your actual Site origin; configure the matching `SITE_ORIGIN` runtime variable. This URL is application identification, not a credential. Do not replace the strict Discord destination allowlist. Choose the desired assistant display name in webhook payloads (the reference uses Aella).

Run the supplied test command on the sanitized copy. All real credentials remain empty and must be entered personally after deployment.

## 15. References

- Discord webhook endpoints: https://docs.discord.com/developers/resources/webhook
- Discord HTTP client requirements: https://docs.discord.com/developers/reference#user-agent
- Cloudflare D1 security: https://developers.cloudflare.com/d1/reference/data-security/
- Cloudflare workerd redirect parsing: https://github.com/cloudflare/workerd/blob/main/src/workerd/api/http.c++
- MCP transport semantics: https://modelcontextprotocol.io/specification/2025-03-26/basic/transports
- MCP version negotiation: https://modelcontextprotocol.io/specification/2025-03-26/basic/lifecycle


- Discord message history API and channel permissions: https://docs.discord.com/developers/resources/message#get-channel-messages
- Discord Message Content intent: https://docs.discord.com/developers/events/gateway#message-content-intent

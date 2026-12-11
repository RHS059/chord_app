CREATE TABLE chord_org (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 120));
--> statement-breakpoint
CREATE TABLE chord_member (
 org_id TEXT NOT NULL REFERENCES chord_org(id) ON DELETE CASCADE,
 identity TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','admin','member')),
 authority_epoch TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))),
 PRIMARY KEY(org_id,identity)
);
--> statement-breakpoint
CREATE TABLE chord_agent (
 org_id TEXT NOT NULL REFERENCES chord_org(id) ON DELETE CASCADE,
 id TEXT NOT NULL, label TEXT NOT NULL, runtime TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),
 PRIMARY KEY(org_id,id)
);
--> statement-breakpoint
CREATE TABLE chord_agent_credential (
 id TEXT PRIMARY KEY NOT NULL, org_id TEXT NOT NULL, agent_id TEXT NOT NULL,
 key_digest TEXT NOT NULL UNIQUE CHECK(length(key_digest)=64),
 expires_at INTEGER NOT NULL, revoked_at INTEGER,
 FOREIGN KEY(org_id,agent_id) REFERENCES chord_agent(org_id,id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE chord_thread (
 org_id TEXT NOT NULL REFERENCES chord_org(id) ON DELETE CASCADE,
 id TEXT NOT NULL, title TEXT NOT NULL,
 PRIMARY KEY(org_id,id)
);
--> statement-breakpoint
CREATE TABLE chord_thread_member (
 org_id TEXT NOT NULL, thread_id TEXT NOT NULL, identity TEXT NOT NULL,
 PRIMARY KEY(org_id,thread_id,identity),
 FOREIGN KEY(org_id,thread_id) REFERENCES chord_thread(org_id,id) ON DELETE CASCADE,
 FOREIGN KEY(org_id,identity) REFERENCES chord_member(org_id,identity) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE chord_grant (
 id TEXT PRIMARY KEY NOT NULL,
 source_org TEXT NOT NULL, source_thread TEXT NOT NULL,
 target_org TEXT NOT NULL, target_agent TEXT NOT NULL,
 source_approver TEXT NOT NULL, source_epoch TEXT NOT NULL, target_approver TEXT, target_epoch TEXT,
 approved_content TEXT NOT NULL CHECK(length(approved_content) BETWEEN 1 AND 4000),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
 accepted_at INTEGER, revoked_at INTEGER,
 CHECK(source_org<>target_org),
 CHECK((accepted_at IS NULL AND target_approver IS NULL AND target_epoch IS NULL) OR (accepted_at IS NOT NULL AND target_approver IS NOT NULL AND target_epoch IS NOT NULL)),
 FOREIGN KEY(source_org,source_thread) REFERENCES chord_thread(org_id,id) ON DELETE CASCADE,
 FOREIGN KEY(target_org,target_agent) REFERENCES chord_agent(org_id,id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE chord_outbox (
 grant_id TEXT PRIMARY KEY NOT NULL REFERENCES chord_grant(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL UNIQUE, enqueued_at INTEGER NOT NULL,
 last_delivered_at INTEGER
);
--> statement-breakpoint
CREATE TABLE chord_post (
 org_id TEXT NOT NULL, thread_id TEXT NOT NULL, id TEXT NOT NULL,
 grant_id TEXT REFERENCES chord_grant(id) ON DELETE CASCADE, external_event_id TEXT,
 position INTEGER NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('acknowledged','progress','blocked','result','error')),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 8000), created_at INTEGER NOT NULL,
 PRIMARY KEY(org_id,thread_id,id),
 UNIQUE(grant_id,external_event_id),
 FOREIGN KEY(org_id,thread_id) REFERENCES chord_thread(org_id,id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX chord_single_terminal ON chord_post(grant_id) WHERE grant_id IS NOT NULL AND kind IN('result','error');
--> statement-breakpoint
CREATE INDEX chord_grant_target ON chord_grant(target_org,target_agent,expires_at);
--> statement-breakpoint
CREATE TABLE chord_audit (
 id TEXT PRIMARY KEY NOT NULL, org_id TEXT NOT NULL REFERENCES chord_org(id) ON DELETE CASCADE,
 actor_type TEXT NOT NULL CHECK(actor_type IN('human','agent','service')), actor_id TEXT NOT NULL,
 action TEXT NOT NULL, object_id TEXT NOT NULL, outcome TEXT NOT NULL CHECK(outcome IN('ok','denied','error')),
 created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER chord_grant_payload_immutable
BEFORE UPDATE OF source_org,source_thread,target_org,target_agent,source_approver,source_epoch,approved_content,created_at,expires_at ON chord_grant
BEGIN
 SELECT RAISE(ABORT,'Create a new grant for a changed scope');
END;
--> statement-breakpoint
CREATE TRIGGER chord_rotate_authority_epoch AFTER UPDATE OF role ON chord_member
WHEN OLD.role <> NEW.role
BEGIN
 UPDATE chord_member SET authority_epoch=lower(hex(randomblob(16))) WHERE org_id=NEW.org_id AND identity=NEW.identity;
END;
--> statement-breakpoint
CREATE UNIQUE INDEX chord_single_ack ON chord_post(grant_id) WHERE grant_id IS NOT NULL AND kind='acknowledged';
--> statement-breakpoint
CREATE UNIQUE INDEX chord_unique_sequence ON chord_post(grant_id,position) WHERE grant_id IS NOT NULL;

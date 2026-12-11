-- Assign a persistent non-reused feed cursor separate from per-grant event positions.
CREATE TABLE chord_post_feed (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 org_id TEXT NOT NULL, thread_id TEXT NOT NULL, post_id TEXT NOT NULL,
 UNIQUE(org_id,thread_id,post_id),
 FOREIGN KEY(org_id,thread_id,post_id) REFERENCES chord_post(org_id,thread_id,id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX chord_thread_feed ON chord_post_feed(org_id,thread_id,seq);
--> statement-breakpoint
INSERT INTO chord_post_feed(org_id,thread_id,post_id) SELECT org_id,thread_id,id FROM chord_post ORDER BY created_at,grant_id,position,rowid;
--> statement-breakpoint
CREATE TRIGGER chord_index_new_post AFTER INSERT ON chord_post
BEGIN
 INSERT INTO chord_post_feed(org_id,thread_id,post_id) VALUES(NEW.org_id,NEW.thread_id,NEW.id);
END;
--> statement-breakpoint
-- A recipient approval and delivery intent must be the same statement, not just a batch.
CREATE TRIGGER chord_enqueue_at_acceptance
AFTER UPDATE OF accepted_at ON chord_grant
WHEN OLD.accepted_at IS NULL AND NEW.accepted_at IS NOT NULL
BEGIN
 INSERT INTO chord_outbox(grant_id,event_id,enqueued_at) VALUES(NEW.id,lower(hex(randomblob(16))),NEW.accepted_at);
END;

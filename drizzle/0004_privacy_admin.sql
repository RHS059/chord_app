-- Membership leave is not a full account deletion. Actions are server-authored only.
CREATE TABLE chord_membership_exit (
 request_id TEXT PRIMARY KEY NOT NULL,
 org_id TEXT NOT NULL REFERENCES chord_org(id) ON DELETE CASCADE,
 membership_epoch TEXT NOT NULL,
 identity TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT(unixepoch()),
 UNIQUE(org_id,membership_epoch)
);
--> statement-breakpoint
CREATE TRIGGER chord_apply_membership_exit
AFTER INSERT ON chord_membership_exit
BEGIN
 UPDATE chord_grant SET revoked_at=unixepoch()
 WHERE revoked_at IS NULL AND ((source_org=NEW.org_id AND source_approver=NEW.identity)
 OR (target_org=NEW.org_id AND target_approver=NEW.identity));
 DELETE FROM chord_member WHERE org_id=NEW.org_id AND identity=NEW.identity AND authority_epoch=NEW.membership_epoch;
 INSERT INTO chord_audit(id,org_id,actor_type,actor_id,action,object_id,outcome,created_at)
 VALUES(NEW.request_id,NEW.org_id,'human','redacted','membership.left',NEW.membership_epoch,'ok',unixepoch());
 -- Record non-account request correlation, never the departing identity.
 UPDATE chord_membership_exit SET identity='redacted' WHERE request_id=NEW.request_id;
END;

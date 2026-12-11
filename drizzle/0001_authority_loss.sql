-- Losing the source thread, even briefly, makes old grants terminal.
-- Existing grants cannot be retrospectively assessed for prior removals; use a fresh empty stage or revoke them during migration.
CREATE TRIGGER chord_revoke_on_source_thread_loss
AFTER DELETE ON chord_thread_member
BEGIN
 UPDATE chord_grant SET revoked_at=unixepoch() WHERE source_org=OLD.org_id AND source_thread=OLD.thread_id AND source_approver=OLD.identity AND revoked_at IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER chord_revoke_on_receiver_disabled
AFTER UPDATE OF enabled ON chord_agent
WHEN OLD.enabled=1 AND NEW.enabled=0
BEGIN
 UPDATE chord_grant SET revoked_at=unixepoch() WHERE target_org=OLD.org_id AND target_agent=OLD.id AND revoked_at IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER chord_grant_revocation_terminal
BEFORE UPDATE OF revoked_at ON chord_grant
WHEN OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS NOT OLD.revoked_at
BEGIN
 SELECT RAISE(ABORT,'Issue a new grant');
END;
--> statement-breakpoint
CREATE TRIGGER chord_credential_revocation_terminal
BEFORE UPDATE OF revoked_at ON chord_agent_credential
WHEN OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS NOT OLD.revoked_at
BEGIN
 SELECT RAISE(ABORT,'Issue a new credential');
END;

ALTER TABLE chord_grant ADD COLUMN declined_at INTEGER;
--> statement-breakpoint
CREATE TRIGGER chord_decline_is_terminal
BEFORE UPDATE OF declined_at ON chord_grant
WHEN OLD.declined_at IS NOT NULL OR (NEW.declined_at IS NOT NULL AND (NEW.accepted_at IS NOT NULL OR NEW.revoked_at IS NOT NULL))
BEGIN
 SELECT RAISE(ABORT,'Issue a new invitation');
END;
--> statement-breakpoint
CREATE TRIGGER chord_decline_prevents_acceptance
BEFORE UPDATE OF accepted_at ON chord_grant
WHEN NEW.accepted_at IS NOT NULL AND NEW.declined_at IS NOT NULL
BEGIN
 SELECT RAISE(ABORT,'Issue a new invitation');
END;

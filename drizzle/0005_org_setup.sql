CREATE TABLE chord_org_bootstrap (
 identity TEXT PRIMARY KEY NOT NULL,
 org_id TEXT NOT NULL UNIQUE,
 label TEXT NOT NULL CHECK(length(label) BETWEEN 1 AND 120),
 created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
--> statement-breakpoint
CREATE TRIGGER chord_create_org_once AFTER INSERT ON chord_org_bootstrap
BEGIN
 INSERT INTO chord_org VALUES(NEW.org_id,NEW.label);
 INSERT INTO chord_member(org_id,identity,role) VALUES(NEW.org_id,NEW.identity,'owner');
 INSERT INTO chord_thread(org_id,id,title) VALUES(NEW.org_id,'workspace','First brief');
 INSERT INTO chord_thread_member(org_id,thread_id,identity) VALUES(NEW.org_id,'workspace',NEW.identity);
 INSERT INTO chord_audit VALUES(NEW.org_id,NEW.org_id,'human','redacted','organization.created',NEW.org_id,'ok',unixepoch());
END;

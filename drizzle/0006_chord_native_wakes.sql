CREATE TABLE IF NOT EXISTS chord_native_wake_subscription (
 owner TEXT NOT NULL, handle TEXT NOT NULL, id TEXT NOT NULL, url TEXT NOT NULL,
 secret TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY (owner,handle)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS chord_native_wake_limit (
 owner TEXT NOT NULL, handle TEXT NOT NULL, action TEXT NOT NULL, next_at INTEGER NOT NULL,
 PRIMARY KEY (owner,handle,action)
);

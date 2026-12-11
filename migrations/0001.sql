CREATE TABLE accounts (name TEXT PRIMARY KEY, salt TEXT NOT NULL, digest TEXT NOT NULL, room TEXT NOT NULL, slot INTEGER NOT NULL UNIQUE CHECK(slot IN (1,2)));
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
--> statement-breakpoint
CREATE TABLE plans (id TEXT PRIMARY KEY, room TEXT NOT NULL, title TEXT NOT NULL, details TEXT NOT NULL, place TEXT NOT NULL, lat REAL, lon REAL, day TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, author TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX plans_room ON plans(room);
--> statement-breakpoint
CREATE TABLE attempts (key TEXT PRIMARY KEY, n INTEGER NOT NULL);

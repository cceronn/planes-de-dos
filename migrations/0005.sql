CREATE TABLE push_keys (id INTEGER PRIMARY KEY CHECK(id=1), private_jwk TEXT NOT NULL, public_key TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE push_devices (endpoint TEXT PRIMARY KEY, session_hash TEXT NOT NULL REFERENCES sessions(token) ON DELETE CASCADE, p256dh TEXT NOT NULL, auth TEXT NOT NULL);

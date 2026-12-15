CREATE TABLE recovery_devices (
 token TEXT PRIMARY KEY,
 slot INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER sync_account_name AFTER UPDATE OF name ON accounts
WHEN OLD.name <> NEW.name
BEGIN
 UPDATE memories SET author=NEW.name WHERE author=OLD.name;
 UPDATE plans SET author=NEW.name WHERE author=OLD.name AND room=OLD.room;
 UPDATE sessions SET name=NEW.name WHERE name=OLD.name;
END;

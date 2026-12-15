-- Nuevos datos privados. Las migraciones anteriores siguen siendo válidas.
CREATE TABLE home_places(room TEXT PRIMARY KEY,name TEXT NOT NULL,lat REAL NOT NULL CHECK(abs(lat)<=90),lon REAL NOT NULL CHECK(abs(lon)<=180));
CREATE TABLE gallery_chunks(room TEXT NOT NULL, photo TEXT NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(room,photo,part)) WITHOUT ROWID;
CREATE TABLE attempt_expiry(key TEXT PRIMARY KEY REFERENCES attempts(key) ON DELETE CASCADE,expires INTEGER NOT NULL);
INSERT INTO attempt_expiry SELECT key,unixepoch()+1200 FROM attempts;
CREATE TRIGGER expire_attempt AFTER INSERT ON attempts BEGIN
 INSERT INTO attempt_expiry VALUES(NEW.key,unixepoch()+1200);
END;
CREATE INDEX attempt_by_expiry ON attempt_expiry(expires);
CREATE INDEX sessions_by_expiry ON sessions(expires);
CREATE INDEX devices_by_session ON push_devices(session_hash);
CREATE INDEX plans_by_completion ON plans(completion_id);
CREATE TABLE archived_completions(
 completion_id TEXT PRIMARY KEY,plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
 realized TEXT, archived_at INTEGER
);
INSERT OR IGNORE INTO archived_completions
 SELECT m.completion_id,m.plan_id,NULL,NULL FROM memories m JOIN plans p ON m.plan_id=p.id
 WHERE m.completion_id IS NOT p.completion_id;
CREATE TRIGGER archive_completion AFTER UPDATE OF completion_id ON plans
 WHEN OLD.completion_id IS NOT NULL AND NEW.completion_id IS NULL
 BEGIN
 INSERT OR IGNORE INTO archived_completions VALUES(OLD.completion_id,OLD.id,OLD.realized,unixepoch());
 END;
UPDATE plans SET realized=NULL WHERE done=0 AND realized IS NOT NULL;

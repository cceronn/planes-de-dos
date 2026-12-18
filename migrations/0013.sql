CREATE TABLE signal_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 room TEXT NOT NULL,
 slot INTEGER NOT NULL CHECK(slot IN (1,2)),
 kind INTEGER NOT NULL CHECK(kind BETWEEN 0 AND 15),
 sent_at INTEGER NOT NULL
);
CREATE INDEX signal_events_room ON signal_events(room,id DESC);
CREATE INDEX signal_events_expiry ON signal_events(sent_at);
CREATE TRIGGER count_signal_event AFTER INSERT ON signal_events BEGIN
 INSERT INTO signal_counts(room,total,counts,last1,last2)
 VALUES(NEW.room,1,json_object('s'||NEW.kind,1),
   CASE WHEN NEW.slot=1 THEN NEW.sent_at ELSE 0 END,
   CASE WHEN NEW.slot=2 THEN NEW.sent_at ELSE 0 END)
 ON CONFLICT(room) DO UPDATE SET total=total+1,
   counts=json_set(counts,'$.s'||NEW.kind,coalesce(json_extract(counts,'$.s'||NEW.kind),0)+1),
   last1=CASE WHEN NEW.slot=1 THEN NEW.sent_at ELSE last1 END,
   last2=CASE WHEN NEW.slot=2 THEN NEW.sent_at ELSE last2 END;
END;

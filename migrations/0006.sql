ALTER TABLE plans ADD COLUMN surprise INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE plans ADD COLUMN letter TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE surprises(
 id TEXT PRIMARY KEY, room TEXT NOT NULL, slot INTEGER NOT NULL,
 title TEXT NOT NULL, details TEXT NOT NULL, place TEXT NOT NULL, lat REAL, lon REAL,
 dress TEXT, bring TEXT, message TEXT, letter TEXT, reveal INTEGER NOT NULL,
 origin TEXT NOT NULL, reminded INTEGER DEFAULT 0, announced INTEGER DEFAULT 0,
 opened INTEGER DEFAULT 0, UNIQUE(room,slot)
);
--> statement-breakpoint
CREATE TRIGGER unwrap AFTER UPDATE OF opened ON surprises WHEN NEW.opened=1
BEGIN
 INSERT INTO plans(id,room,title,details,place,lat,lon,day,author,surprise,letter)
 VALUES(NEW.id,NEW.room,NEW.title,trim(NEW.details ||
 CASE WHEN NEW.message<>'' THEN char(10)||NEW.message ELSE '' END ||
 CASE WHEN NEW.dress<>'' THEN char(10)||'Vestimenta · '||NEW.dress ELSE '' END ||
 CASE WHEN NEW.bring<>'' THEN char(10)||'Qué llevar · '||NEW.bring ELSE '' END,char(10)),NEW.place,NEW.lat,NEW.lon,'',
 (SELECT name FROM accounts WHERE room=NEW.room AND slot=NEW.slot),1,NEW.letter);
 DELETE FROM surprises WHERE id=NEW.id;
END;

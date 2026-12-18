-- Temporary ownership records for photos uploaded before saving a memory.
CREATE TABLE photo_uploads (
  id TEXT PRIMARY KEY,
  room TEXT NOT NULL,
  author TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX photo_uploads_by_owner ON photo_uploads(room, author);

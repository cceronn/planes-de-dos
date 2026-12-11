ALTER TABLE accounts ADD COLUMN gift_seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE plans ADD COLUMN completion_id TEXT;

CREATE TABLE memories (
  completion_id TEXT NOT NULL,
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  author TEXT NOT NULL REFERENCES accounts(name),
  felt TEXT NOT NULL CHECK(length(trim(felt)) > 0),
  liked TEXT NOT NULL,
  disliked TEXT NOT NULL,
  improve TEXT NOT NULL,
  photo TEXT,
  PRIMARY KEY (completion_id, author)
);

CREATE INDEX memories_plan ON memories(plan_id);

-- Gästebuch / Feedback: kurze Einträge angemeldeter Spieler, Admins können löschen
CREATE TABLE IF NOT EXISTS guestbook (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS guestbook_user ON guestbook (user_id, id);

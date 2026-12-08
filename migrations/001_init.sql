-- Benutzer (Anmeldung mit Google) und Spielstände
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  picture TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL,
  last_login_ip TEXT NOT NULL DEFAULT ''
);

-- aktueller Spielstand je Benutzer; rev zählt hoch, damit Geräte Konflikte erkennen
CREATE TABLE IF NOT EXISTS saves (
  user_id INTEGER NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rev INTEGER NOT NULL,
  data BLOB NOT NULL,
  size INTEGER NOT NULL,
  game_version TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- ältere Stände als Sicherung (die letzten 10 je Benutzer)
CREATE TABLE IF NOT EXISTS save_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rev INTEGER NOT NULL,
  data BLOB NOT NULL,
  game_version TEXT NOT NULL DEFAULT '',
  saved_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS save_history_user ON save_history (user_id, id);

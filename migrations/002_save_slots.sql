-- Mehrere Spielstände je Benutzer (Plätze 1–5). Die alte Tabelle saves bleibt unverändert liegen;
-- ihr Inhalt wird einmalig als Platz 1 übernommen (wiederholbar: OR IGNORE bzw. nur wenn noch leer).
CREATE TABLE IF NOT EXISTS save_slots (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 5),
  rev INTEGER NOT NULL,
  data BLOB NOT NULL,
  size INTEGER NOT NULL,
  info TEXT NOT NULL DEFAULT '',
  game_version TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, slot)
);

INSERT OR IGNORE INTO save_slots (user_id, slot, rev, data, size, game_version, updated_at)
  SELECT user_id, 1, rev, data, size, game_version, updated_at FROM saves;

-- ältere Stände als Sicherung (die letzten 10 je Platz)
CREATE TABLE IF NOT EXISTS save_slot_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  rev INTEGER NOT NULL,
  data BLOB NOT NULL,
  game_version TEXT NOT NULL DEFAULT '',
  saved_at TEXT NOT NULL
);

INSERT INTO save_slot_history (user_id, slot, rev, data, game_version, saved_at)
  SELECT user_id, 1, rev, data, game_version, saved_at FROM save_history
  WHERE NOT EXISTS (SELECT 1 FROM save_slot_history);

CREATE INDEX IF NOT EXISTS save_slot_history_user ON save_slot_history (user_id, slot, id);

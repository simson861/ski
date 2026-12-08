-- Hall of Fame: Bestwerte je Spieler und Gebiet aus Karriere-Spielen (Pistenkilometer, Lifte, Gäste-Rekordtag, Bewertung)
CREATE TABLE IF NOT EXISTS fame (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  map TEXT NOT NULL,
  piste_km REAL NOT NULL DEFAULT 0,
  lifts INTEGER NOT NULL DEFAULT 0,
  guests INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, map)
);

CREATE INDEX IF NOT EXISTS fame_map ON fame (map, piste_km);

-- wer nicht in der Hall of Fame erscheinen möchte
CREATE TABLE IF NOT EXISTS fame_prefs (
  user_id INTEGER NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  hidden INTEGER NOT NULL DEFAULT 0
);

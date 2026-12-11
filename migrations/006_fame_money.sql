-- Hall of Fame: höchster Kontostand je Spieler und Gebiet (für die Gesamtliste); alte Einträge starten mit 0
ALTER TABLE fame ADD COLUMN money INTEGER NOT NULL DEFAULT 0;

-- Gesamtliste: bestes Gebiet je Spieler nach Pistenkilometern
CREATE INDEX IF NOT EXISTS fame_user_km ON fame (user_id, piste_km);

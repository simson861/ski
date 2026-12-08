-- Nickname je Spieler für die Hall of Fame (statt des Namens aus dem Google-Konto)
CREATE TABLE IF NOT EXISTS nicknames (
  user_id INTEGER NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  nick_key TEXT NOT NULL UNIQUE, -- kleingeschrieben, ohne Leer- und Sonderzeichen: „Ski Fan“ und „skifan“ sind derselbe Name
  updated_at TEXT NOT NULL
);

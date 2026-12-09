-- gesperrte Benutzer (Admin-Bereich): können sich nicht mehr anmelden und erscheinen nicht in der Hall of Fame
CREATE TABLE IF NOT EXISTS user_blocks (
  user_id INTEGER NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  blocked_at TEXT NOT NULL,
  blocked_by INTEGER
);

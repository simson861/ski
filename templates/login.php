<?php
// Anmeldeseite. Variablen: $error (?string), $configured (bool), $dev (bool)
$e = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
?><!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Anmelden – Pistengaudi</title>
<meta name="theme-color" content="#eef3f8">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<style>
  :root { --text: #1d1d1f; --muted: #6e6e73; --accent: #0a84ff; }
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", system-ui, Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
  body { min-height: 100vh; display: grid; place-items: center; padding: 20px; background: linear-gradient(180deg, #bcd9f2 0%, #e9eff6 55%, #f7f9fc 100%); }
  .card { width: min(380px, 100%); padding: 30px 24px 24px; border-radius: 34px; text-align: center; background: rgba(255, 255, 255, 0.82); backdrop-filter: blur(24px) saturate(1.6); -webkit-backdrop-filter: blur(24px) saturate(1.6); box-shadow: 0 20px 50px rgba(30, 60, 100, 0.18), inset 0 0 0 0.5px rgba(255, 255, 255, 0.8); }
  .logo { width: 68px; height: 68px; margin: 0 auto 6px; filter: drop-shadow(0 6px 14px rgba(10, 132, 255, 0.35)); }
  .logo svg { width: 100%; height: 100%; display: block; }
  h1 { margin: 4px 0 2px; font-size: 34px; font-weight: 800; letter-spacing: -0.03em; }
  .tag { margin: 0 0 22px; color: var(--muted); font-weight: 500; }
  .btn { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 14px; border-radius: 18px; border: 0; font: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; }
  .google { background: #fff; color: #1f1f1f; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), inset 0 0 0 1px #dadce0; }
  .google:active { background: #f1f3f4; }
  .dev { margin-top: 10px; background: rgba(118, 118, 128, 0.12); color: var(--text); }
  .err { margin: 0 0 16px; padding: 10px 12px; border-radius: 14px; background: rgba(255, 59, 48, 0.1); color: #b3261e; font-size: 14px; }
  .note { margin: 18px 0 0; color: var(--muted); font-size: 12.5px; line-height: 1.45; }
  .note a, .legal a { color: var(--muted); }
  .legal { margin: 12px 0 0; font-size: 12.5px; color: var(--muted); }
</style>
</head>
<body>
<main class="card">
  <div class="logo"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/><stop offset="1" stop-color="#0a84ff"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#lg1)"/><path d="M8 48l16-22 8 10 7-9 17 21z" fill="#fff"/><path d="M24 26l-4.5 6.2 4.5-2 4 3.2z" fill="#dbeeff"/><path d="M39 27l-3.6 4.6 3.6-1.4 3.2 2.4z" fill="#dbeeff"/></svg></div>
  <h1>Pistengaudi</h1>
  <p class="tag">Baue dein eigenes Skigebiet</p>
  <?php if ($error !== null): ?><p class="err"><?= $e($error) ?></p><?php endif; ?>
  <?php if ($configured): ?>
  <a class="btn google" href="/auth/google">
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
    Mit Google anmelden
  </a>
  <?php else: ?>
  <p class="err">Die Anmeldung ist auf dem Server noch nicht eingerichtet.</p>
  <?php endif; ?>
  <?php if ($dev): ?><a class="btn dev" href="/auth/dev">Entwicklung: ohne Google anmelden</a><?php endif; ?>
  <p class="note">Deine Spielstände werden mit deinem Google-Konto auf dem Server gespeichert und sind auf allen Geräten verfügbar. Gespeichert werden dazu Name, E-Mail-Adresse und Profilbild – mehr in der <a href="/datenschutz">Datenschutzerklärung</a>.</p>
  <p class="legal"><a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></p>
</main>
</body>
</html>

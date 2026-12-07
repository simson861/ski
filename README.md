# 🏔️ Gipfelglück – Baue dein Skigebiet

Ein gemütliches Aufbauspiel im Browser: Du legst Pisten an, baust Lifte, Hütten, Hotels und Schneekanonen und siehst den Gästen beim Skifahren zu. Das Spiel ist für Handys gemacht und lässt sich als App installieren (PWA, läuft offline).

## Spielen

- **Online:** über GitHub Pages (siehe unten).
- **Lokal:** `index.html` direkt öffnen (ohne Offline-Funktion) oder den Ordner mit einem kleinen Server ausliefern, z. B. `npx serve .`.

## Funktionen

- **Isometrischer Berg** als Diorama. Er wird zufällig erzeugt, mit Gipfeln, Wald, Tal und Dorf.
- **Pisten** zeichnest du mit dem Finger den Hang hinab. Die Farbe (blau, rot, schwarz) ergibt sich aus der Steilheit.
- **Lifte:** Zauberteppich, Schlepplift, Sessellift und Gondelbahn. Fahrgäste sitzen sichtbar in den Sesseln und Gondeln, an den Talstationen bilden sich Warteschlangen.
- **Gäste** mit eigenem Können: Sie werden hungrig und frieren, fahren ihre Lieblingspisten, kehren in Hütten ein und feiern Après-Ski.
- **Gastro:** Skihütte, Bergrestaurant, Kiosk und Schirmbar.
- **Service:** Parkplatz, Hotel, Skiverleih, Skischule und Funpark.
- **Technik:** Schneekanonen, Pistenraupen (fahren abends sichtbar), Flutlicht für Nachtskilauf und Pistenrettung.
- **Wetter:** Sonne, Neuschnee, Nebel, Föhn und Sturm. Bei Sturm stehen die Lifte still, nach starkem Neuschnee drohen Lawinen.
- **Tag und Nacht:** Sonnenuntergang, beleuchtete Fenster und Flutlicht.
- **Zwei Modi:**
  - **Karriere** mit 300.000 € Startkapital, Tageskartenpreis, Kredit, Zielen und Saisonbericht
  - **Freies Bauen** mit unbegrenztem Geld
- **Gäste-Rückmeldungen** sagen dir, was fehlt („Hunger“, „Pisten zu schwer“, „Buckelpisten“ …).
- Automatisches Speichern im Browser. Grafik und Klänge werden komplett im Code erzeugt, es gibt keine Bild- oder Audiodateien außer den App-Icons.

## Steuerung

| Aktion | Handy | Computer |
| --- | --- | --- |
| Karte verschieben | 1 Finger ziehen | Maus ziehen / Pfeiltasten |
| Zoomen | 2 Finger | Mausrad / `+` `-` |
| Piste zeichnen | Werkzeug wählen, Finger ziehen | Werkzeug wählen, Maus ziehen |
| Bauen bestätigen | ✓-Knopf | ✓-Knopf |
| Abbrechen | ✕ | `Esc` / Rechtsklick |
| Pause | ⏸ | Leertaste |

## Auf GitHub Pages veröffentlichen

Das Spiel besteht nur aus statischen Dateien mit relativen Pfaden. Es gibt keinen Build-Schritt.

1. Unter **Settings → Pages** bei *Build and deployment* die Quelle **Deploy from a branch** wählen.
2. Den Branch mit dem Spiel (z. B. `main`) und den Ordner **`/ (root)`** auswählen und speichern.
3. Nach etwa einer Minute ist das Spiel unter `https://<benutzer>.github.io/ski/` erreichbar.

> Für **private** Repositories gibt es GitHub Pages nur mit einem kostenpflichtigen GitHub-Plan. Mit einem kostenlosen Konto muss das Repository dafür öffentlich sein.

## Neue Version veröffentlichen

Damit installierte Apps das Update bekommen, die Version an drei Stellen gemeinsam erhöhen:

- `CACHE` in `sw.js` (z. B. `gipfelglueck-1.0.1`)
- `GAME_VERSION` in `js/main.js`
- alle `?v=` in `index.html`

Laufende Spiele zeigen dann „Neue Version verfügbar – tippen zum Aktualisieren“.

## Aufbau

Klassische `<script>`-Dateien ohne Module. Die Reihenfolge in `index.html` ist wichtig.

| Datei | Inhalt |
| --- | --- |
| `js/util.js` | Zufall, Rauschen, Formatierung, abgesicherter Speicher |
| `js/data.js` | Lifte, Gebäude, Wetter, Ziele, Namen, Konstanten |
| `js/world.js` | Spielstand, Geländeerzeugung, Bauen und Abreißen, Speichern und Laden |
| `js/nav.js` | Wegenetz der Gäste (Pisten, Verbindungen, Lifte, Wege ins Tal) |
| `js/sim.js` | Tagesablauf, Wetter, Schnee, Wirtschaft, Gäste-KI, Liftbetrieb, Ereignisse |
| `js/gfx.js` | Prozedurale Grafiken (Bäume, Gebäude, Lifte, Skifahrer) mit Sprite-Cache |
| `js/render.js` | Kamera, zwischengespeicherte Geländekacheln, Objekte, Licht, Wetter |
| `js/sound.js` | Klänge über WebAudio |
| `js/input.js` | Touch, Maus und Tastatur |
| `js/ui.js` | HUD, Bauleiste, Infofenster, Menü, Meldungen |
| `js/main.js` | Start, Spielschleife, PWA |
| `sw.js` | Service Worker für den Offline-Betrieb |

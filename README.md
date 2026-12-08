# 🏔️ Pistengaudi – Baue dein Skigebiet

Ein Aufbauspiel in 3D mit hellem, modernem Glas-Design. Du ziehst Pisten frei mit dem Finger, baust Lifte, Hütten, Hotels und Schneekanonen, kaufst neue Hänge dazu und siehst deinen Gästen beim Skifahren zu. Im Sommer kommen Wanderer, Mountainbiker und Familien. Das Spiel ist für Handys gemacht und lässt sich als App installieren (PWA, läuft offline).

## Spielen

- **Online:** über GitHub Pages (siehe unten).
- **Lokal:** den Ordner mit einem kleinen Server ausliefern, z. B. `npx serve .`. Direkt als Datei geöffnet läuft das Spiel auch, aber ohne Offline-Funktion.

## Funktionen

- **Echtes 3D** mit three.js:
  - alpines Gelände mit Graten, Rinnen und Felszacken; Fels und Schnee werden pixelgenau nach Hangneigung gezeichnet (mit Relief und Schneeresten in Rinnen)
  - bläuliche Schatten und warmes, tiefes Wintersonnenlicht, Alpenglühen am Abend, Dunst und Wolkenbänke an den umliegenden Bergen
  - Bergpanorama und Bergsee
  - Bergwald aus dichten Beständen mit Lichtungen; aus der Ferne wirkt er als geschlossene dunkle Fläche
  - Pisten als scharfe Bänder mit plastischen Raupenrillen, farbigem Rand und runden Pistenmarkierungen
  - realistische Gebäude im Alpenstil: Steinsockel, Holzbohlen und Putz, Fenster mit Rahmen, Läden und Blumenkästen, Balkone, Terrassen mit Sonnenschirmen, Schneedächer mit runden Kanten; die Oberflächen (Holz, Stein, Putz, Blech, Beton, Schnee) zeichnet ein eigener Shader mit Relief, nachts leuchten die Fenster
  - Liftstationen: aufgeständerte Terminal-Haube über dem Umlenkrad, Hallendach aus Holzleimbindern, Einstiegsband, Bedienkabine, Maschinenhaus sowie Warteschlangen-Gitter und Drehkreuze an der Talstation; Sessel und Gondeln fahren in den Stationen um das Umlenkrad
  - Stützen mit Joch, Rollenbatterien, Wartungsbühne und Leiter, Fachwerkmasten für Pendel- und 3S-Bahnen; sichtbare Seile, abgerundete Gondelkabinen, Sessel mit Polstern, Bügel und Fußraste
  - realistische Größenverhältnisse von Gästen, Sesseln und Gebäuden (aus der Ferne werden Gäste vergrößert, damit man sie sieht)
  - Wald aus Fichten, Zirben und Lärchen mit Fernbildern
  - Himmel mit Tageszeiten, Sonnenuntergang, Sternen und Nachtbeleuchtung
  - Schneefall, Regen und Nebel
  - Grafikstufen Niedrig, Mittel, Hoch und Ultra, dazu „Auto“, das bei Ruckeln herunterschaltet
- **Echte Skigebiete:** Beim Start wählst du zwischen dem erfundenen **Fantasieberg** und echten Gebieten:
  - **Ischgl** (Silvretta Arena, Paznaun), **Arlberg** (St. Anton, St. Christoph, Stuben), **Sonnenkopf** (Klösterle), **Silvretta Montafon** (Schruns bis Gaschurn) und **Fridingen an der Donau** (Oberes Donautal bis Beuron)
  - echtes Gelände (Höhenmodell), Wald, Fels, Gletscher, Seen, Flüsse, Straßen, Gleise und alle Häuser der Orte aus OpenStreetMap, ringsum das echte Bergpanorama bis 42 km
  - wahlweise **mit Zubringerliften aus dem Ort**: Die echten Talbahnen (z. B. Silvrettabahn, Galzigbahn, Hochjochbahn) stehen schon, du baust das Skigebiet darüber. Kabinen- und Pendelbahnen bringen Gäste am Abend auch wieder ins Tal.
  - Klima nach Höhenlage: Im Donautal ist es milder und es gibt weniger Schnee als am Arlberg.
  - Orte mit Bahnhof (St. Anton, Schruns) haben den Bahnanschluss von Anfang an.
- **Große Karte:** 6,4 × 6,4 km Gelände mit Tal, Seitentälern und Gipfeln (echte Gebiete 9,6 bzw. 12,8 km).
  - Bebaubar sind 5 × 5 km, aufgeteilt in 25 Grundstücke.
  - In der Karriere startest du mit drei Grundstücken im Tal und kaufst angrenzende dazu.
- **Planungsansicht:** Beim Bauen zeigt die Karte Höhenlinien (dünn alle 20 m, kräftig alle 100 m; die Höhe steht wie auf der Wanderkarte flach im Gelände in einer Lücke der Linie) und schraffiert fremde Grundstücke. Für Pisten und Lifte erscheint ein Höhenprofil, bei Pisten farbig nach Steilheit.
- **Lift-Baumenü:** Länge, Höhenunterschied, Fahrzeit, Förderleistung, Baukosten, Bauzeit, Betriebskosten und Windgrenze, dazu ein Profil mit Seil, Stützen und Stationen.
- **Mittelstationen:** Beim Liftbau mit „＋ Mittelstation“ weitere Abschnitte anlegen (bis zu 4). So werden auch lange Bahnen möglich. Gäste können an der Mittelstation aus- und umsteigen, Kabinenbahnen bringen sie abschnittsweise wieder ins Tal.
- **Freies Bauen ohne Raster:**
  - **Pisten, Bike-Trails, Rodelbahn und Tourenrouten** baust du, indem du Punkte nacheinander antippst. Grüne Kreise markieren Bergstationen (Start), blaue Talstationen (Ziel); Punkte in der Nähe docken dort oder an anderen Pisten an; die gesetzten Punkte bestehender Pisten werden dabei grau angezeigt und haben Vorrang. Die Vorschau zeigt den Steilheitsverlauf direkt auf der Piste, das Höhenprofil die gesetzten Punkte. Die Gesamtfarbe richtet sich nach der überwiegenden Steilheit (blau bis 32 %, rot bis 50 %), kurze steile Stellen zählen nicht. Danach verschiebst du Punkte, nimmst mit ↶ den letzten zurück und stellst die Breite ein. Bestehende Pisten bearbeitest du über „Punkte bearbeiten“: Tippen auf die Strecke fügt dort einen Punkt ein, Tippen auf einen Punkt wählt ihn aus, 🗑 entfernt ihn. Die Steilheit bestimmt die Farbe (blau, rot, schwarz).
  - **Lifte**: 13 Bahntypen von drei erfundenen Herstellern, vom Förderband über fixe und kuppelbare Sesselbahnen, Kabinen-, Kombi- und Funitelbahnen bis zur 3S-, Pendel- und Standseilbahn. Optional mit Wetterschutzhaube und Sitzheizung. Du ziehst sie von der Tal- zur Bergstation und kannst sie später modernisieren.
  - **Skitourenrouten** zeichnest du vom Tal bergauf.
  - **Gebäude** setzt du frei, drehst sie und versetzt sie später. Das Gelände wird dabei automatisch eingeebnet. Jedes Gebäude hat drei Ausbaustufen.
  - **Bauzeit:** Bauen dauert Tage, mit sichtbarer Baustelle. Expressbau gibt es gegen Aufpreis.
- **Gäste mit Persönlichkeit:**
  - Skifahrer haben unterschiedliches Können, werden hungrig und frieren.
  - Sie kehren in Hütten ein und feiern Après-Ski.
  - Antippen zeigt, was ein Gast denkt. Mit „Folgen“ begleitet die Kamera ihn.
- **Zeit:** Tempo 1× bis 8×, dazu „bis morgen vorspulen“ und eine 3-Tage-Wettervorhersage.
- **Beschneiung mit Wasser:** Schneekanonen brauchen Wasser. Der Bach reicht nur für wenige Kanonen, Speicherteiche speichern mehr.
- **Wachsendes Dorf:** Nach jeder Saison entstehen neue Ferienhäuser im Tal. Mit Skibus, Straßenausbau und Bahnanschluss reisen mehr Gäste an.
- **Freeride und Skitouren:** Profis fahren abseits der Pisten durch den Tiefschnee und hinterlassen Spuren. Tourengeher steigen mit Fellen auf. Lawinensprengmasten halten die Hänge nach Neuschnee offen.
- **Fotomodus:** Oberfläche ausblenden, Kamera bis auf Augenhöhe, Tageszeit und Filter wählen, Bild speichern oder teilen.
- **Umgebungsgeräusche:** Wind, Stimmen, Liftantrieb, Schneekanonen, Après-Ski-Musik und Vögel, je nach Kameraposition.
- **Bergsommer:** Nach der Wintersaison folgt eine Sommersaison mit Wanderern, Mountainbikern, Familien, Spielplatz, Aussichtsplattform und Rodelbahn.
- **Events:** Skirennen, Fackelabfahrt mit Feuerwerk, Après-Ski-Party, Bergfest und Bike-Rennen.
- **Pisten-Menü:** Alle Pisten und Wege mit Länge, Gefälle, Breite, Steilheit (mit Farbverlauf), Schnee, Präparierung, Fahrten, Start und Ziel; Filter nach Farbe und Problemen, Knöpfe zum Zeigen, Bearbeiten und Sperren. Die Gesamt-Pistenkilometer stehen oben neben der Uhrzeit.
- **Überblick:**
  - Die Attraktivität wird in Einzelfaktoren aufgeschlüsselt.
  - Engpässe werden angezeigt (Anreise, Liftkapazität).
  - Beschwerden der Gäste kommen mit Tipps.
  - Die Tagesbilanz zeigt Einnahmen und Ausgaben.
  - Statistik pro Lift und Piste, dazu Warnungen bei Sackgassen.
  - Ansichten für Schneehöhe, Präparierung, Talboden und Grundstücke.
- **Tutorial** zum Einstieg, dazu die Modi **Karriere** und **Freies Bauen**.
- **Speichern:** Das Spiel speichert automatisch im Browser. Unter Menü → Spiel → **Exportieren** wird der Spielstand als kleine Datei (`.pistengaudi`, ältere `.gipfel`-Dateien gehen auch) gespeichert bzw. auf dem Handy über das Teilen-Menü verschickt; auf einem anderen Gerät öffnest du sie mit **Laden** oder direkt auf dem Startbildschirm über „Spielstand laden“.

## Steuerung

| Aktion | Handy | Computer |
| --- | --- | --- |
| Karte verschieben | 1 Finger ziehen | linke Maustaste ziehen / Pfeiltasten |
| Zoomen | 2 Finger spreizen | Mausrad / `+` `-` |
| Drehen | 2 Finger drehen | rechte Maustaste ziehen / `Q` `E` |
| Kippen | 2 Finger hoch/runter | rechte Maustaste ziehen |
| Norden ausrichten | Kompass | Kompass |
| Abbrechen | ✕ | `Esc` (auch Fotomodus beenden) |
| Pause | Pause-Knopf | Leertaste |

## Auf GitHub Pages veröffentlichen

Das Spiel besteht nur aus statischen Dateien mit relativen Pfaden. Es gibt keinen Build-Schritt.

1. Unter **Settings → Pages** bei *Build and deployment* die Quelle **Deploy from a branch** wählen.
2. Den Branch `main` und den Ordner **`/ (root)`** wählen und speichern.
3. Nach etwa einer Minute ist das Spiel unter `https://<benutzer>.github.io/ski/` erreichbar.

## Neue Version veröffentlichen

Damit installierte Apps das Update bekommen, die Version an drei Stellen gemeinsam erhöhen:

- `CACHE` in `sw.js`
- `GAME_VERSION` in `js/main.js`
- alle `?v=` in `index.html`

Laufende Spiele zeigen dann „Neue Version verfügbar – tippen zum Aktualisieren“.

## Aufbau

Klassische `<script>`-Dateien ohne Module und ohne Build. Die Reihenfolge in `index.html` ist wichtig. three.js liegt als gebündelte Datei unter `js/vendor/three.min.js` (Version 0.187, globales `THREE`).

| Datei | Inhalt |
| --- | --- |
| `js/util.js` | Zufall, Rauschen, Formatierung, abgesicherter Speicher |
| `js/data.js` | Konstanten, Lifte, Wege, Gebäude, Wetter, Events, Ziele, Namen, Weltgröße (`setWorld`) |
| `js/maps.js` | Echte Gebiete laden und aufbereiten (Höhen, Wald, Wasser, Talboden, Straßen) |
| `js/terrain.js` | Höhenfeld, Abfragen (Höhe, Neigung), Grundstücke, Einebnen, Wald |
| `js/world.js` | Spielstand, Bauen ohne Raster (Wege, Lifte, Gebäude), Land, Speichern und Laden |
| `js/nav.js` | Wegenetz der Gäste: Wegpunkte, Abzweigungen, Liftzustiege, Wege ins Tal |
| `js/sim.js` | Tagesablauf, Saisons, Wetter, Wirtschaft, Attraktivität, Gäste-KI, Lifte, Events |
| `js/models.js` | Low-Poly-Modelle aus Grundkörpern (Gebäude, Stationen, Sessel, Gondeln, Bäume, Figuren) |
| `js/scene.js` | three.js-Szene: Gelände mit Textur, Wald, Objekte, Figuren, Licht, Himmel, Wetter, Partikel, Kamera, Bauvorschau |
| `js/sound.js` | Klänge und Umgebungsgeräusche über WebAudio (ohne Audiodateien) |
| `js/input.js` | Touch, Maus und Tastatur |
| `js/icons.js` | Liniensymbole für Leiste, HUD und Knöpfe |
| `js/ui.js` | HUD, Bauleiste, Werkzeuge und Editoren, Infofenster, Menü, Dorf, Beschriftungen |
| `js/photo.js` | Fotomodus |
| `js/savefile.js` | Spielstand als Datei exportieren und importieren |
| `js/tutorial.js` | Geführter Einstieg |
| `js/main.js` | Start, Spielschleife, PWA |
| `sw.js` | Service Worker für den Offline-Betrieb |
| `data/maps/` | Kartendaten der echten Gebiete (erzeugt, nicht von Hand bearbeiten) |
| `tools/maps/` | Werkzeug, das die Kartendaten erzeugt (Node.js, ohne Abhängigkeiten) |

## Kartendaten echter Gebiete erzeugen

```
node tools/maps/build.js            # alle Gebiete
node tools/maps/build.js ischgl     # nur eines
```

Die Gebiete stehen in `tools/maps/regions.js` (Mittelpunkt, Größe, Hauptort). Das Werkzeug lädt Höhenkacheln (AWS Terrain Tiles, Terrarium-Format) und OpenStreetMap-Daten über die Overpass-API, speichert die Rohdaten in `tools/maps/.cache/` und schreibt je Gebiet eine JSON-Datei nach `data/maps/` sowie die Übersicht `data/maps/index.json`. Hinter einem Proxy mit `NODE_USE_ENV_PROXY=1` starten.

Quellen: Gelände © AWS Terrain Tiles (u. a. SRTM, Copernicus DEM/EU-DEM, Landesvermessungen), Karte © OpenStreetMap-Mitwirkende, Lizenz ODbL.

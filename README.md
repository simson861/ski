# 🏔️ Pistengaudi – Baue dein Skigebiet

Ein Aufbauspiel in 3D mit hellem, modernem Glas-Design. Du ziehst Pisten frei mit dem Finger, baust Lifte, Hütten, Hotels und Schneekanonen, kaufst neue Hänge dazu und siehst deinen Gästen beim Skifahren zu. Im Sommer kommen Wanderer, Mountainbiker und Familien. Das Spiel ist für Handys gemacht und lässt sich als App installieren (PWA, läuft offline).

## Spielen

Das Spiel läuft auf einem eigenen Server (PHP 8.4 in FrankenPHP). Spieler melden sich mit ihrem **Google-Konto** an; die Spielstände liegen auf dem Server und sind auf allen Geräten verfügbar. Im Browser bleibt eine Kopie, damit das Spiel auch offline weiterläuft – beim nächsten Mal mit Verbindung wird abgeglichen.

Lokal testen (Code schreibgeschützt wie auf dem Server):

```
docker run --rm -p 8080:8080 -e SERVER_NAME=:8080 -e APP_DATA_DIR=/data \
  -e APP_ENV=development -e DEV_LOGIN_EMAIL=ich@example.de \
  -v "$PWD":/app:ro -v "$PWD/.localdata":/data dunglas/frankenphp:1-php8.4
docker exec <container> php /app/bin/console migrate   # Datenbank anlegen bzw. nach Updates neue Migrationen einspielen
```

Ohne Docker geht es auch mit dem eingebauten PHP-Server: `php bin/console migrate`, dann `APP_ENV=development DEV_LOGIN_EMAIL=ich@example.de php -S localhost:8080 -t public tests/dev-router.php`. Mit `APP_ENV=development` und `DEV_LOGIN_EMAIL` zeigt die Anmeldeseite einen Knopf „ohne Google anmelden“ – **nur für die Entwicklung**, im Betrieb nie setzen.

## Funktionen

- **Echtes 3D** mit three.js:
  - alpines Gelände mit Graten, Rinnen und Felszacken; Fels und Schnee werden pixelgenau nach Hangneigung gezeichnet (mit Relief und Schneeresten in Rinnen)
  - bläuliche Schatten und warmes, tiefes Wintersonnenlicht, Alpenglühen am Abend, Dunst und Wolkenbänke an den umliegenden Bergen; Dunst über dem Horizont und warmes Leuchten um die tief stehende Sonne
  - Bergschatten über das ganze Gebiet auf jeder Grafikstufe (aus dem Höhenfeld samt Panorama, je Sonnenstand eine Schattenmaske, weich überblendet) und ziehende Wolkenschatten bei aufgelockertem Himmel; Gelände, Pisten, Bäume, Gebäude und Figuren liegen gemeinsam im Schatten
  - Schneeschmelze nach Höhe (Tal zuerst, oben kaum), Dächer und Wald verschneit nur, wo in ihrer Höhe Schnee liegt
  - Schneedecke nach der Simulation: bei wenig Schnee apere Stellen (Südhänge, Kuppen, tiefe Lagen zuerst), Alt- und Nassschnee grauer, Bäume nach Neuschnee dick verschneit; im Sommer Restschnee oberhalb einer steigenden Schneegrenze; Freeride-Spuren bleiben bis zum nächsten Neuschnee
  - Relief aus dem Höhenfeld: Mulden, Rinnen und Talböden etwas dunkler, Grate heller (einmal beim Aufbau berechnet, kostet beim Zeichnen nichts)
  - Bergpanorama und Bergsee
  - Wasser auf allen Karten: Flüsse und Seen (aus OpenStreetMap bzw. der Bergsee des Fantasiebergs) spiegeln den Himmel, haben Wellen und Sonnenglitzern; im Winter frieren Seen zu, Talflüsse bleiben offen und Bergbäche liegen unter Schnee
  - Bergwald aus dichten Beständen mit Lichtungen; aus der Ferne wirkt er als geschlossene dunkle Fläche
  - Pisten als scharfe Bänder mit plastischen Raupenrillen, farbigem Rand und runden Pistenmarkierungen
  - realistische Gebäude im Alpenstil: Steinsockel, Holzbohlen und Putz, Fenster mit Rahmen, Läden und Blumenkästen, Balkone, Terrassen mit Sonnenschirmen, Schneedächer mit runden Kanten; die Oberflächen (Holz, Stein, Putz, Blech, Beton, Schnee) zeichnet ein eigener Shader mit Relief, nachts leuchten die Fenster
  - Liftstationen: aufgeständerte Terminal-Haube über dem Umlenkrad, Hallendach aus Holzleimbindern, Einstiegsband, Bedienkabine, Maschinenhaus sowie Warteschlangen-Gitter und Drehkreuze an der Talstation; Sessel und Gondeln fahren in den Stationen um das Umlenkrad
  - Stützen mit Joch, Rollenbatterien, Wartungsbühne und Leiter, Fachwerkmasten für Pendel- und 3S-Bahnen; sichtbare Seile, abgerundete Gondelkabinen, Sessel mit Polstern, Bügel und Fußraste
  - realistische Größenverhältnisse von Gästen, Sesseln und Gebäuden (aus der Ferne werden Gäste vergrößert, damit man sie sieht)
  - Wald aus drei Baumarten: Fichten mit hängenden, unregelmäßigen Zweigetagen, buschige Zirben an der Waldgrenze, Lärchen (im Winter kahl); Schattierung in der Krone, Schnee auf den Zweigen, Wind in den Wipfeln; in der Ferne Fernbilder, die aus den 3D-Modellen gerendert werden
  - gibt das Handy den Grafikspeicher frei, kommt die Grafik von selbst zurück oder das Spiel lädt kurz neu und macht an derselben Stelle weiter
  - Himmel mit Tageszeiten, Sonnenuntergang, Sternen und Nachtbeleuchtung
  - Schneefall in zwei Ebenen (große Flocken vor der Kamera, feine in der Ferne), Dichte nach Neuschnee, bei Sturm in Böen; Regen in Strichen; unter Schneewolken diffuses Licht; Nebel
  - Grafikstufen Minimal, Niedrig, Mittel, Hoch und Ultra, dazu „Auto“: passt bei Ruckeln zuerst stufenlos die Pixeldichte an, dann die Stufe, und versucht bei flüssigem Lauf höchstens einmal je Sitzung die höhere wieder; das Gerät merkt sich seine Stufe, 30-Hz-Stromsparmodus zählt nicht als Ruckeln (nie über die Voreinstellung: Handy Mittel, PC Hoch)
  - Sparsame Darstellung ohne sichtbaren Unterschied: Detailstufen für Liftfahrzeuge, Stützen, Stationen und Wald (nach Bildschirmgröße), Schatten nur für Objekte, deren Schatten ins Bild fallen kann, zusammengeführte Gebäude und Liftteile, Gelände in Kacheln; pausiert und ohne Bewegung wird nur zweimal pro Sekunde gezeichnet
- **Echte Skigebiete:** Beim Start wählst du zwischen echten Gebieten (Spielstände auf dem früheren **Fantasieberg** laufen weiter):
  - **Ischgl** (Silvretta Arena, Paznaun), **Ski Arlberg** (St. Anton, St. Christoph, Stuben, Zürs und Lech auf 14,4 × 14,4 km), **Sölden** (Ötztal mit Gaislachkogl, Giggijoch und Gletschern), **Sellaronda & Dolomiten** (Gröden mit Seceda und Col Raiser, Seiser Alm, Alta Badia, Arabba, Fassatal mit Col Rodella, Ciampac, Buffaure und Catinaccio sowie die Marmolata auf 26 × 26 km), **Sonnenkopf** (Klösterle), **Silvretta Montafon** (Schruns bis Gaschurn) und die **Skiarena Donautal** (Fridingen, Mühlheim an der Donau und Neuhausen ob Eck auf 12,8 × 12,8 km)
  - echtes Gelände (Höhenmodell), Wald, Fels, Gletscher, Seen, Flüsse, Straßen, Gleise und alle Häuser der Orte aus OpenStreetMap, ringsum das echte Bergpanorama bis 42 km
  - Fridingen an der Donau: 81 Häuser und Anlagen nach Fotos und Luftaufnahmen nachgebaut (u. a. Schulzentrum, Freibad, Sägewerk, Hammerwerk, Ruine Maria Hilf, Ifflinger Schloss, Rathaus, St. Martinus, St. Anna, Scharf Eck, Löwen, Bahnhof und die Fachwerkhäuser der Altstadt), alle übrigen mit amtlicher Trauf- und Dachhöhe und der Dachfarbe aus dem Luftbild
  - Mühlheim an der Donau: 34 Häuser nach Fotos (u. a. Rathaus, Vorderes und Hinteres Schloss, Oberes Tor, Stadtkirche, St. Gallus), dazu Schloss Bronnen
  - Beuron: Erzabtei St. Martin und Ort nach Fotos (75 Modelle), Holzbrücke, Jägerhaus, Ziegelhütte, Burg Wildenstein und Ruine Kallenberg
  - Felsen im Donautal (Stiegelesfels, Laibfelsen, Knopfmacherfelsen …) in ihrer echten Form nach der Laservermessung des Landes (DGM1, bis 1,5 m fein)
  - wahlweise **mit Zubringerliften aus dem Ort**: Die echten Talbahnen (z. B. Silvrettabahn, Galzigbahn, Hochjochbahn) stehen schon, du baust das Skigebiet darüber. Kabinen- und Pendelbahnen bringen Gäste am Abend auch wieder ins Tal.
  - Klima nach Höhenlage. Die Skiarena Donautal spielt im **Winter 2040**: Eine kleine Eiszeit macht es rund 4 °C kälter als heute, sodass es wieder verlässlich schneit – aber deutlich weniger als in den Alpen (etwa ein Drittel des Naturschnees auf den Pisten von Ischgl). Schneekanonen helfen.
  - Orte mit Bahnhof (St. Anton, Schruns) haben den Bahnanschluss von Anfang an.
- **Gewässer beim Bauen (echte Gebiete):** Seen und Talflüsse (Flüsse, die an einem Ort vorbeifließen, z. B. Ill, Alfenz, Trisanna, Donau) sperren Pisten, Trails, Tourenrouten und Loipen. Bergbäche – Fließgewässer abseits der Orte, außerhalb des Talbodens und mindestens 60 m über dem Ort – dürfen gequert werden; im Winter sind sie zugeschneit. Gebäude und Liftstationen bleiben aus jedem Gewässer.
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
  - **Loipen** brauchen kein Gefälle (höchstens 20 % Steigung). Setzt du den letzten Punkt neben den ersten, wird die Loipe eine Runde, sonst laufen die Langläufer hin und zurück. Langläufer kommen auch ohne Lifte, zahlen 8 € Loipengebühr, parken am Start (blaues Schild) und kehren danach gern in eine nahe Hütte ein. Ab etwa 10 cm Schnee ist eine Loipe offen.
  - Nach einem erfolgreichen Bau ist das Werkzeug wieder abgewählt (Abriss bleibt für mehrere Objekte aktiv).
  - **Gebäude** setzt du frei, drehst sie und versetzt sie später. Das Gelände wird dabei automatisch eingeebnet. Jedes Gebäude hat drei Ausbaustufen, der Parkplatz vier (bis zum Großparkhaus mit 2.000 Plätzen). Schneekanonen, Flutlicht und Sprengmasten lassen sich mehrere hintereinander aufstellen.
  - **Bauzeit:** Bauen dauert Tage, mit sichtbarer Baustelle. Expressbau gibt es gegen Aufpreis.
- **Gäste mit Persönlichkeit:**
  - Skifahrer haben unterschiedliches Können, werden hungrig und frieren.
  - Sie kehren in Hütten ein und feiern Après-Ski: Wer Lust darauf hat, hört nachmittags früher auf, fährt zur nächsten Bar (Schirmbar oder die große Gaudi-Alm im Tal) und geht im Tal bis ca. 700 m zu Fuß hinüber. Ohne Bar fahren diese Gäste etwas enttäuscht heim.
  - Antippen zeigt, was ein Gast denkt. Mit „Folgen“ begleitet die Kamera ihn.
- **Zeit:** Tempo 1× bis 8×, dazu „bis morgen vorspulen“ und eine 3-Tage-Wettervorhersage.
- **Wirtschaft:** Ticketpreis frei wählbar (die Obergrenze wächst mit dem fairen Preis; Pistenkilometer und Attraktionen heben ihn nur bis zu einer Grenze), Einnahmen aus Tickets, Gastronomie, Hotels, Verleih, Skischule und Parken. Große Gebiete kosten mehr: Liftpersonal je Bahn, Wareneinsatz, jedes weitere Grundstück wird teurer, am Saisonende fällt Gewinnsteuer an (Investitionen mindern sie), ältere Anlagen verschleißen und lassen sich per Generalrevision erneuern. Kredit bis 600.000 €.
- **Beschneiung mit Wasser:** Schneekanonen brauchen Wasser. Der Bach reicht nur für wenige Kanonen, Speicherteiche speichern mehr.
- **Wachsendes Dorf:** Nach jeder Saison entstehen neue Ferienhäuser im Tal. Mit Skibus, Straßenausbau, Tourismusverband und Bahnanschluss reisen mehr Gäste an; Skibus und Straße haben je zwei weitere (teure) Ausbaustufen. Gebaut wird im Menü unter *Dorf* oder in der Bauleiste unter *Gebäude → Dorf*.
- **Freeride und Skitouren:** Profis fahren abseits der Pisten durch den Tiefschnee und hinterlassen Spuren. Tourengeher steigen mit Fellen auf. Lawinensprengmasten halten die Hänge nach Neuschnee offen.
- **Fotomodus:** Oberfläche ausblenden, Kamera bis auf Augenhöhe, Tageszeit und Filter wählen, Bild speichern oder teilen.
- **Umgebungsgeräusche:** Wind, Stimmen, Liftantrieb, Schneekanonen, Après-Ski-Musik und Vögel, je nach Kameraposition.
- **Bergsommer:** Nach der Wintersaison folgt eine Sommersaison mit Wanderern, Mountainbikern, Familien, Spielplatz, Aussichtsplattform und Rodelbahn.
- **Events:** Skirennen, Fackelabfahrt mit Feuerwerk, Après-Ski-Party, Bergfest und Bike-Rennen.
- **Pisten-Menü:** Alle Pisten und Wege mit Länge, Gefälle, Breite, Steilheit (mit Farbverlauf), Schnee, Präparierung, Fahrten, Start und Ziel; Filter nach Farbe und Problemen, Knöpfe zum Zeigen, Bearbeiten und Sperren. Die Gesamt-Pistenkilometer stehen oben neben der Uhrzeit. Dazu: Reichen die Pistenraupen für alle Pisten?
- **Lifte-Menü:** Auslastung jedes Lifts (Fahrten gegen Förderleistung), Fahrten, Wartezeit, Schlange, Kosten und Zustand, live aktualisiert; Hinweis auf den Lift mit der längsten Wartezeit.
- **Überblick:**
  - Die Attraktivität wird in Einzelfaktoren aufgeschlüsselt.
  - Engpässe werden angezeigt (Anreise, Liftkapazität).
  - Beschwerden der Gäste kommen mit Tipps.
  - Reicht die Gastronomie? Oben stehen die drängendsten Stellen (volle Hütte ausbauen, Hütte fehlt, Betrieb abseits) mit Knopf zur Karte, darunter der Anteil der Strecken mit freiem Tisch in der Nähe, Tische (je eine Gästegruppe) und Bedarf zur Mittagszeit. Gäste kehren nur ein, wenn ihre Piste oder ihr Weg höchstens ca. 150 m vorbeiführt; ab Mittag suchen hungrige Gäste den Weg zur nächsten Hütte.
  - Die Tagesbilanz zeigt Einnahmen und Ausgaben.
  - Statistik pro Piste, dazu Warnungen bei Sackgassen.
  - Ansichten für Schneehöhe, Präparierung, Gastronomie, Talboden und Grundstücke. Die Gastro-Ansicht färbt alle Strecken nach dem Weg zum nächsten freien Tisch (grün nah, gelb weit, violett Hütte voll, rot fehlt) und zeigt an jeder Hütte Belegung und abgewiesene Gäste. Beim Platzieren einer Hütte geht sie von selbst an und zeigt sofort, was der Bauplatz bringt.
- **Tutorial** zum Einstieg, dazu die Modi **Karriere** und **Freies Bauen** (mit kurzer Starthilfe).
- **Gästebuch** (nur angemeldet, Startbildschirm und Menü): kurze Einträge (bis 500 Zeichen) mit Lob, Ideen oder Fehlern; alle Angemeldeten sehen die letzten 200. Admins können Einträge löschen.
- **Hall of Fame** (Startbildschirm und Menü → Spiel): eine Gesamtliste der Top 50 – je Spieler das beste Skigebiet aus Karriere-Spielen mit Pistenkilometern, Gebiet und höchstem Kontostand, Medaillen für Platz 1–3. Gezeigt wird der **Nickname**, den jeder Spieler beim ersten Öffnen nach der Anmeldung wählt (änderbar in der Hall of Fame und unter Menü → Spiel; Spieler ohne Nickname erscheinen mit Vorname und Anfangsbuchstabe); wer nicht erscheinen möchte, nimmt dort den Haken heraus. Mit 👀 siehst du dir das Skigebiet eines anderen Spielers an (sein bester Karriere-Spielstand auf diesem Gebiet): Es läuft wie ein normales Spiel, du kannst dich umschauen und alles antippen, aber es gibt keine Bauleiste und nichts wird gespeichert; „Zurück“ führt zum Startbildschirm.
- **Neuigkeiten:** Unten auf dem Startbildschirm steht, was in den letzten Versionen neu ist (`public/js/news.js`, bei jeder Version ergänzen).
- **Speichern:** Bis zu **5 Spielstände**. Ein neues Spiel kommt auf den ersten freien Platz; sind alle belegt, wählst du, welcher überschrieben wird. Laden und Löschen unter „Spielstände“ auf dem Startbildschirm oder unter Menü → Spiel. Angemeldet werden alle Plätze mit dem Server abgeglichen. Das Spiel speichert automatisch im Browser. Unter Menü → Spiel → **Exportieren** wird der Spielstand als kleine Datei (`.pistengaudi`, ältere `.gipfel`-Dateien gehen auch) gespeichert bzw. auf dem Handy über das Teilen-Menü verschickt; auf einem anderen Gerät öffnest du sie mit **Laden** oder direkt auf dem Startbildschirm über „Aus Datei laden“ (sie kommt auf einen freien Platz).

## Steuerung

| Aktion | Handy | Computer |
| --- | --- | --- |
| Karte verschieben | 1 Finger ziehen (Punkt bleibt unter dem Finger, Schwung nach dem Loslassen); auch 2 Finger gemeinsam | linke Maustaste ziehen (der gegriffene Punkt bleibt unter dem Mauszeiger) / `W` `A` `S` `D` oder Pfeiltasten, mit `Shift` 3× schneller |
| Zoomen | 2 Finger spreizen (am Mittelpunkt der Finger) / Doppeltippen = hinein, Zwei-Finger-Tipp = heraus / Doppeltippen, halten und hoch/runter ziehen = mit einer Hand | Mausrad oder Trackpad-Pinch zum Mauszeiger / `+` `-` (auch Ziffernblock) |
| Hinfahren | Doppeltippen | Doppelklick auf das Gelände (ohne Werkzeug) |
| Drehen | 2 Finger drehen (ab 12° Verdrehung) | rechte oder mittlere Maustaste waagrecht ziehen, Laptop: `Alt` + links – dreht um den markierten Punkt unter dem Mauszeiger / `Q` `E` |
| Kippen | 2 Finger parallel hoch/runter / Knopf **2D/3D** | rechte oder mittlere Maustaste senkrecht ziehen / `R` `F` oder `Bild↑` `Bild↓` |
| Norden ausrichten | Kompass antippen (lange drücken: auch Neigung zurück) | Kompass / `N` oder `Pos1` |
| Abbrechen | ✕ | `Esc` (auch Fotomodus beenden) |
| Pause | Pause-Knopf | Leertaste |

Zwei Finger: In den ersten gut 10 px wird entschieden, was die Geste ist – bewegen sich beide Finger parallel und überwiegend senkrecht (höchstens 30° schräg, Abstand ändert sich um weniger als 10 %), wird nur gekippt; sonst wird gezoomt, verschoben und (ab 12°) gedreht, aber nicht gekippt. Bauen mit dem Finger: Ziehen verschiebt immer die Karte, außer es startet auf einem runden Punkt (Griff) oder dem Gebäude; Lifte setzt man durch Antippen von Tal- und Bergstation, Bäume wischt man nur mit eingeschaltetem 🖌 Pinsel. Zwei Finger navigieren immer.

Tastatur über die Lage der Tasten (gleich auf QWERTZ, QWERTY und AZERTY); sie reagiert nicht, solange `Strg`, `Alt` oder `Cmd` gedrückt ist oder ein Eingabefeld den Fokus hat. Nach dem Loslassen gleitet die Karte kurz nach – abschaltbar unter Menü → Spiel → **Trägheit**.

## Betrieb auf dem Server

Zielumgebung: PHP 8.4 in FrankenPHP (Caddy) im Docker-Container, Document Root `public/`, unbekannte Pfade gehen an `public/index.php`. Der Code liegt schreibgeschützt unter `/app`; geschrieben wird nur ins Datenverzeichnis (`APP_DATA_DIR`). HTTPS endet vor der App (Cloudflare). Deploy: Git-Commit holen, `composer install --no-dev --no-scripts --no-plugins`, Container neu starten – es gibt **keinen** npm- oder sonstigen Build (die Spieldateien liegen fertig unter `public/`).

Nach einem Deploy mit neuen Migrationen (Ordner `migrations/`) einmal ausführen:

```
php bin/console migrate      # ohne Rückfragen; "php bin/console status" zeigt offene Migrationen
```

**Content-Security-Policy:** Alle Seiten aus PHP senden eine strenge Richtlinie (`Http::CSP` in `src/Http.php`): Skripte nur von der eigenen Adresse, keine Inline-Skripte, kein `eval`, keine fremden Quellen (Bilder zusätzlich als `data:`/`blob:`). Inline-Styles bleiben erlaubt. Verstöße meldet der Browser an `/csp-report`; sie stehen als eine Zeile `CSP-Verstoß: …` im Container-Log (nur Richtlinie, blockierte Quelle und Seite ohne Abfrageteil). Neue Skripte gehören deshalb immer als Datei unter `public/js/`, nie inline ins HTML oder als `onclick="…"`-Attribut. `node tools/csp-test.js` klickt sich durch das Spiel und meldet jeden Verstoß.

**Fehlerberichte:** Unerwartete Ausnahmen im Spiel (Bildschleife, Bus-Ereignisse, `window.onerror`, unbehandelte Versprechen) fängt `Game.fail()` ab: Das Spiel läuft weiter, und jede Meldung geht einmal (höchstens fünf pro Sitzung) an `/js-report`. Im Container-Log steht dann `JS-Fehler <Version> [Ort]: Meldung | Stapel | Browser`. Bei Berichten wie „alles hängt“ zuerst dort nachsehen.

`/health` liefert ohne Anmeldung `200 ok`, wenn die Datenbank erreichbar und aktuell ist, sonst `503`.

### Umgebungsvariablen

| Name | Bedeutung | Beispiel |
| --- | --- | --- |
| `APP_DATA_DIR` | Datenverzeichnis (Datenbank, Sitzungen); ohne Angabe `var/` im Projekt | `/data` |
| `APP_URL` | öffentliche Adresse, daraus entsteht die Google-Rückleitung `APP_URL/auth/callback` | `https://pistengaudi.example.de` |
| `GOOGLE_CLIENT_ID` | OAuth-Client-ID aus der Google Cloud Console | `1234-abc.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | zugehöriges Client-Secret | `GOCSPX-…` |
| `ALLOWED_EMAILS` | optional: nur diese Google-Konten dürfen spielen (kommagetrennt) | `anna@gmail.com,ben@gmail.com` |
| `ALLOWED_DOMAINS` | optional: nur Konten dieser Domains (z. B. Google Workspace) | `verein.example.de` |
| `ADMIN_EMAILS` | Google-Konten mit Admin-Bereich (Benutzerliste, Spielstände ansehen, sperren), kommagetrennt | `anna@gmail.com` |
| `SESSION_LIFETIME_DAYS` | wie lange man angemeldet bleibt (Standard 90) | `90` |
| `APP_ENV` | `production` (Standard) oder `development` | `production` |
| `APP_DEBUG` | nur zusammen mit `APP_ENV=development`: Fehlertext im Browser | `0` |
| `DEV_LOGIN_EMAIL` | nur Entwicklung: Anmeldung ohne Google als diese Adresse | *(im Betrieb leer lassen)* |

Sind weder `ALLOWED_EMAILS` noch `ALLOWED_DOMAINS` gesetzt, darf jedes Google-Konto spielen.

**Admin-Bereich:** Für Konten aus `ADMIN_EMAILS` gibt es auf dem Startbildschirm und im Menü unter *Spiel* den Knopf 🛡️ Admin. Er zeigt alle Benutzer (voller Name, E-Mail, Nickname, Anmeldung, letzte Speicherung) mit ihren Spielständen; jeden Spielstand kann man im Ansehen-Modus öffnen (nur lesen). Gesperrte Benutzer werden sofort abgemeldet, können sich nicht mehr anmelden und erscheinen nicht in der Hall of Fame; ihre Spielstände bleiben erhalten. Admins selbst lassen sich nicht sperren.

### Google-Anmeldung einrichten

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt anlegen (oder ein vorhandenes wählen).
2. **APIs & Dienste → OAuth-Zustimmungsbildschirm** (bzw. „Google Auth Platform → Branding“): App-Name „Pistengaudi“, Support-E-Mail, ggf. Logo und die Domain eintragen. Zielgruppe **Extern**. Bereiche: `openid`, `email`, `profile` (sind Standard, keine Prüfung durch Google nötig). Im Testmodus dürfen sich nur eingetragene Testnutzer anmelden – zum Freischalten für alle auf **Veröffentlichen** stellen.
3. **APIs & Dienste → Anmeldedaten → Anmeldedaten erstellen → OAuth-Client-ID**: Anwendungstyp **Webanwendung**.
   - Autorisierte JavaScript-Quellen: `https://pistengaudi.example.de`
   - Autorisierte Weiterleitungs-URIs: `https://pistengaudi.example.de/auth/callback` (genau so, wie es aus `APP_URL` entsteht)
4. Client-ID und Client-Secret als `GOOGLE_CLIENT_ID` und `GOOGLE_CLIENT_SECRET` in die env-Datei des Containers eintragen, `APP_URL` setzen, Container neu starten.

### Datenschutz

Gespeichert werden je Konto: Google-Kennung, E-Mail-Adresse, Name, Profilbild-Adresse, Zeitpunkt und IP der letzten Anmeldung sowie bis zu 5 Spielstände (je Platz mit bis zu 10 älteren Sicherungsständen) sowie der Nickname, die eigenen Gästebuch-Einträge mit Zeitpunkt, für die Hall of Fame je Gebiet die Bestwerte aus Karriere-Spielen und bei gesperrten Konten Zeitpunkt und Grund der Sperre. In der Hall of Fame sehen andere Spieler nur den Nickname und können sich das beste Karriere-Skigebiet je Gebiet ansehen; beides lässt sich dort abschalten. Die öffentliche Datenschutzerklärung und das Impressum stehen in `templates/legal.php` (`/datenschutz`, `/impressum`, ohne Anmeldung erreichbar, verlinkt ganz unten im Hauptmenü und auf der Anmeldeseite).

### Auswertung

Damit sichtbar wird, wie wirklich gespielt wird, meldet das Spiel (`public/js/track.js`) kleine, pseudonyme Ereignisse an `POST /api/track`: Bauaktionen, Ablehnungen mit Grund, Bauversuche, Tutorial-Schritte, genutzte Funktionen, Tages- und Saisonwerte (Einnahmen und Kosten nach Quelle, Beschwerden), Ziele und Medaillen, das Ende jeder Sitzung, Geräteklasse, Betriebssystem und technische Probleme – keine Namen, E-Mail- oder IP-Adressen, keine Freitexte. Der Server (`src/Track.php`) nimmt nur bekannte Ereignistypen und kurze Kennungen an und hängt je Paket eine Zeile an `APP_DATA_DIR/track/JJJJ-MM.jsonl` an (nicht in die Datenbank).

- **An und aus** schaltet ein Admin im Admin-Bereich (Block „Spielauswertung“, für alle Spieler). Nach der Installation ist die Auswertung **aus**; erst die Datenschutzerklärung veröffentlichen (Abschnitt „Auswertung des Spielverlaufs“ in `templates/legal.php`), dann einschalten. Abschalten löscht nichts. Laufende Spiele merken es beim nächsten Paket (Antwort `410`).
- **Pseudonym:** HMAC der Konto-ID mit einem Zufallsschlüssel in `APP_DATA_DIR/track/salz` (wird beim ersten Paket angelegt, kommt nie in den Download – nicht löschen, sonst bekommen alle Konten neue Pseudonyme).
- **Grenzen:** höchstens 16 KB und 100 Ereignisse je Paket, 50 MB je Monatsdatei (danach nimmt der Server in diesem Monat nichts mehr an). **Aufbewahrung 6 Monate:** ältere Monatsdateien werden gelöscht, sobald eine neue angelegt wird.
- **Download:** Im Admin-Bereich „📦 Herunterladen“ (1 Monat, 3 Monate, alles) liefert `pistengaudi-auswertung-JJJJ-MM-TT.zip` mit `LIESMICH.md` (Format und alle Felder), `ereignisse-JJJJ-MM.jsonl`, `spielstaende.jsonl` (Kennzahlen aller aktuellen Spielstände) und `gaestebuch.jsonl` (mit Pseudonym statt Namen). Gesperrte Konten und Konten mit Widerspruch fehlen in Spielständen und Gästebuch. Das ZIP schreibt der Server selbst (die PHP-Erweiterung `zip` ist im Container-Image nicht sicher vorhanden). Nur das ZIP weitergeben, nie die Datenbank.
- **Bericht:** ZIP außerhalb des Repos (oder unter `var/auswertung/`, das in `.gitignore` steht) entpacken, dann `node tools/track-report.js <Ordner>`: Überblick, neue Spieler, Tutorial-Trichter, Baureihenfolge, Abbruchstellen (`--weg Tage`: ab wann jemand als weg gilt), Ablehnungen, Bauversuche, Funktionen, Wirtschaft, Ziele, Technik. Zum Ausprobieren ohne echte Daten: `node tools/track-report.js --beispiel <Ordner>` legt dort Beispieldaten an.
- **Löschwunsch oder Widerspruch** (per E-Mail, auch beim Löschen eines Kontos): `php bin/console track:forget <E-Mail|ID>` entfernt alle Zeilen des Kontos aus allen Monatsdateien und setzt es auf die Widerspruchsliste `APP_DATA_DIR/track/ohne` – danach antwortet der Server diesem Konto mit `410` und das Spiel sammelt nichts mehr.

## Neue Version veröffentlichen

Damit installierte Apps das Update bekommen, die Version an vier Stellen gemeinsam erhöhen:

- `CACHE` in `templates/sw.js` (der Service Worker wird über PHP mit `Cache-Control: no-store` ausgeliefert, damit kein Zwischenspeicher wie Cloudflare einen alten Stand hält; `/version` zeigt die ausgelieferte Version)
- `GAME_VERSION` in `public/js/main.js`
- alle `?v=` in `templates/app.html`
- alle `?v=` in `public/manifest.webmanifest`

Neue JS-Dateien gehören zusätzlich als `<script>` in `templates/app.html` und in die Liste `FILES` in `templates/sw.js`.

Vor jedem Push `node tools/js-check.js` ausführen (braucht ESLint 9 und das Paket `globals`, z. B. `npm i -g eslint@9 globals`). Es prüft alle Spieldateien zusammen in der Reihenfolge aus `app.html` (sie teilen sich einen globalen Gültigkeitsbereich) auf Syntaxfehler, doppelte globale Namen, unbekannte Namen und weitere sichere Fehler, außerdem ob jede Datei in `app.html` und in `FILES` steht. Die CI macht dasselbe, führt die Simulationstests aus und lässt zusätzlich die Wirtschafts-Simulation zwei Saisons laufen; schlägt etwas fehl, wird nicht deployt.

`node tools/sim-test.js` (rund 30 Sekunden, ohne Abhängigkeiten; unabhängige Teile laufen gleichzeitig) lässt die Simulation ohne Grafik mit festem Zufall laufen: im Vorführgebiet, in einem Gebiet, aus dem man nur mit der Kabinenbahn ins Tal kommt (der Fehler „Gäste steckten fest“ aus 2.30.0), im Benchmark-Gebiet als Karriere und auf einem echten Gebiet mit Zubringerlift. Geprüft wird: Niemand muss geborgen werden, nach Betriebsende sind alle zu Fuß auf dem Heimweg und niemand steht still, Geld und Tageswerte sind gültige Zahlen, Speichern und Laden ergibt denselben Stand, alte Spielstände ohne neuere Felder laden und laufen weiter. Neue gespeicherte Felder gehören dort in die Liste `dropped`; für einen behobenen Simulationsfehler kommt ein Szenario dazu, das ihn nachstellt.

Dazu einen Eintrag in `CHANGELOG` (`public/js/news.js`) ergänzen. Auf dem Startbildschirm übernimmt die App eine neue Version selbst (auch die installierte App auf iPhone/iPad, beim Öffnen oder Zurückkehren); in einem laufenden Spiel erscheint „Neue Version verfügbar – tippen zum Aktualisieren“, das Spiel wird vorher gespeichert.

## Aufbau

**Server (PHP, ohne Fremdpakete):**

| Datei | Inhalt |
| --- | --- |
| `public/index.php` | Einstiegspunkt für alle Pfade ohne Datei unter `public/` |
| `src/bootstrap.php` | Zeitzone Europe/Berlin, Fehlerbehandlung (immer ins Container-Log), Autoloader, Datenverzeichnis anlegen |
| `src/App.php` | Routen: `/` (Spiel, nur angemeldet), `/login`, `/auth/google`, `/auth/callback`, `/logout`, `/impressum`, `/datenschutz`, `/health`, `/version`, `/sw.js`, `/csp-report`, `/js-report`, `/api/…` |
| `src/Auth.php` | Google-Anmeldung (OpenID Connect) und Sitzung im Datenverzeichnis; gesperrte Konten werden abgemeldet |
| `src/Guestbook.php` | Gästebuch: Einträge lesen und schreiben (`GET/POST /api/guestbook`), löschen nur für Admins (`DELETE /api/guestbook?id=…`) |
| `src/Fame.php` | Hall of Fame: Bestwerte je Spieler und Gebiet, Ranglisten, Ausblenden (`GET/PUT /api/fame`), Skigebiet ansehen (`GET /api/fame/view?user=…&map=…`), Nickname (`PUT /api/nickname`) |
| `src/Admin.php` | Admin-Bereich (`ADMIN_EMAILS`): Benutzerliste mit Spielständen (`GET /api/admin/users`), Sperren (`PUT /api/admin/block`), Spielstand ansehen (`GET /api/admin/save?user=…&slot=…`) |
| `src/Api.php`, `src/Saves.php` | Spielstand-API (`GET /api/saves`, `GET/PUT/DELETE /api/save?slot=1…5`, `GET /api/me`) und Speicherung mit Revision und Sicherungen je Platz |
| `src/Db.php`, `src/Migrator.php`, `migrations/` | SQLite im Datenverzeichnis, Migrationen per `bin/console migrate` |
| `src/Config.php`, `src/Http.php`, `src/Paths.php` | Umgebungsvariablen, Proxy-Header (HTTPS, Client-IP), Pfade |
| `templates/` | Spielseite (`app.html`), Anmeldeseite (`login.php`), Impressum und Datenschutz (`legal.php`), Service Worker (`sw.js`) |
| `tests/run.php` | Tests: `php tests/run.php` |

**Spiel (Browser):** Klassische `<script>`-Dateien ohne Module und ohne Build unter `public/`. Die Reihenfolge in `templates/app.html` ist wichtig. three.js liegt als gebündelte Datei unter `public/js/vendor/three.min.js` (Version 0.187, globales `THREE`).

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
| `js/fridingen.js` | Häuser von Fridingen an der Donau, nach Fotos modelliert (`FRIDINGEN`), dazu einfache Fernmodelle |
| `js/muehlheim.js` | Häuser von Mühlheim an der Donau und Schloss Bronnen |
| `js/anlagen.js` | Fridingen außerhalb der Altstadt: Schulzentrum, Freibad, Werke, Berggasthof, Kapellen, Naturbühne, Tankstelle, Burgreste |
| `js/formen.js` | Ortshäuser in ihrer echten Form (Grundriss, Dach, Gauben, Kamine, Solarfelder) aus `M.formen` |
| `js/boden.js` | Boden und Grün der Orte nach dem Luftbild: Asphalt, Pflaster, Höfe, Rasen, Hecken, Bäume, Brücken, geparkte Autos (`data/maps/<id>.boden`) |
| `js/fassaden.js` | Fassaden echter Häuser (Fenster, Läden, Tore, Fachwerk, Farben) auf den Formen aus `formen.js` |
| `js/sportplatz.js` | Sportplatz in Fridingen: Rasen mit Linien als Bild auf dem Gelände, Tore, Flutlicht, Netz, Bande, Unterstände |
| `js/kleines.js` | Kleinteile echter Orte: Wegkreuze, Bänke, Laternen, Haltestellen, Strommasten, Bahnbrücken, Donauwehr, Aussichtsturm |
| `js/beuron.js` | Kloster und Ort Beuron, Jägerhaus, Ziegelhütte, Burg Wildenstein, Ruine Kallenberg |
| `js/fx.js` | Farbabstimmung, räumliche Wolken, Texturen für Fels, Nadeln und Erosion, Filmeffekte am Computer |
| `js/scene.js` | three.js-Szene: Gelände mit Textur, Wald, Objekte, Figuren, Licht, Himmel, Wetter, Partikel, Kamera, Bauvorschau |
| `js/sound.js` | Klänge und Umgebungsgeräusche über WebAudio (ohne Audiodateien) |
| `js/input.js` | Touch, Maus und Tastatur |
| `js/icons.js` | Liniensymbole für Leiste, HUD und Knöpfe |
| `js/ui.js` | HUD, Bauleiste, Werkzeuge und Editoren, Infofenster, Menü, Dorf, Beschriftungen |
| `js/photo.js` | Fotomodus |
| `js/savefile.js` | Spielstand-Plätze (`Slots`) sowie Spielstand als Datei exportieren und importieren |
| `js/tutorial.js` | Geführter Einstieg |
| `js/news.js` | Neuigkeiten (Changelog), Gästebuch und Hall of Fame |
| `js/cloud.js` | Spielstände mit dem Server abgleichen (je Platz: Hochladen, Löschen, Konflikte zwischen Geräten) |
| `js/bench.js` | Benchmark-Modus (`?bench=1`) |
| `js/demo.js` | Vorführ-Skigebiet im Hintergrund des Startbildschirms (voll ausgebaut, Gäste unterwegs, Uhr steht auf 11:30) |
| `js/admin.js` | Admin-Bereich im Spiel (nur für Konten aus `ADMIN_EMAILS`) |
| `js/main.js` | Start, Spielschleife, Auto-Grafik, Leerlauf, PWA |
| `sw.js` (liegt unter `templates/`, ausgeliefert über PHP) | Service Worker für den Offline-Betrieb |
| `data/maps/` | Kartendaten der echten Gebiete (erzeugt, nicht von Hand bearbeiten) |
| `tools/maps/` | Werkzeug, das die Kartendaten erzeugt (Node.js, ohne Abhängigkeiten) |

## Leistung messen

`/?bench=1` baut ein festes Testgebiet (10 Lifte, 13 Pisten, 92 Gebäude, gut 300 Gäste um 11 Uhr, immer gleicher Zufall) und misst drei Ansichten (Start, Talstation, Übersicht): Dreiecke und Draw-Calls getrennt für Bild und Schattenpass sowie die JS-Zeit pro Frame (Simulation, Szene, Rendern, UI). Das Ergebnis erscheint als Tabelle mit Bildern und steht in `window.BENCH`. Parameter: `q=minimal|niedrig|mittel|hoch|ultra` (Grafikstufe), `w=` Frames zum Einschwingen (Standard 45), `n=` gemessene Frames (Standard 90), `t=` Uhrzeit fürs Licht in Spielminuten (z. B. `t=1150` für Nacht; Betrieb und Gäste bleiben auf 11 Uhr). Mit `ab=1` misst ein Lauf abwechselnd alt, neu, alt, neu (Shader ohne und mit Berg- und Wolkenschatten) und zeigt den Vergleich je Ansicht (`ab=2`: zusätzlich die Varianten `vert` – Objekte lesen die Schatten je Eckpunkt – und `ohne` – Objekte ohne Schatten) – so lässt sich auf einem Handy im selben Zustand vergleichen; Messungen zu verschiedenen Zeiten schwanken dort stärker als der Unterschied. Im Benchmark wird nichts gespeichert.

Die JS-Zeit fürs Rendern ist nur das Abschicken der Befehle; was die Grafikkarte daran rechnet (Shader, Füllrate), zeigen zwei weitere Werte je Ansicht:

- `ms.gpu` / `ms.gpuLo` / `ms.gpuP95`: Zeitabfrage der Grafikkarte (Median, schnellstes Zehntel und 95. Perzentil; `null`, wenn der Browser sie nicht anbietet, z. B. Safari auf dem iPhone). `gpuLo` schwankt am wenigsten und ist der Wert zum Vergleichen.
- `ms.gpuSync`: 20 Bilder direkt hintereinander zeichnen und auf die Grafikkarte warten, Zeit je Bild (bester aus sechs Durchgängen) – geht auf jedem Gerät

Dazu `ms.frameMed`/`ms.frameP95` (Abstand der Bilder, durch die Bildwiederholrate gedeckelt) und `ms.renderP95`. „Ergebnis kopieren“ legt alles als JSON in die Zwischenablage (für Messungen auf dem Handy).

**Vor und nach jeder Grafikänderung messen:** `node tools/bench-run.js --gpu --out tools/bench/vorher.json` fährt den Benchmark für alle fünf Stufen in einem sichtbaren Chromium mit echter Grafikkarte, bewusst groß (1920 × 1080 bei Pixeldichte 2), damit die Arbeit je Bildpunkt die Messschwankung überwiegt. Unter WSL stellt das Werkzeug Mesa selbst auf den D3D12-Treiber; läuft trotzdem Software-Grafik, meldet es das. Ohne `--gpu` läuft Software-WebGL, dann stimmen nur Dreiecke und Draw-Calls. `node tools/bench-run.js --compare vorher.json nachher.json` zeigt die Abweichungen und endet mit Code 1, wenn ein Wert schlechter wurde (GPU-Zeit `gpuLo`: +5 % und +0,4 ms, `gpuSync`: +8 % und +0,6 ms, JS-Zeiten: +25 % und +1,2 ms, Zählwerte: +1 %; die Schwellen liegen knapp über dem, was zwei Läufe mit gleichem Code voneinander abweichen). Weitere Optionen stehen im Kopf der Datei. Die Ergebnisse unter `tools/bench/` gelten nur für das jeweilige Gerät und werden nicht eingecheckt. Vergleichswerte immer direkt vor der Änderung auf demselben Gerät neu messen (am besten abwechselnd alt, neu, alt, neu): Ältere Werte taugen nicht, weil der Rechner je nach Last und Wärme insgesamt schneller oder langsamer läuft – das zeigt sich daran, dass auch `sim` (ohne Grafik) abweicht.

`node tools/shots.js --gpu --out /tmp/vorher` speichert Bilder fester Ansichten (Benchmark-Gebiet mit Bergsee und ein echtes Gebiet samt Ort und Fluss, auch flach zum Horizont und mit Blick zur Sonne; Karte mit `--map donautal`) zu mehreren Uhrzeiten (`--t 660,1010`), wahlweise im Sommer (`--sommer`) – für Vorher-nachher-Vergleiche bei Grafikänderungen.

## Kamerasteuerung testen

`node tools/touch-test.js` prüft die Touch-Gesten (Fenster 390×844, Finger über das Chrome DevTools Protocol `Input.dispatchTouchEvent`): Pinch am Fingermittelpunkt, keine Nebenbei-Drehung oder -Kippung, Kippen nur mit parallelen senkrechten Fingern, Schwung, Doppeltipp, Zwei-Finger-Tipp, Einhand-Zoom, Lift per Tippen–Tippen, Griffe, Bäume-Pinsel, Kompass und 2D/3D.

`node tools/context-test.js` spielt mit `WEBGL_lose_context` nach, was Handys tun, wenn sie den Grafikspeicher freigeben: Kommt die Grafik zurück, zeichnet dasselbe Spiel weiter (währenddessen steht die Zeit still); kommt sie nach 4 Sekunden nicht zurück, speichert das Spiel, lädt neu und öffnet denselben Spielstand mit derselben Kamera. Ein zweiter Verlust kurz danach zeigt einen Knopf „Neu laden“ statt endlos neu zu laden, und im Hintergrund wird erst neu geladen, wenn die App wieder zu sehen ist. Geht die Grafik mehrmals kurz hintereinander verloren und kommt jedes Mal wieder, lädt das Spiel einmal neu und startet eine Stufe sparsamer.

`node tools/cloud-test.js` prüft das Hochladen der Spielstände: Geht nur die Antwort des Servers verloren, erscheint keine Konfliktmeldung; ein neuerer Stand von einem anderen Gerät wird weiterhin erkannt.

`node tools/track-test.js` spielt eine kurze Karriere und prüft, was der Server davon für die Auswertung gespeichert hat (jedes Feld beschrieben, Einnahmequellen ergeben zusammen die Tageseinnahmen).

Mit `PG_GPU=1` davor laufen die Browser-Tests in einem sichtbaren Chromium auf der echten Grafikkarte: viel schneller, und mehrere können gleichzeitig laufen.

`node tools/ipad-test.js` meldet sich wie ein iPad (als Mac mit Touch) und prüft: Das Spiel startet auf „Mittel“ mit kleiner Geländetextur, beim Wechsel zwischen großen Karten wächst der Grafikspeicher nicht, und nach einem Absturz startet es mit sparsamer Grafik. Ein echtes iPad ersetzt der Test nicht.

`node tools/economy-sim.js [Saisons] [Seed]` spielt ohne Grafik eine Karriere auf dem Fantasieberg durch: Ein Bot baut nach einer festen Liste aus, sobald das Geld reicht, kauft die nötigen Grundstücke, setzt den Ticketpreis knapp unter „fair“ und macht Generalrevisionen. Ausgegeben werden je Saison Kontostand, Gewinn, Gewinnsteuer, Gäste und Ausbau – zum Einstellen der Wirtschaft (Werte in `public/js/data.js`: `LIFT_STAFF`, `GOODS`, `TAX`, `LAND_GROWTH`/`LAND_MAX`, `WEAR_*`).

`node tools/camera-test.js` prüft die Maus- und Tastatursteuerung im echten Spiel (Playwright mit Chromium als Entwicklungswerkzeug, lokal oder global installiert; startet selbst einen PHP-Testserver mit Dev-Anmeldung, oder `PG_URL=…` für einen laufenden). Geprüft werden u. a.: Zoom zum Mauszeiger und Greifen mit links (Punkt bleibt unter dem Mauszeiger, < 5 px), Drehen um den Punkt unter dem Mauszeiger, gleichmäßiges Fahren mit `W`, `Shift` schneller, `Strg`+`D` ohne Wirkung, Herauszoomen auf echten Karten bis 7.000 m.

## Kartendaten echter Gebiete erzeugen

```
node tools/maps/build.js            # alle Gebiete
node tools/maps/build.js ischgl     # nur eines
```

Die Gebiete stehen in `tools/maps/regions.js` (Mittelpunkt, Größe, Hauptort). Das Werkzeug lädt Höhenkacheln (AWS Terrain Tiles, Terrarium-Format) und OpenStreetMap-Daten über die Overpass-API, speichert die Rohdaten in `tools/maps/.cache/` und schreibt je Gebiet eine JSON-Datei nach `public/data/maps/` sowie die Übersicht `public/data/maps/index.json`. Hinter einem Proxy mit `NODE_USE_ENV_PROXY=1` starten.

Quellen: Gelände © AWS Terrain Tiles (u. a. SRTM, Copernicus DEM/EU-DEM, Landesvermessungen), Karte © OpenStreetMap-Mitwirkende, Lizenz ODbL. Trauf- und Dachhöhen der Häuser um Mühlheim und Fridingen aus dem 3D-Gebäudemodell LoD2, ihre Formen aus LoD2 und dem Oberflächenmodell DOM1, Dachfarben und Solarfelder aus dem Luftbild DOP20 Straßen, Höfe, Gärten, Hecken und Bäume der Orte aus dem Liegenschaftskataster ALKIS (nur Flächen, keine Eigentumsdaten), DOM1 und DOP20 und die Felsen im Donautal aus dem Geländemodell DGM1: LGL, www.lgl-bw.de, dl-de/by-2-0 (bearbeitet; `node tools/maps/build.js --hoehen`, `--dach`, `--formen`, `--boden` bzw. `--konturen` liest nur sie neu ein). Farben und Fenster der Häuser an Bahnhofstraße, Donaustraße und Oberem Damm in Fridingen sowie an der Landesstraße und in der Unterstadt von Mühlheim nach Straßenbildern von Mitwirkenden auf Mapillary, CC BY-SA 4.0 (nur angesehen, keine Bilder im Projekt).

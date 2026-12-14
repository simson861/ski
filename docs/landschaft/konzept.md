# Umsetzungskonzept: realistischere Landschaft (Wald, Schnee, Wiesen, Straßen)

Stand: 14.12.2026, Code-Stand 3.3.0 (`84c69c5`). Alle Zeilennummern beziehen sich auf diesen Stand.

## 1. Ziel und Zielbild

Die Umgebung soll aus der Spielkamera so wirken wie die Luftbilder vom Donautal (Stiegelesfels, Schloss Bronnen):

- **Wald:** geschlossenes Kronendach, der Boden ist nie zu sehen, dunkle Fichtenbestände und helles Laub stehen gemischt.
- **Fels:** ragt hell aus dem Wald heraus (nicht Teil dieses Konzepts, wirkt aber erst mit dichtem Wald richtig).
- **Wiesen:** ruhige, klar begrenzte Flächen in zwei bis drei Grüntönen, am Fluss dunkler.
- **Wege:** schmale, helle Linien mit scharfem Rand; Uferbäume am Fluss.
- **Schnee:** liegt nach Gelände verteilt (Mulden voll, Kuppen und Südhänge dünn), nicht in Zufallsflecken.

Methode: **Regeln statt Modelle.** Jede Fläche bekommt ihr Aussehen aus Daten, die das Spiel schon hat (Höhe, Neigung, Hangrichtung, Krümmung, Walddichte, Wasser, OpenStreetMap). Dazu kommen Füllobjekte, die nur gezeichnet werden. Kein externes Werkzeug, keine Bilddateien.

## 2. Feste Regeln für alle Pakete

Diese Punkte sind nicht verhandelbar; ein Verstoß macht Spielstände kaputt oder kostet Bildrate.

1. **Die Baumliste `G.trees` bleibt bitgleich.** Gefällte Bäume stehen im Spielstand als Index. `genTreesReal` (terrain.js:213) fragt `Maps.onRoad`, `M.forest`, `M.water`, `M.built`, `M.rock` ab. Diese Daten dürfen sich für bestehende Karten nicht ändern. Neue Kartendaten (Feldwege, Felder) kommen deshalb in **eigene Felder** (`M.tracks`, `M.fields`), nie in `M.roads` oder die bestehenden Masken. Prüfung: Baumliste vor und nach der Änderung erzeugen und vergleichen (wie bei den Felswänden, siehe CLAUDE.md).
2. **Alles Neue ist nur gezeichnet.** Simulation, Navigation und Bauregeln sehen nichts davon. Füllbäume blockieren nichts und werden nicht gefällt; sie verschwinden, wo ein Baum der Liste gefällt ist.
3. **Qualitätsstufen und Speicher:** Auf „Niedrig“ und bei `S3.lowMem` bleibt alles wie heute. Am Handy (`S3.isMobile()`) gelten die kleineren Werte der Tabellen unten.
4. **Jedes neue beleuchtete Material** geht durch `S3.patchSun(mat)` (nach den anderen `onBeforeCompile`-Änderungen).
5. **Rauschen im Shader** nur aus `uTnTex` oder mit `tHash` (Ganzzahl); keine Gleitkomma-Hashes.
6. **Arbeit in Zeitscheiben** muss in jeder Scheibe weiterkommen (wie `syncCuts` mit `cutAt`).
7. **Messen:** vor und nach jeder Stufe `tools/bench-run.js --gpu` abwechselnd alt/neu auf allen vier Stufen und `tools/shots.js --gpu` (Sommer und Winter). Grenzen: Bildzeit auf „Hoch“ höchstens +10 %, auf „Mittel“ höchstens +3 %, „Niedrig“ unverändert; Ladezeit eines Spiels höchstens +1 s.
8. **Jede Stufe ist eine eigene Version** mit Versionssprung an allen vier Stellen und `CHANGELOG`-Eintrag in Spielersprache.

## 3. Reihenfolge

| Version | Inhalt | Risiko |
|---|---|---|
| 3.4.0 | Paket A: dichter Wald | mittel (Speicher, Ladezeit) |
| 3.5.0 | Paket B: Schnee nach Gelände | gering (nur Shader und eine kleine Textur) |
| 3.6.0 | Paket C: Wiesen; Paket D Stufe 1: Feldwege und Farben in der Bodentextur | gering, braucht Kartenbau mit Netz |
| 3.7.0 | Paket D Stufe 2: Straßen als eigenes Band | hoch (Höhenanschluss ans Gelände) |

Paket A zuerst, weil es am meisten bringt und weil B und C auf den Waldboden Bezug nehmen.

---

## 4. Paket A: dichter Wald (3.4.0)

### Ausgangslage

- Echte Karten: ein Baum je 22–25-m-Feld mit Wahrscheinlichkeit 0,86 im Wald (`genTreesReal`), also rund 14 Bäume je Hektar. Echter Wald hat 300–600.
- Begleitbäume (`compAt`, scene.js:1633): `Q.comp` = 2–3 je Baum, 2,6–6,2 m entfernt, nur wenn der Chunk sehr nah ist (`size > px * 3.2`, etwa 290 m).
- Laubbaum (`makeTree`, models.js:3137): Stamm 6,4 m, Krone rund 7 m breit. Bei 25 m Abstand bleibt der Boden zu drei Vierteln frei.
- Der Waldboden wird aus der Nähe nur um 16–38 % abgedunkelt (scene.js:972); der dunkle Waldteppich beginnt erst ab 600–2000 m.

### Was der Versuch gezeigt hat

`wald-versuch.patch` in diesem Ordner passt auf 3.3.0 (`git apply`). Bilder: `wald-versuch-oben.jpg`, `wald-versuch-nah.jpg`. Er ist ein Beleg, keine fertige Lösung.

| Messung (Donautal, „Hoch“, 1280 × 720, dieser PC) | heute | Versuch |
|---|---|---|
| Dreiecke, Waldansicht Sommer | 1,4–1,8 Mio. | 4,9–5,5 Mio. |
| Bildzeit Waldansicht | 8–11 ms | 5–12 ms (streut stark) |
| zusätzliche Fernbild-Instanzen | 0 | rund 1 Mio. für die ganze Karte |

Der Versuch hat drei Mängel, die die Umsetzung beheben muss: Er baut alle Füllbäume der ganzen Karte beim Laden (spürbar länger, nicht gemessen), er braucht rund 88 Byte je Instanz (bei 1 Mio. also etwa 90 MB), und er macht Kronen nur durch Verzerren breiter (dicke Stämme).

### A1 Füllbäume

**Daten:** neuer Wert `fill` in `QUAL` (scene.js:6–9).

| Stufe | `fill` Desktop | `fill` Handy/Tablet |
|---|---|---|
| Niedrig | 0 | 0 |
| Mittel | 3 | 0 |
| Hoch | 8 | 3 |
| Ultra | 10 | 4 |

**Lage** (Erweiterung von `compAt(k, i)`; `i >= Q.comp` heißt Füllbaum):

- Position: gleichverteilt im Quadrat ±15 m um den Baum `k` (`hash01(k, i, 11/12)`), bei der Fantasiekarte ±11 m (Raster 18 m).
- Nur wo Wald ist: Walddichte am Punkt (die Daten von `forestTex`, also `fdt`) mindestens `60 + hash01(k, i, 17) * 50` von 255. Damit franst der Rand aus und Einzelbäume auf der Wiese bekommen keine Haufen.
- Dieselben Sperren wie Begleitbäume: Pisten und Wege (`blocked`), gefällter Baum näher als 8 m, Wasser, Straße, Ort.
- Größe: 0,7–1,25 × Größe des Mutterbaums, Art wie der Mutterbaum (`kindOf(k)`).

**Eigenes Füllbaum-Modell** statt Verzerren: `makeTreeFill(kind, winter)` in models.js.

- Nur Krone und ein kurzer Stammstumpf, höchstens 60 Dreiecke (heute 130).
- Laubbaum: Krone 9–10 m breit, Ansatz bei 40 % der Höhe. Fichte: wie heute, nur 4 statt 7 Etagen.
- `aSnow` und Kronenschattierung wie bei `makeTree`, damit `matTreeV` unverändert passt.
- In `LIMITS` von `tools/model-check.js` aufnehmen.

**Nah (3D):** `treeMake.comp` (scene.js:1705) läuft bis `Q.comp + FILL` und nimmt für Füllbäume die Füll-Geometrie. Schwelle für `isComp` von `3.2 / 2.6` auf `2.1 / 1.7` (Füllbäume in 3D bis etwa 450 m). Kein Schattenwurf (wie heute).

**Fern (Fernbilder):** nicht für die ganze Karte auf einmal.

- Je Baum-Region (`RS` = 4 × 4 Chunks, scene.js:1578) ein eigenes `InstancedMesh` nur für Füll-Fernbilder, erzeugt und freigegeben wie `treeMake.near/free`: aufbauen, wenn die Region näher als `Q.lod * 1,2` ist, freigeben ab `Q.lod * 1,6`. Dahinter trägt der Waldteppich allein (ein Baum ist dort kleiner als 2 Bildpunkte).
- Aufbau in Zeitscheiben von 4 ms je Bild, nächste Region zuerst; die Liste merkt sich Region und Baumindex, bei dem sie stand (Regel 6).
- Attribut `aFill` (0/1) am Fernbild; `patchImpostor` blendet Füll-Fernbilder aus, wenn der Chunk `isComp` ist. Dafür den zweiten Kanal von `uNearTex` nutzen (`treeNear[bi * 4 + 1]`, gesetzt in `updateTreeLod`; die Textur ist schon RGBA). So ist es im Versuch gelöst.
- Budget: höchstens 300 000 Füll-Fernbilder gleichzeitig (rund 26 MB). Wird es überschritten, die fernsten Regionen zuerst freigeben.
- `customProgramCacheKey` von `patchImpostor` hochzählen.

**Spielzustand:** Nach dem Fällen (`G.treeAlive[k] = 0`) und nach dem Bauen müssen betroffene Chunks und Regionen neu entstehen. Heute baut `buildTrees()` alles neu; das genügt, solange die Füll-Regionen dabei verworfen werden. `Game.preBegin` braucht keine Änderung (keine neuen Schlüssel in `S3.modelCache`).

### A2 Waldboden

In `patchTerrain` die Zeile scene.js:972 ersetzen (im Versuch enthalten):

- Im Wald (`fDen > 0.18`) den Boden zu 85 % auf eine dunkle Bodenfarbe mischen: Sommer zwischen `vec3(0.028, 0.045, 0.024)` und `vec3(0.075, 0.065, 0.038)` nach `tNoise(tp * 0.45)`; Winter die vorhandene Schneefarbe × 0,5–0,75 (Schatten unter den Kronen).
- Gilt in jeder Entfernung bis zum Waldteppich (`1.0 - fFar`), nicht an senkrechtem Fels (`tSlope`).
- Die Schwelle `smoothstep(0.18, 0.55, fDen)` muss zur Füllbaum-Schwelle passen (60–110 von 255 = 0,24–0,43): Boden und Bäume enden an derselben Linie.

### A3 Farbvielfalt im Kronendach

- Füll- und Begleitbäume: Instanzfarbe nicht nur heller/dunkler, sondern drei Grüntöne nach einem Rauschen über 80 m (`makeNoise(G.seed + 909)`): gelbgrün, mittel, dunkel; Spanne ±12 % je Kanal.
- Fernbilder: dieselbe Farbe über `setColorAt`, damit Nah und Fern zusammenpassen.
- `uForestCol` bleibt das gewichtete Mittel der Arten.

### A4 Uferbäume und Waldsaum

- Uferbäume: in `smallAt` (scene.js:1658) entlang der Talflüsse (`M.flow` = 1) alle 8–14 m ein kleiner Laubbaum (Größe 0,5–0,8) oder Busch (`treeGeo.bush`) 3–10 m neben dem Ufer. Nur gezeichnet, nur in nahen Chunks, dieselben Sperren.
- Waldsaum: wo die Walddichte zwischen 0,15 und 0,3 liegt, Büsche auf dem 12-m-Raster von `smallAt`.

### Abnahme Paket A

- Donautal, Sommer, „Hoch“: In den Ansichten von `ansichten.js` (`wald-nah`, `wald-mittel`, `fels-oben`) ist im Wald kein Wiesengrün mehr zwischen den Bäumen zu sehen.
- Kamerafahrt über den Wald: kein Aufploppen ganzer Flächen (Hysterese), kein Ruckler beim Nachladen der Regionen.
- Dreiecke Waldansicht „Hoch“ höchstens 3,5 Mio., Bildzeit nach Regel 7.
- `tools/ipad-test.js` und `tools/context-test.js` bestehen; auf „Niedrig“ entsteht keine einzige Füll-Instanz.
- Baum fällen, Piste durch den Wald bauen, Gebäude setzen: Füllbäume verschwinden dort sofort.
- `tools/sim-test.js` unverändert grün (Baumliste gleich).

---

## 5. Paket B: Schnee nach Gelände (3.5.0)

### Ausgangslage

Winter-Zweig in `patchTerrain` (scene.js:974–992): Die Schneedecke ist `sDepth × Hangrichtung × (0.5 + tn) × (0.6 + 0.8 × tn5)`. Die beiden Rauschfaktoren schwanken zusammen zwischen 0,3 und 2,1 und bestimmen damit fast allein, wo der Boden durchschaut. Ab 100 cm rechnet der Shader gar nichts und die Fläche ist einheitlich weiß. Die Grundfarbe (`buildBaseColors`, scene.js:1118) ist `247 ± 10`.

### B1 Schneefang-Karte

Neue Größe je Höhenpunkt (`HN` × `HN`), berechnet in `reliefShade` (scene.js:1178), wo Krümmung und Horizont schon vorliegen. Ein zweites Ergebnisfeld `catch` (0…1, 0,5 = neutral):

- **Mulde/Kuppe:** `curv` (schon berechnet, positiv = Mulde): `+0,45 × curv`.
- **Wind:** feste Hauptwindrichtung West-Nordwest als Konstante `SNOW_WIND = [0.92, 0.38]` in data.js (das Spiel kennt nur eine Windstärke, keine Richtung). Luvhang (Gefälle gegen den Wind) `−0,2`, Leehang direkt hinter einer Kuppe (Kuppe innerhalb von 3 Zellen in Windrichtung) `+0,25`: Dort liegen Triebschnee und Wechten.
- **Steilheit:** ab Neigung 0,8 rutscht Schnee ab: `−0,3 × smoothstep(0.8, 1.2, Neigung)`.
- Am Kartenrand über zwei Zellen auf 0,5 ausblenden (Anschluss ans Panorama).

**Transport zum Shader:** `forestTex` von einem auf zwei Kanäle erweitern (`THREE.RGFormat`, R = Walddichte wie heute, G = Schneefang, bilinear aus dem Höhenraster hochgerechnet). Kein zusätzlicher Texturzugriff, denn der Shader liest `uForest` an der Stelle schon. Beim Fällen wird nur R neu geschrieben. Stufen ohne Wald-Zweig im Shader rechnen mit 0,5.

### B2 Schneedecke im Shader

`sEff` neu:

```
sEff = sDepth
     × (1.0 − 0.5 × max(sAsp, 0) + 0.3 × max(−sAsp, 0))    // Hangrichtung, wie heute
     × mix(0.45, 1.7, sCatch)                              // Mulde, Wind, Steilheit
     × (1.0 − 0.35 × fDen × uConifer)                      // Nadelwald fängt Schnee ab
     × (0.85 + 0.3 × tn5);                                 // nur noch ±15 % Rauschen
```

- `uConifer`: Anteil der Nadelbäume der Karte (aus `kindN` in `buildTrees`), eine Zahl.
- Aperer Rand: zusätzlich zur klaren Kante `smoothstep(0.8, 1.15, …)` ein Saum aus dünnem Schnee bis 1,6 (30 % Boden scheint durch). So wirken die Stellen ausgeapert statt ausgestanzt.
- Bodenfarbe `snowGround`: auf steilem Gelände (`tSlope > 0.5`) Schuttgrau statt Wiesenbraun.
- **Vorsicht:** Der Shader erkennt Schnee an der Grundfarbe (hell und bläulich, `sIs`). Änderungen an der Winter-Grundfarbe müssen innerhalb dieser Schwellen bleiben; neue Farbspiele deshalb im Shader nach `sIs` rechnen, nicht in `buildBaseColors`.

### B3 Oberfläche bei tiefem Schnee

Gilt immer, auch über 100 cm (das frühe Aussteigen betrifft nur die Deckung):

- Helligkeit nach Schneefang: windgepresste Kuppen 5 % grauer und härter, Mulden 3 % heller.
- Triebschnee-Muster in mittlerer Entfernung (300–2500 m): `uTnTex` ein zweites Mal lesen, Koordinaten in Windrichtung gedreht und 4:1 gestreckt, Helligkeit ±4 %. Ein Texturzugriff, kein Hash.
- Im Wald: Schnee blaugrau abgedunkelt (kommt mit A2).

### B4 Restschnee im Sommer

Sommer-Zweig (scene.js:993): `sH += (sCatch − 0.5) × 250.0`. Schneefelder halten sich in Mulden und Rinnen statt in Rauschflecken.

### Abnahme Paket B

- Bilder bei drei Schneehöhen (`G.snowBase` und `G.snowTab` von Hand auf 20, 60 und 150 cm setzen): Apere Stellen liegen auf Kuppen, Südhängen und Steilstufen; Mulden bleiben weiß.
- Aus 300 m Höhe ist kein Raster der Höhenpunkte (25–50 m) zu erkennen.
- Pisten, Dächer, Bäume und Panorama unverändert (sie lesen nur `SNOW_TAB_GLSL`).
- Bildzeit nach Regel 7; der Shader bekommt höchstens einen zusätzlichen Texturzugriff.

---

## 6. Paket C: Wiesen (3.6.0)

### Ausgangslage

`buildBaseColors` (scene.js:1069) rechnet die Sommerfarbe auf 1024 × 1024 Punkten: Höhe, zwei Rauschen (±20 und ±8), im Tal zufällige Flecken über 90 m, Hangrichtung, feuchte Mulden. Auf einer 12,8-km-Karte sind das 12,5 m je Punkt, also weiche Übergänge ohne Kanten.

### C1 Ruhigere Grundfarbe

- Rauschanteil `n1` von ±20 auf ±8, die Talflecken (`z2valley`) entfallen (C2 ersetzt sie).
- Grundton etwas gedeckter: `r 104 → 98`, `g 150 → 144`, `b 66 → 62`.

### C2 Schläge (Flurstücke)

Scharfe Flächen gehören nicht in die 1024er-Grundfarbe, sondern als Vektoren in `renderSplat` (scene.js:1202), das auf `TEX` (2048/4096) zeichnet, vor Straßen und Pisten.

- **Wo:** Wiese außerhalb des Waldes (Walddichte < 0,15), Neigung < 0,3, unter 1500 m, nicht Wasser, Ort oder Fels.
- **Form, Stufe 1 (ohne neue Daten, auch Fantasiekarte):** Voronoi-Zellen auf einem gestörten 140-m-Raster (`hash01` aus `G.seed`), je Zelle ein Vieleck. Zellen, deren Mittelpunkt die Bedingung nicht erfüllt, entfallen.
- **Aussehen:** je Zelle einer von vier Zuständen, als halbtransparente Füllung über der Grundfarbe:

  | Zustand | Anteil | Füllung |
  |---|---|---|
  | frisch gemäht | 25 % | `rgba(196, 204, 120, 0.22)` |
  | nachgewachsen | 35 % | keine |
  | hohes Gras | 25 % | `rgba(58, 96, 40, 0.20)` |
  | Weide | 15 % | `rgba(120, 130, 70, 0.14)` |

- Feldrain: Zellgrenze als Linie `rgba(60, 80, 40, 0.25)`, 2 m breit, nur bei `TEX` 4096.
- Mähstreifen nur bei `TEX` 4096 und nur auf „frisch gemäht“: Streifen von 10 m Breite, Deckkraft 0,06, Richtung je Zelle.
- Winter: nichts davon zeichnen.
- **Stufe 2 (echte Felder):** `tools/maps/build.js` holt `landuse=meadow|farmland|orchard|grass` und schreibt vereinfachte Vielecke (Toleranz 8 m, Mindestfläche 1 ha) nach `M.fields` (`[{ k, p }]`). Eigener Teilabruf `--flur <id>` nach dem Muster von `--felsen`. Äcker (`farmland`) im Sommer ocker bis hellbraun, das fehlt heute auf den Hochflächen des Donautals ganz. Vor dem Einchecken die Dateigröße je Karte prüfen (heute `donautal.json` 728 KB; Ziel höchstens +25 %).

### C3 Ufer und Mulden

In `buildBaseColors`: innerhalb von 30 m um Wasser (`Maps.maskAt(M, M.water, …)` in 3 × 3 Nachbarzellen) dunkler und satter (`r −14, g −4, b −6`).

### Abnahme Paket C

- Ansicht `fels-oben` (Donautal, Sommer): Die Talwiesen zeigen klar begrenzte Flächen in mindestens drei Tönen, der Fluss hat einen dunkleren Saum.
- Keine Schläge im Wald, auf Fels, im Ort oder oberhalb der Almstufe.
- `renderSplat` läuft bei jedem Pisten- und Gebäudebau: die Vielecke einmal je Spiel berechnen und zwischenspeichern (wie `this._osm` in `osmLayer`), nur zeichnen.

---

## 7. Paket D: Straßen und Wege

### Ausgangslage

`osmLayer` (scene.js:1299) malt Straßen als Linien in die Bodentextur: Breite 5–14 m (`ROADW`) plus 2 m heller Rand. Bei `TEX` 4096 und 12,8 km Karte sind das 3,1 m je Bildpunkt, bei 2048 sind es 6,3 m: Eine Wohnstraße ist ein bis zwei Bildpunkte breit und verwaschen. Die Karten enthalten nur Straßen ab Wohnstraße (build.js:124); Feldwege fehlen.

### Stufe 1 (3.6.0): Daten und Farben

- **Feldwege:** build.js holt zusätzlich `highway=track` (nur `tracktype` grade1–grade3 oder ohne Angabe) und `highway=service`. Ablage in **`M.tracks`** (`[{ w, p }]`, Breite 3 m), vereinfacht mit 5 m Toleranz, Mindestlänge 80 m. Eigener Teilabruf `--wege <id>`.
- **Nie in `M.roads`** (Regel 1): `Maps.onRoad` wird von Baumliste, Talboden (`M.valley`) und Bauregeln gelesen.
- `osmLayer`: Feldwege als helle Linie `rgba(196, 186, 160, 0.9)` (Winter: `rgba(214, 212, 208, 0.7)`), unter den Straßen. Asphalt im Sommer dunkler (`#6a6a6c` statt `#7f7d7a`), Rand schmaler (+1 m statt +2 m).
- Füll- und Begleitbäume meiden Feldwege (neue Abfrage `Maps.onTrack(M, x, z, 2)` in `compAt`), die Baumliste nicht.

### Stufe 2 (3.7.0): Straßenband aus der Nähe

Straßen bekommen wie Pisten ein eigenes Netz über dem Gelände. Die Linie in der Textur bleibt als Fernbild darunter.

- **Netz:** `S3.buildRoads()`. Je Kartenfeld (16 × 16 wie `buildCliffs`) ein zusammengeführtes Netz. Querschnitt: zwei Punkte je Stützstelle, Stützstellen alle 8 m (in Kurven alle 4 m). Höhe aus derselben Funktion wie das gezeichnete Gelände (`surfH`/`meshHeight` einschließlich Felswänden und Böschungen) plus 5 cm; `polygonOffset` wie `ribbonMaterial` (scene.js:3384).
- **Sichtweite:** höchstens `min(Q.coarse, 1500)` m. Weiter draußen wechselt das Gelände auf das grobe Netz (`coarseIndex`), dort würde das Band schweben. Ein- und Ausblenden je Kartenfeld im Takt von `updateTreeLod`.
- **Material:** ein `matRoad` (Lambert auf „Mittel“, Standard ab „Hoch“), `vertexColors`, durch `patchSun`. Im Shader aus den UV (quer in Metern, längs in Metern):
  - Asphalt mit feinem Korn aus `uTnTex`; Randlinie weiß bei `primary`/`secondary`; Mittellinie gestrichelt bei `primary`.
  - Feldweg: zwei Fahrspuren hell, Grasstreifen in der Mitte.
  - Winter: Hauptstraßen geräumt und dunkel-nass, Nebenstraßen und Feldwege schneebedeckt mit zwei Spurrillen.
- **Schneewall** (Winter, ab „Hoch“): je Seite ein zweites, 1,2 m breites und 0,5 m hohes Band an geräumten Straßen.
- **Neuaufbau:** wenn sich das Gelände darunter ändert (Einebnung für Gebäude oder Stationen). Je Kartenfeld eine Signatur aus den Einebnungen im Feld (wie `bankSig`), nur betroffene Felder neu.
- **Stufen:** „Niedrig“ kein Band; „Mittel“ Band ohne Wall und Markierung; Handy wie „Mittel“.
- **Bewusst nicht in dieser Stufe:** quer geneigte Straßen am Hang einebnen (wie die Schneebank der Pisten) und Brückenplatten über Flüsse. Beides erst, wenn das Grundband steht.

**Verworfene Alternative:** Abstandsfeld-Textur für scharfe Kanten im Gelände-Shader. Braucht bei 4096² rund 22 MB Grafikspeicher zusätzlich und lässt bei 2048² die dichten Ortsstraßen zusammenlaufen.

### Abnahme Paket D

- Stufe 1: Im Donautal sind die Feldwege der Luftbilder als helle Linien zu sehen; die Baumliste ist bitgleich.
- Stufe 2: Aus 150 m Höhe hat die Straße scharfe Ränder und liegt ohne Flimmern auf dem Gelände, auch an Felswänden, Böschungen und beim Wechsel auf das grobe Netz. Kein Band schwebt oder versinkt um mehr als 20 cm (an 200 Zufallspunkten je Karte gegen `S3.groundH` prüfen).
- Dreiecke je Karte für alle Bänder höchstens 150 000, sichtbar höchstens 40 000.

---

## 8. Prüfansichten und Werkzeuge

- Die Ansichten stehen jetzt in `REAL` von `tools/shots.js`: `echt-wald-nah`, `echt-wald-mittel`, `echt-fels`, `echt-fels-oben`, `echt-flur`, `echt-weg` (`--map donautal`). Die Orte sucht das Werkzeug selbst (dichtester Wald, längste Felswand, meiste Wiesenschläge, nächster Feldweg) und wartet, bis Füllbäume und Straßenband stehen.
- In Software-Grafik dauert ein Lauf über zehn Minuten; mit `--gpu` (sichtbares Chromium, `GALLIUM_DRIVER=d3d12`) wenige Minuten.
- Vorher-/Nachher-Bilder 3.3.0 gegen 3.4.0 liegen in `bilder/`, die Kalkfelsen (3.4.0 gegen 3.5.0) als `bilder/kalk-*.jpg`.

## 9. Ergänzungen für CLAUDE.md

Nach der Umsetzung in die Tabelle „Change X → also change Y“:

- Wer etwas ändert, das die Baumliste liest (`Maps.onRoad`, Masken): Baumliste vorher/nachher vergleichen.
- Wer Bäume fällt oder Sperren für Begleitbäume ändert: Füll-Regionen verwerfen.
- Wer die Winter-Grundfarbe ändert: Schwellen von `sIs` im Schnee-Shader beachten.
- Wer neue Kartendaten holt: eigener Teilabruf, eigenes Feld, Dateigröße prüfen.

## 10. Offene Punkte

- Die Bildzeit des Versuchs streut auf diesem PC stark; die Grenzen aus Regel 7 müssen mit `bench-run` bestätigt werden.
- Die Ladezeit durch Füllbäume ist nicht gemessen.
- Auf einem echten Handy ist nichts davon gemessen.
- Die hellen Kalkfelsen der Luftbilder (Farbe, Streifen, Bewuchs) sind ein eigenes Paket nach A (umgesetzt in 3.5.0, siehe 12).

## 11. Umsetzung (3.4.0)

Alle vier Pakete sind in einer Version (3.4.0) umgesetzt statt je Paket eine Version. Abweichungen vom Konzept:

- **Füllbäume:** Mittel 2, Hoch 6, Ultra 6 je Baum (Handy: Hoch 2, Ultra 3), Größe 0,8–1,35 der Mutter. Fernbilder nur bis `QUAL.fillFar` (Mittel 1000 m, Hoch 1500 m, Ultra 1800 m), ab 55 % davon nur jeder zweite; weiter draußen zeigt der Waldteppich den Wald. Mit der Reichweite `lod` × 1,2 aus dem Konzept kostete „Hoch“ rund 20 % mehr GPU-Zeit.
- **Nahstufe:** Begleit- und Füllbäume auf „Hoch“/„Ultra“ ab dem 2,6-Fachen der 3D-Grenze (Konzept 2,1), auf „Mittel“ wie bisher ab dem 3,2-Fachen.
- **Schnee:** Faktoren milder als im Konzept (Schneefang `mix(0,65; 1,4)`, im Mittel über die Karte auf 0,5 gesetzt, Luv −0,12, Steilflanke −0,2, unter Nadelbäumen −20 %), sonst aperte das Donautal großflächig aus. Die fleckige Randzone kommt aus der Rauschtextur statt aus Werterauschen je Bildpunkt (billiger, keine Rasterkanten). Windgangeln nur auf „Hoch“/„Ultra“.
- **Wiesen:** Schläge auf einem verschobenen 140-m-Raster (je Zelle zwei Streifen) statt Voronoi-Zellen: gerade Kanten wie echte Flurstücke, einfacher zu malen.
- **Straßenband:** Reichweite höchstens 1200 m (Mittel 1000 m) statt 1500 m; weiter draußen flimmerte das flache Band mit dem Gelände. Feldwege im Winter bläulich weiß in der Textur, damit sie mit dem Schnee ausapern.
- **Kartendaten:** `M.tracks` flach als `[Güte, x, z, …]`; je Karte höchstens +25 % Dateigröße (kürzeste Wege und kleinste Flurstücke fallen zuerst weg). Donautal +24 %, Sellaronda +25 %, sonst 8–18 %.

Gemessen (AMD Radeon 740M, `bench-run --gpu`, 3.3.0 viermal, 3.4.0 zweimal, Mittel der Ansichten): Niedrig +7 %, Mittel −6 %, Hoch −6 %, Ultra −7 %; zwei Läufe desselben Stands streuen auf diesem PC um bis zu ±19 %, ein Unterschied unter rund 10 % ist also nicht messbar. Baumliste mit gleichem Startwert bitgleich (Donautal, Montafon, Sellaronda).

## 12. Kalkfelsen (3.5.0)

Ziel nach den Luftbildern (Stiegelesfels, Schloss Bronnen): helle, warmgraue Felstürme ragen aus dem geschlossenen Wald, mit dunklen Streifen in Falllinie und Bewuchs in Rinnen, auf Absätzen und an der Oberkante.

- **Eigenes Wandmaterial `S3.cliffMat`:** derselbe Gelände-Shader mit `cliff: true` (`tWall`). Die ganze Wand ist Fels; vorher bekamen gerundete Oberkanten und Absätze Wiesenfarbe, Waldteppich und dunklen Waldboden, und die Wände gingen aus der Ferne im Wald unter. Wasser gibt es auf Wänden nicht mehr (am Fluss lag die Wassermaske auch auf der Wand).
- **Kalk im Shader (`kalkRock`):** `uKalk` = (rockTint − 1,2) / 0,8 (Donautal, Fridingen ganz; Sellaronda gut die Hälfte; Alpen 0). Warmes Hellgrau, dunkle Regen- und Algenstreifen (Rauschen quer zur Wand rund 3,5 m, in der Höhe rund 45 m, je Wandrichtung eine Probe), helle frische Abbrüche, gelbliche Flecken, Bänke nur stellenweise, Moos und Gras auf weniger steilen Stellen (Winter braun). Streifen nur bis rund 1,5 km, feine Oktave bis 500 m.
- **Streulicht (`uBounce`):** Fels im Schatten bekommt Licht vom besonnten Gelände ringsum (Sonnenfarbe × Stärke × 0,12, im Winter 0,2 vom Schnee). Vorher waren Wände im Schatten fast schwarzblau; gilt auf allen Karten.
- **Form:** Pfeiler von 20–40 m Breite mit schmalen Rinnen, oben gerundet; die waagrechten Absätze sind schwächer (sie wirkten wie ein Steinbruch).
- **Bewuchs:** `buildCliffs` sammelt Stellen (Absätze, Rinnen, knapp hinter der Oberkante, Fuß) je Baum-Chunk in `S3.cliffSpots`; `smallAt` setzt dort kleine, leicht schiefe Fichten und Laubbäume (Füllmodelle) und Gebüschgruppen, nur aus der Nähe und nicht auf „Niedrig“. Im Winter nur die Bäume. Das Zirbenmodell wirkte an der Wand wie dunkle Kugeln.

Nicht umgesetzt: einzelne Felsköpfe, die im Wald aus dem Kronendach ragen (im Luftbild zahlreich, in den OSM-Daten nur zum Teil als Felslinie).


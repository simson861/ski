<?php
// Spielauswertung („Was machen die Spieler wirklich?“): Das Spiel meldet kleine, pseudonyme Ereignisse (Bauaktionen,
// Ablehnungen, Tages- und Saisonwerte, genutzte Funktionen). Sie landen als Zeilen in Monatsdateien unter
// APP_DATA_DIR/track/JJJJ-MM.jsonl – bewusst nicht in der Datenbank: Protokoll-Schreiber sollen nie mit der
// Schreibsperre der Spielstände konkurrieren, Aufbewahrung ist „alte Datei löschen“, der Download „Dateien einpacken“.
//
// Dateien im Ordner track/:
//   an        vorhanden = Auswertung eingeschaltet (nach der Installation aus, ein Admin schaltet sie ein)
//   salz      32 Zufallsbytes für das Pseudonym (Rechte 0600) – kommt nie in den Download
//   ohne      Pseudonyme von Spielern, die widersprochen haben (eine je Zeile, php bin/console track:forget)
//   JJJJ-MM.jsonl  eine Zeile je Paket, angehängt mit LOCK_EX
//
// Keine Namen, E-Mail-Adressen, IP-Adressen, Browserkennungen oder Freitexte: Der Server nimmt nur Ereignistypen aus
// TYPES an, und Daten nur als Zahlen, Wahrheitswerte und kurze Kennungen aus [a-z0-9_-]. Alles andere wird verworfen.
declare(strict_types=1);

namespace App;

final class Track
{
    public const MAX_MONTH = 50 * 1024 * 1024;  // danach nimmt der Server in diesem Monat nichts mehr an
    public const KEEP_MONTHS = 6;               // ältere Monatsdateien werden gelöscht
    public const MAX_BODY = 16384;              // Bytes je Paket
    public const MAX_EVENTS = 100;              // Ereignisse je Paket
    private const MAX_KEYS = 40;                // Felder je Ereignis (und je Unterobjekt)
    private const ID = '/^[a-z0-9_-]{1,24}$/';  // Zeichenketten in den Daten
    private const KEY = '/^[a-z0-9_]{1,24}$/';  // Feldnamen

    /**
     * Positivliste der Ereignistypen mit Beschreibung. Aus derselben Konstante entsteht LIESMICH.md im Download,
     * damit die Beschreibung nie veraltet. Neues Ereignis oder neues Feld im Spiel (public/js/track.js, TRACK_TYPES)
     * → hier eintragen.
     */
    public const TYPES = [
        'start' => ['Sitzung beginnt (einmal je Seitenaufruf; verschickt erst, wenn ein Spiel geöffnet wurde)', [
            'geraet' => 'handy | tablet | rechner',
            'os' => 'Betriebssystem grob: ios | android | windows | mac | linux | chromeos | sonst',
            'ram' => 'Arbeitsspeicher in GB, stark gerundet (nur Chrome und Verwandte, iOS nie)',
            'sparen' => '„Akku sparen“ eingeschaltet (true/false)',
            'grafik' => 'Grafikstufe beim Start: minimal (ab 3.11.0) | niedrig | mittel | hoch | ultra',
            'auto' => 'Grafikstufe automatisch (true/false)',
            'app' => 'als App installiert, also ohne Browserleiste (true/false)',
            'lowmem' => 'startet sparsam nach Absturz oder Grafikverlust (true/false)',
            'bild' => 'Fensterbreite grob: s (unter 600 px) | m (unter 1200 px) | l',
        ]],
        'spiel' => ['neues Spiel begonnen oder Spielstand geladen', [
            'art' => 'neu | geladen',
            'jahr' => 'Spieljahr', 'saison' => 'winter | summer', 'tag' => 'Tag der Saison (ab 1)',
            'lifte' => 'Anzahl eigener Lifte', 'wege' => 'Anzahl Pisten und Wege', 'gebaeude' => 'Anzahl Gebäude',
            'tutorial' => 'Tutorial-Schritt (-1 = aus oder fertig)',
        ]],
        'tut' => ['Tutorial-Schritt erreicht, übersprungen oder beendet', [
            'schritt' => 'Schritt (ab 1, wie im Spiel angezeigt)', 'von' => 'Anzahl Schritte',
            'aktion' => 'erreicht | abbruch (Überspringen) | fertig',
        ]],
        'bau' => ['etwas gebaut, umgebaut, ausgebaut, abgerissen, Land gekauft, Dorfprojekt; auch wenn eine Baustelle fertig wird', [
            'aktion' => 'neu | umbau | versetzt | ausbau | modernisierung | revision | abriss | land | dorf | fertig',
            'art' => 'lift | weg | gebaeude | land | dorf',
            'typ' => 'Typ (Lift-, Weg- oder Gebäudetyp aus data.js, Dorfprojekt)',
            'stufe' => 'Ausbaustufe danach (Gebäude, Dorf)', 'kosten' => 'Kosten in € (Abriss: negative Erstattung)',
            'geld' => 'Kontostand danach (fehlt im freien Bauen)', 'tage' => 'Bauzeit in Tagen (0 = sofort)',
            'anzahl' => 'auf einmal gebaut (ganze Piste beschneit oder beleuchtet, sonst fehlt es)',
            'abschnitte' => 'Lift mit Mittelstationen: Anzahl Abschnitte', 'laenge' => 'Länge in m (Lift, Weg)',
        ]],
        'nein' => ['Aktion abgelehnt (gleiche Ablehnung innerhalb von 10 s zusammengefasst). Beim Planen zählt ab 3.11.0 nur ein Fehler, der mindestens eine Sekunde steht; bis 3.10.0 zählte n jede Auffrischung der Hinweisleiste und war viel zu hoch', [
            'was' => 'lift | weg | gebaeude | land | dorf | event | ausbau | modernisierung | revision | baeume',
            'typ' => 'Typ, falls bekannt',
            'grund' => 'geld | platz | wasser | steil | land (Gelände gehört einem nicht) | gesperrt (erst ab Stufe/Sternen) | gefaelle | laenge | tal | belegt | grenze (nur Flächen neben dem eigenen Gelände) | zeit (nur zu bestimmter Zeit) | sonst',
            'n' => 'wie oft hintereinander',
        ]],
        'werkzeug' => ['Bauversuch: vom Auswählen des Werkzeugs bis zum Bauen, Abbrechen oder Wechseln (ab 3.11.0)', [
            'was' => 'lift | weg | gebaeude', 'typ' => 'Typ, zuletzt gewählt', 'aktion' => 'neu | umbau | versetzt',
            'ende' => 'gebaut | abbruch | gewechselt (anderes Werkzeug) | verlassen (Seite geschlossen)',
            'gebaut' => 'wie oft gebaut (Schneekanonen und Ähnliches bleiben ausgewählt)', 'sek' => 'Echtsekunden, ohne Hintergrund und Dialoge',
            'punkte' => 'gesetzte Punkte (Weg, Lift)', 'fehler' => 'Sekunden, die ein Fehler zu sehen war, je Grund wie bei nein: {gefaelle: 12, geld: 3}',
            'zuletzt' => 'Fehler, der beim Aufgeben noch stand',
        ]],
        'geld' => ['Kredit aufgenommen oder getilgt, Ticketpreis geändert (Endwert nach 5 s Ruhe)', [
            'art' => 'kredit | tilgung | preis', 'betrag' => 'Betrag in €', 'kredit' => 'offener Kredit danach',
            'preis' => 'Ticketpreis in €', 'vorher' => 'Ticketpreis vorher', 'geld' => 'Kontostand danach',
        ]],
        'ziel' => ['Ziel, Gütesiegel oder Gästewunsch erreicht, Saisonaufgabe abgerechnet, Prämie abgeholt', [
            'art' => 'ziel (erreicht) | siegel | ab 3.11.0: praemie (Ziel abgeholt) | kapitel (abgeholt) | medaille (abgeholt) | wunsch (Gästewunsch) | aufgabe (Saisonaufgabe am Saisonende)',
            'id' => 'Kennung aus data.js (GOALS, SEALS, MEDALS, TASKS; wunsch: COMPLAINTS; Kapitel: k1 bis k7)',
            'stufe' => 'Medaille: 1 Bronze, 2 Silber, 3 Gold', 'geld' => 'abgeholte Prämie €',
            'stand' => 'wunsch: neu | erfuellt | verpasst | abgeholt', 'ok' => 'aufgabe: erfüllt (true/false)',
        ]],
        'event' => ['Event gebucht; Zuschauen angenommen oder abgelehnt', [
            'id' => 'Kennung aus EVENTS', 'aktion' => 'gebucht | zusehen | spaeter',
        ]],
        'funktion' => ['Sonderfunktion genutzt', [
            'name' => 'foto | foto_bild (Bild gespeichert) | fahren | fahren_ziel | fahren_ende | laufen (vom Fahrzeug abgestiegen) | bestenliste | gaestebuch | gastrokarte (Gastro-Ansicht geöffnet) | export | import',
            'typ' => 'Weg- oder Pistentyp beim Selbstfahren, skidoo | quad | raupe | kompakt | kombi | suv | van beim Fahren mit dem Fahrzeug', 'sek' => 'Dauer in Echtsekunden (Selbstfahren)',
        ]],
        'ui' => ['Zähler seit dem letzten Paket (höchstens eines je Minute)', [
            'reiter_<id>' => 'Menü-Reiter geöffnet (overview, finance, pisten, …)',
            'kat_<id>' => 'Baukategorie geöffnet (lift, path, build, natur, view, abriss, land)',
            'blatt_<art>' => 'Infoblatt geöffnet (lift, path, building, guest, parcel)',
        ]],
        'tag' => ['Tagesende', [
            'gaeste' => 'Gäste', 'ein' => 'Einnahmen €', 'aus' => 'Kosten €', 'bau' => 'Bau und Land €',
            'zufr' => 'Zufriedenheit % (fehlt ohne Gäste)', 'geld' => 'Kontostand', 'ruf' => 'Bewertung 0–1',
            'wetter' => 'Wetter des Tages', 'besch' => 'bis zu zwei stärkste Beschwerden (COMPLAINTS, nach Gewicht)',
            'klagen' => 'Anteil der Gäste in %, die etwas mindestens einmal gestört hat: {queue: 23, hunger: 8} (ab 3.11.0)',
            'quellen' => 'Einnahmen € nach Quelle: {tickets, night, gastro, hotel, service, parking, rodel, tour, loipe, schlitten, spa, zip} (ab 3.11.0, ohne Nullen)',
            'kosten' => 'Kosten € nach Art: {lift, staff, maint, snow, groom, interest, light, events, village, goods} (ab 3.11.0, ohne Nullen)',
            'praemien' => 'an diesem Tag abgeholte Prämien € (nicht in ein enthalten)',
            'preis' => 'Ticketpreis € am Tagesende (geändert ohne geld-Ereignis: automatisch angepasst, siehe 3.9.0)',
            'echt' => 'Echtsekunden, die der Tag gedauert hat (sichtbar gespielt)',
            'tempo' => 'Echtsekunden je Spieltempo: [Pause, 1×, 2×, 4×, 8×, Vorspulen]',
            'event' => 'Event des Tages', 'unfaelle' => 'Unfälle',
        ]],
        'saison' => ['Saisonende', [
            'ein' => 'Einnahmen €', 'aus' => 'Kosten €', 'steuer' => 'Gewinnsteuer €', 'bau' => 'Investitionen €',
            'gaeste' => 'Gäste der Saison', 'ruf' => 'Bewertung 0–1', 'aufgaben' => 'erfüllte Saisonaufgaben',
            'von' => 'Anzahl Saisonaufgaben', 'siegel' => 'neue Gütesiegel',
        ]],
        'technik' => ['Technische Auffälligkeit', [
            'art' => 'kontext (WebGL-Grafik verloren) | neuladen (danach neu geladen, weil es mehrmals kurz hintereinander geschah) | absturz (Start nach unerwartetem Ende) | konflikt (Spielstand auf zwei Geräten; bis 3.10.0 auch nach einer verlorenen Antwort des Servers) | bildzeit | grafik (automatisch umgestellt; bis 3.10.0 auch von Hand) | wahl (Grafikstufe von Hand gewählt) | sparen („Akku sparen“ umgeschaltet) | film (ab 3.12.0: „Filmeffekte“ umgeschaltet)',
            'ms' => 'mittlere Bildzeit in ms (bildzeit)', 'n' => 'Anzahl gemessener Bilder', 'grafik' => 'Grafikstufe (wahl: auch auto)', 'auto' => 'Grafikstufe automatisch (true/false)',
            'an' => 'sparen und film: eingeschaltet (true/false)', 'sichtbar' => 'kontext: Spiel war zu sehen (true/false)', 'nr' => 'kontext: wievielter Verlust in dieser Sitzung',
            'dpr' => 'kontext: Pixel je Bildpunkt', 'tex' => 'kontext: Anzahl Texturen', 'splat' => 'kontext: Kantenlänge der Geländetextur', 'geo' => 'kontext: Anzahl Geometrien',
            'geomb' => 'kontext: Geometrie auf der Grafikkarte in MB', 'heap' => 'kontext: JavaScript-Speicher in MB (nur Chrome)', 'ram' => 'kontext: Arbeitsspeicher in GB, stark gerundet (nur Chrome)',
        ]],
        'ende' => ['Seite geschlossen oder in den Hintergrund gelegt (ab 3.11.0). Kommt je Sitzung oft mehrmals, das letzte zählt', [
            'art' => 'zu | hintergrund (auf dem Handy kommt beim Schließen oft nur das)', 'sek' => 'Sekunden, die das Spiel in dieser Sitzung bisher zu sehen war',
            'offen' => 'karte | werkzeug | blatt (Infoblatt oder Menü) | leiste (Bauleiste) | dialog | fahren | foto | start (Startbildschirm)', 'typ' => 'Typ des Werkzeugs, Menü-Reiter oder Art des Infoblatts',
            'fehler' => 'Fehler, der beim Bauen gerade zu sehen war (wie bei nein)', 'tut' => 'Tutorial-Schritt (-1 = aus oder fertig)',
        ]],
    ];

    /** Beschreibung der Felder in spielstaende.jsonl (Quelle A, für LIESMICH.md) */
    private const SAVE_FIELDS = [
        'p' => 'Pseudonym des Kontos (dasselbe wie in den Ereignissen)', 'platz' => 'Spielstand-Platz 1–5',
        'v' => 'Spielversion beim Speichern', 'geaendert' => 'zuletzt gespeichert (Datum)',
        'modus' => 'karriere | sandbox (freies Bauen)', 'karte' => 'Gebiet (fantasie = erfundener Berg)',
        'jahr' => 'Spieljahr', 'saison' => 'winter | summer', 'tag' => 'Tag der Saison (ab 1)',
        'geld' => 'Kontostand €', 'kredit' => 'offener Kredit €', 'ruf' => 'Bewertung 0–1', 'rekord' => 'Gäste-Tagesrekord',
        'preis' => 'Ticketpreis €', 'tutorial' => 'Tutorial-Schritt (-1 = aus oder fertig)',
        'lifte' => 'eigene Lifte je Typ', 'zubringer' => 'vorhandene Talbahnen der echten Karte',
        'wege' => 'Pisten und Wege je Typ', 'gebaeude' => 'Gebäude je Typ und Ausbaustufe', 'baustellen' => 'Bauten noch im Bau',
        'dorf' => 'fertige Dorfprojekte', 'ziele' => 'erreichte Ziele', 'siegel' => 'Gütesiegel', 'prestige' => 'Prestige',
        'tage' => 'gespeicherte abgeschlossene Tage (höchstens 40)',
        'saisons' => 'Saisonabschlüsse: j = Jahr, s = Saison, ein/aus/steuer/bau in €, gaeste',
    ];

    // ---------- Schalter, Pseudonym, Widerspruch ----------

    public static function dir(): string
    {
        return Paths::data() . '/track';
    }

    private static function ensureDir(): void
    {
        $d = self::dir();
        if (!is_dir($d) && !@mkdir($d, 0770, true) && !is_dir($d)) {
            throw new \RuntimeException('Ordner für die Spielauswertung nicht beschreibbar: ' . $d);
        }
    }

    public static function enabled(): bool
    {
        return is_file(self::dir() . '/an');
    }

    /** Ein- oder ausschalten. Ausschalten löscht nichts: gesammelte Dateien bleiben bis zum Ablauf der Aufbewahrung. */
    public static function enable(bool $on): void
    {
        if ($on) {
            self::ensureDir();
            file_put_contents(self::dir() . '/an', gmdate('Y-m-d H:i') . "\n");
        } elseif (is_file(self::dir() . '/an')) {
            unlink(self::dir() . '/an');
        }
    }

    private static function salt(): string
    {
        $f = self::dir() . '/salz';
        if (!is_file($f)) {
            self::ensureDir();
            // „x“: anlegen nur, wenn es die Datei noch nicht gibt – zwei gleichzeitige Anfragen erzeugen kein zweites Salz
            $h = @fopen($f, 'x');
            if ($h !== false) {
                fwrite($h, random_bytes(32));
                fclose($h);
                @chmod($f, 0600);
            }
        }
        $s = (string) file_get_contents($f);
        if (strlen($s) < 32) {
            throw new \RuntimeException('Salz der Spielauswertung unbrauchbar: ' . $f);
        }
        return $s;
    }

    /** Pseudonym eines Kontos: ohne das Salz (nie im Download) lässt sich nicht auf das Konto schließen */
    public static function pseudonym(int $uid): string
    {
        return substr(hash_hmac('sha256', (string) $uid, self::salt()), 0, 12);
    }

    /** Spieler hat widersprochen (steht in track/ohne) */
    public static function excluded(string $p): bool
    {
        $f = self::dir() . '/ohne';
        return is_file($f) && in_array($p, array_map('trim', file($f) ?: []), true);
    }

    /** Konto auf die Widerspruchsliste setzen: von diesem Konto wird nichts mehr gesammelt */
    public static function exclude(int $uid): string
    {
        $p = self::pseudonym($uid);
        if (!self::excluded($p)) {
            file_put_contents(self::dir() . '/ohne', $p . "\n", FILE_APPEND | LOCK_EX);
        }
        return $p;
    }

    // ---------- Pakete annehmen ----------

    /**
     * Paket prüfen und anhängen: Pseudonym und Serverzeit (UTC, auf die Minute) kommen dazu, keine IP, kein User-Agent.
     * Ob die Auswertung an ist und der Spieler nicht widersprochen hat, prüft die API vorher (Antwort 410).
     * Gibt zurück, ob eine Zeile geschrieben wurde (ungültig, leer oder Monatsgrenze erreicht: nein).
     */
    public static function store(int $uid, string $body, ?int $now = null): bool
    {
        if (strlen($body) > self::MAX_BODY) {
            return false;
        }
        $pkt = self::clean(json_decode($body, true, 8));
        if ($pkt === null) {
            return false;
        }
        $now ??= time();
        self::ensureDir();
        $file = self::dir() . '/' . gmdate('Y-m', $now) . '.jsonl';
        clearstatcache(true, $file);
        $new = !is_file($file);
        if (!$new && filesize($file) >= self::MAX_MONTH) {
            return false;
        }
        $line = json_encode(['p' => self::pseudonym($uid), 'ts' => gmdate('Y-m-d\TH:i\Z', $now)] + $pkt, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
        if ($line === false) {
            return false;
        }
        file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX);
        if ($new) {
            @chmod($file, 0660);
            self::prune($now);
        }
        return true;
    }

    /** Paket bereinigen: nur bekannte Felder, ungültige Ereignisse fallen weg. null = Paket unbrauchbar. */
    public static function clean(mixed $in): ?array
    {
        if (!is_array($in) || !is_array($in['ev'] ?? null) || !array_is_list($in['ev'])) {
            return null;
        }
        $se = $in['se'] ?? null;
        $g = $in['g'] ?? null;
        $platz = $in['platz'] ?? null;
        $modus = $in['modus'] ?? null;
        $karte = $in['karte'] ?? null;
        $v = $in['v'] ?? null;
        if (!is_string($se) || !preg_match('/^[a-z0-9]{4,16}$/', $se)
            || !is_int($g) || !is_int($platz) || $platz < 0 || $platz > Saves::SLOTS
            || !in_array($modus, ['karriere', 'sandbox'], true)
            || !is_string($karte) || !preg_match(self::ID, $karte)
            || !is_string($v) || !preg_match('/^\d{1,3}\.\d{1,3}\.\d{1,3}$/', $v)
            || count($in['ev']) > self::MAX_EVENTS) {
            return null;
        }
        $ev = [];
        foreach ($in['ev'] as $e) {
            if (!is_array($e) || !array_is_list($e) || count($e) !== 4) {
                continue;
            }
            [$sec, $type, $zeit, $data] = $e;
            if (!is_int($sec) || $sec < 0 || $sec > 10_000_000 || !is_string($type) || !isset(self::TYPES[$type])
                || !is_string($zeit) || !preg_match('/^(\d{1,4}[ws]\d{1,3})?$/', $zeit)) {
                continue;
            }
            $d = self::cleanData($data, 1);
            if ($d === null) {
                continue;
            }
            $ev[] = [$sec, $type, $zeit, $d === [] ? new \stdClass() : $d];
        }
        if (!$ev) {
            return null;
        }
        return ['se' => $se, 'g' => $g, 'platz' => $platz, 'modus' => $modus, 'karte' => $karte, 'v' => $v, 'ev' => $ev];
    }

    /** Daten eines Ereignisses: Objekt (Ebene 1) mit Zahlen, Wahrheitswerten, Kennungen und einfachen Listen/Objekten (Ebene 2) */
    private static function cleanData(mixed $d, int $level): ?array
    {
        if (!is_array($d) || count($d) > self::MAX_KEYS) {
            return null;
        }
        $list = array_is_list($d);
        if ($level === 1 && $list && $d !== []) {
            return null; // Ebene 1 muss ein Objekt sein
        }
        foreach ($d as $k => $v) {
            if (!$list && !preg_match(self::KEY, (string) $k)) {
                return null;
            }
            if (is_array($v)) {
                if ($level >= 2 || self::cleanData($v, 2) === null) {
                    return null;
                }
            } elseif (!(is_int($v) || is_bool($v) || $v === null || (is_float($v) && is_finite($v)) || (is_string($v) && preg_match(self::ID, $v)))) {
                return null;
            }
        }
        return $d;
    }

    // ---------- Aufbewahrung, Größe, Löschen ----------

    /** Monatsdateien JJJJ-MM => Pfad, älteste zuerst */
    private static function months(): array
    {
        $out = [];
        foreach (glob(self::dir() . '/[0-9][0-9][0-9][0-9]-[0-9][0-9].jsonl') ?: [] as $f) {
            $out[basename($f, '.jsonl')] = $f;
        }
        ksort($out);
        return $out;
    }

    /** erster Monat (JJJJ-MM), der bei $n Monaten einschließlich des laufenden noch dazugehört */
    private static function firstMonth(int $n, int $now): string
    {
        return gmdate('Y-m', gmmktime(0, 0, 0, (int) gmdate('n', $now) - ($n - 1), 1, (int) gmdate('Y', $now)));
    }

    /** Monatsdateien löschen, die älter als KEEP_MONTHS sind (läuft, wenn eine neue Monatsdatei angelegt wird) */
    public static function prune(?int $now = null): void
    {
        $cut = self::firstMonth(self::KEEP_MONTHS, $now ?? time());
        foreach (self::months() as $m => $f) {
            if ($m < $cut) {
                @unlink($f);
            }
        }
    }

    /** Größe je Monatsdatei (neueste zuerst), Summe, ältester Monat und die Grenzen – für den Admin-Bereich */
    public static function usage(): array
    {
        $monate = [];
        $sum = 0;
        foreach (array_reverse(self::months(), true) as $m => $f) {
            clearstatcache(true, $f);
            $b = (int) filesize($f);
            $sum += $b;
            $monate[] = ['monat' => (string) $m, 'bytes' => $b];
        }
        return ['an' => self::enabled(), 'bytes' => $sum, 'monate' => $monate, 'aeltester' => $monate ? end($monate)['monat'] : null,
            'grenzeMonat' => self::MAX_MONTH, 'aufbewahrung' => self::KEEP_MONTHS];
    }

    /** alle Zeilen eines Kontos aus allen Monatsdateien entfernen (Löschwunsch, Art. 17 DSGVO). Gibt die Anzahl zurück. */
    public static function forget(int $uid): int
    {
        $p = self::pseudonym($uid);
        $removed = 0;
        foreach (self::months() as $f) {
            // an Ort und Stelle umschreiben, unter derselben Sperre wie das Anhängen (FILE_APPEND | LOCK_EX):
            // so geht keine Zeile verloren, die gerade jemand anhängen will
            $h = fopen($f, 'c+');
            if ($h === false) {
                continue;
            }
            flock($h, LOCK_EX);
            $keep = '';
            $n = 0;
            while (($line = fgets($h)) !== false) {
                $d = json_decode($line, true);
                if (is_array($d) && ($d['p'] ?? null) === $p) {
                    $n++;
                    continue;
                }
                $keep .= $line;
            }
            if ($n > 0) {
                ftruncate($h, 0);
                rewind($h);
                fwrite($h, $keep);
                fflush($h);
                $removed += $n;
            }
            flock($h, LOCK_UN);
            fclose($h);
        }
        return $removed;
    }

    // ---------- Download ----------

    /**
     * ZIP für die Auswertung in eine temporäre Datei bauen und den Pfad zurückgeben (Aufrufer löscht sie).
     * $months: so viele Monate einschließlich des laufenden, 0 = alles. Enthält nie das Salz und keine Kontodaten.
     */
    public static function export(int $months, ?int $now = null): string
    {
        $now ??= time();
        $files = self::months();
        if ($months > 0) {
            $cut = self::firstMonth($months, $now);
            $files = array_filter($files, static fn ($m) => $m >= $cut, ARRAY_FILTER_USE_KEY);
        }
        $saves = self::saveLines();
        $guest = self::guestbookLines();
        $entries = ['LIESMICH.md' => ['data' => self::readme($files, $months, $saves[1], $guest[1], $now)]];
        foreach ($files as $m => $f) {
            $entries['ereignisse-' . $m . '.jsonl'] = ['path' => $f];
        }
        $entries['spielstaende.jsonl'] = ['data' => $saves[0]];
        $entries['gaestebuch.jsonl'] = ['data' => $guest[0]];
        $tmp = tempnam(sys_get_temp_dir(), 'pg-auswertung-');
        if ($tmp === false) {
            throw new \RuntimeException('Keine temporäre Datei für die Auswertung');
        }
        self::zip($tmp, $entries, $now);
        return $tmp;
    }

    /** Quelle A: eine Zeile je Spielstand (nur aktuelle Plätze, ohne gesperrte Konten und ohne Widerspruch) */
    private static function saveLines(): array
    {
        $st = Db::pdo()->query('SELECT user_id, slot, data, game_version, updated_at FROM save_slots
            WHERE user_id NOT IN (SELECT user_id FROM user_blocks) ORDER BY user_id, slot');
        $out = '';
        $n = 0;
        while ($r = $st->fetch()) {
            $p = self::pseudonym((int) $r['user_id']);
            if (self::excluded($p)) {
                continue;
            }
            $json = @gzdecode((string) $r['data']);
            $save = is_string($json) ? json_decode($json, true, 64) : null;
            if (!is_array($save)) {
                continue;
            }
            $row = ['p' => $p, 'platz' => (int) $r['slot'], 'v' => preg_match('/^\d{1,3}\.\d{1,3}\.\d{1,3}$/', (string) $r['game_version']) ? (string) $r['game_version'] : null,
                'geaendert' => substr((string) $r['updated_at'], 0, 10)] + self::snapshot($save);
            $out .= json_encode(array_filter($row, static fn ($v) => $v !== null), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
            $n++;
        }
        return [$out, $n];
    }

    /** Kennzahlen eines Spielstands: nur Zahlen und Typnamen, keine frei vergebenen Namen. Fehlende Felder bleiben weg. */
    public static function snapshot(array $s): array
    {
        $num = static fn ($v) => is_int($v) || (is_float($v) && is_finite($v)) ? $v : null;
        $count = static function ($list, ?callable $filter = null): ?array {
            if (!is_array($list)) {
                return null;
            }
            $c = [];
            foreach ($list as $o) {
                if (is_array($o) && ($filter === null || $filter($o)) && ($t = self::id($o['type'] ?? null)) !== null) {
                    $c[$t] = ($c[$t] ?? 0) + 1;
                }
            }
            ksort($c);
            return $c;
        };
        $lifts = is_array($s['lifts'] ?? null) ? $s['lifts'] : null;
        $geb = null;
        $bau = 0;
        if (is_array($s['buildings'] ?? null)) {
            $geb = [];
            foreach ($s['buildings'] as $b) {
                if (!is_array($b) || ($t = self::id($b['type'] ?? null)) === null) {
                    continue;
                }
                $lv = (string) (is_int($b['level'] ?? null) ? $b['level'] : 1);
                $geb[$t][$lv] = ($geb[$t][$lv] ?? 0) + 1;
                $bau += empty($b['build']) ? 0 : 1;
            }
            ksort($geb);
            foreach ($geb as &$lvs) {
                ksort($lvs);
            }
            unset($lvs);
        }
        foreach ($lifts ?? [] as $l) {
            $bau += is_array($l) && !empty($l['build']) ? 1 : 0;
        }
        $saisons = null;
        if (is_array($s['seasonLog'] ?? null)) {
            $saisons = [];
            foreach ($s['seasonLog'] as $e) {
                if (is_array($e)) {
                    $saisons[] = array_filter(['j' => $num($e['year'] ?? null), 's' => self::id($e['season'] ?? null), 'ein' => self::round($e['income'] ?? null),
                        'aus' => self::round(is_numeric($e['costs'] ?? null) ? $e['costs'] + (is_numeric($e['pause'] ?? null) ? $e['pause'] : 0) : null),
                        'steuer' => self::round($e['tax'] ?? null), 'bau' => self::round($e['build'] ?? null), 'gaeste' => $num($e['guests'] ?? null)], static fn ($v) => $v !== null);
                }
            }
        }
        $row = [
            'modus' => self::id($s['mode'] ?? null), 'karte' => self::id($s['map'] ?? null) ?? 'fantasie',
            'jahr' => $num($s['year'] ?? null), 'saison' => self::id($s['season'] ?? null),
            'tag' => is_int($s['day'] ?? null) ? $s['day'] + 1 : null,
            'geld' => self::round($s['money'] ?? null), 'kredit' => self::round($s['loan'] ?? null),
            'ruf' => is_numeric($s['reputation'] ?? null) ? round((float) $s['reputation'], 2) : null,
            'rekord' => $num($s['record'] ?? null), 'preis' => $num($s['price'] ?? null), 'tutorial' => $num($s['tutorial'] ?? null),
            'lifte' => $count($lifts, static fn ($l) => empty($l['feeder'])),
            'zubringer' => $lifts === null ? null : count(array_filter($lifts, static fn ($l) => is_array($l) && !empty($l['feeder']))),
            'wege' => $count($s['paths'] ?? null), 'gebaeude' => $geb, 'baustellen' => $bau,
            'dorf' => is_array($s['village']['done'] ?? null) ? array_values(array_filter(array_map([self::class, 'id'], $s['village']['done']))) : null,
            'ziele' => is_array($s['goalsDone'] ?? null) ? count($s['goalsDone']) : null,
            'siegel' => is_array($s['seals'] ?? null) ? count($s['seals']) : null,
            'prestige' => $num($s['prestige'] ?? null),
            'tage' => is_array($s['history'] ?? null) ? count($s['history']) : null,
            'saisons' => $saisons,
        ];
        return array_filter($row, static fn ($v) => $v !== null);
    }

    /** Gästebuch mit Pseudonym statt Namen (ohne gesperrte Konten und ohne Widerspruch) */
    private static function guestbookLines(): array
    {
        $st = Db::pdo()->query('SELECT user_id, text, created_at FROM guestbook WHERE user_id NOT IN (SELECT user_id FROM user_blocks) ORDER BY id');
        $out = '';
        $n = 0;
        while ($r = $st->fetch()) {
            $p = self::pseudonym((int) $r['user_id']);
            if (self::excluded($p)) {
                continue;
            }
            $out .= json_encode(['p' => $p, 'zeit' => substr((string) $r['created_at'], 0, 16), 'text' => (string) $r['text']], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
            $n++;
        }
        return [$out, $n];
    }

    /** LIESMICH.md: Format und Feldbedeutungen, aus TYPES erzeugt – die KI kann das Paket damit ohne weiteres Wissen lesen */
    private static function readme(array $files, int $months, int $saves, int $guest, int $now): string
    {
        $m = array_keys($files);
        $t = "# Pistengaudi – Spielauswertung\n\n"
            . 'Erstellt: ' . gmdate('Y-m-d H:i', $now) . " UTC · Spielversion auf dem Server: " . App::version() . "\n"
            . 'Zeitraum: ' . ($m ? $m[0] . ' bis ' . end($m) : 'noch keine Ereignisse') . ($months > 0 ? ' (letzte ' . $months . ' Monate)' : ' (alles)') . "\n\n"
            . "Pseudonyme Daten: keine Namen, E-Mail- oder IP-Adressen. `p` ist ein Pseudonym je Konto (gleich in allen Dateien).\n"
            . "Bericht: `node tools/track-report.js <dieser Ordner>` (im Repo von Pistengaudi).\n\n"
            . "## Dateien\n\n"
            . "| Datei | Inhalt |\n|---|---|\n"
            . "| `ereignisse-JJJJ-MM.jsonl` | Ereignisprotokoll aus dem Spiel, eine Zeile je Paket (je Monat eine Datei: " . (count($m) ?: 'keine') . ") |\n"
            . "| `spielstaende.jsonl` | Kennzahlen aller aktuellen Spielstände, eine Zeile je Spielstand ($saves) |\n"
            . "| `gaestebuch.jsonl` | Einträge im Gästebuch: `p`, `zeit` (UTC), `text` ($guest) |\n\n"
            . "## Pakete (`ereignisse-*.jsonl`)\n\n"
            . "Das Spiel sammelt Ereignisse im Arbeitsspeicher und schickt etwa jede Minute ein Paket (beim Verlassen der Seite sofort).\n"
            . "Fehlgeschlagene Pakete werden nicht wiederholt, es können also Lücken entstehen. Nur während ein eigenes Spiel offen ist\n"
            . "(nicht auf dem Startbildschirm, nicht beim Ansehen fremder Skigebiete).\n\n"
            . "| Feld | Bedeutung |\n|---|---|\n"
            . "| `p` | Pseudonym des Kontos |\n| `ts` | Serverzeit beim Empfang (UTC, auf die Minute) |\n"
            . "| `se` | zufällige Kennung der Sitzung (ein Seitenaufruf) |\n"
            . "| `g` | Startwert des Spiels (`G.seed`): mit `p`, `platz` und `modus` erkennt man dasselbe Spiel über Sitzungen hinweg |\n"
            . "| `platz` | Spielstand-Platz 1–5 (0 = noch kein Spiel geöffnet) |\n| `modus` | karriere oder sandbox (freies Bauen) |\n"
            . "| `karte` | Gebiet (fantasie = erfundener Berg) |\n| `v` | Spielversion |\n"
            . "| `ev` | Ereignisse: `[Sekunden seit Sitzungsbeginn, Typ, Spielzeit, Daten]` |\n\n"
            . "Spielzeit: `<Jahr><w|s><Tag>`, z. B. `2w14` = Jahr 2, Winter, Tag 14 (leer, solange kein Spiel offen ist).\n"
            . "Beträge in Euro (gerundet). Fehlende Felder: nicht zutreffend oder unbekannt.\n\n"
            . "## Ereignistypen\n";
        foreach (self::TYPES as $type => [$when, $fields]) {
            $t .= "\n### `$type`\n\n$when\n\n| Feld | Bedeutung |\n|---|---|\n";
            foreach ($fields as $k => $v) {
                $t .= '| `' . $k . '` | ' . $v . " |\n";
            }
        }
        $t .= "\n## Spielstände (`spielstaende.jsonl`)\n\nMomentaufnahme beim Download. Keine Namen von Pisten, Liften oder Gebäuden.\n\n| Feld | Bedeutung |\n|---|---|\n";
        foreach (self::SAVE_FIELDS as $k => $v) {
            $t .= '| `' . $k . '` | ' . $v . " |\n";
        }
        return $t;
    }

    /**
     * Minimales ZIP (Deflate) ohne die PHP-Erweiterung zip: Das Container-Image (dunglas/frankenphp) bringt sie nicht
     * sicher mit, zlib ist dagegen Pflicht (composer.json). Dateien werden in Stücken gelesen und komprimiert,
     * damit auch eine volle Monatsdatei (50 MB) nicht ganz in den Speicher muss.
     * $entries: Name => ['path' => Datei] oder ['data' => Inhalt]
     */
    public static function zip(string $target, array $entries, ?int $now = null): void
    {
        $out = fopen($target, 'w+b');
        if ($out === false) {
            throw new \RuntimeException('ZIP nicht beschreibbar: ' . $target);
        }
        $t = getdate($now ?? time());
        $dosTime = ($t['hours'] << 11) | ($t['minutes'] << 5) | intdiv($t['seconds'], 2);
        $dosDate = ((max(1980, $t['year']) - 1980) << 9) | ($t['mon'] << 5) | $t['mday'];
        $central = '';
        foreach ($entries as $name => $src) {
            $offset = ftell($out);
            // Kopf zuerst mit Platzhaltern, Prüfsumme und Größen werden nach dem Komprimieren nachgetragen
            fwrite($out, pack('VvvvvvVVVvv', 0x04034b50, 20, 0x0800, 8, $dosTime, $dosDate, 0, 0, 0, strlen($name), 0) . $name);
            $crc = hash_init('crc32b');
            $z = deflate_init(ZLIB_ENCODING_RAW, ['level' => 6]);
            $size = 0;
            $csize = 0;
            $put = static function (string $chunk, int $flush) use ($out, $crc, $z, &$size, &$csize): void {
                hash_update($crc, $chunk);
                $size += strlen($chunk);
                $c = deflate_add($z, $chunk, $flush);
                $csize += strlen($c);
                fwrite($out, $c);
            };
            if (isset($src['path'])) {
                $in = fopen($src['path'], 'rb');
                if ($in !== false) {
                    flock($in, LOCK_SH); // keine halbe Zeile, die gerade angehängt wird
                    while (!feof($in)) {
                        $put((string) fread($in, 1 << 20), ZLIB_NO_FLUSH);
                    }
                    flock($in, LOCK_UN);
                    fclose($in);
                }
            } else {
                $put((string) $src['data'], ZLIB_NO_FLUSH);
            }
            $put('', ZLIB_FINISH);
            $crcVal = (int) hexdec(hash_final($crc));
            $end = ftell($out);
            fseek($out, $offset + 14);
            fwrite($out, pack('VVV', $crcVal, $csize, $size));
            fseek($out, $end);
            $central .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0x0800, 8, $dosTime, $dosDate, $crcVal, $csize, $size, strlen($name), 0, 0, 0, 0, 0, $offset) . $name;
        }
        $cdOffset = ftell($out);
        fwrite($out, $central);
        fwrite($out, pack('VvvvvVVv', 0x06054b50, 0, 0, count($entries), count($entries), strlen($central), $cdOffset, 0));
        fclose($out);
    }

    // ---------- Hilfen ----------

    /** Kennung (Typname, Gebiet) oder null */
    public static function id(mixed $v): ?string
    {
        return is_string($v) && preg_match(self::ID, $v) ? $v : null;
    }

    private static function round(mixed $v): ?int
    {
        return is_int($v) || (is_float($v) && is_finite($v)) ? (int) round($v) : null;
    }
}

<?php
// Impressum und Datenschutzerklärung (ohne Anmeldung erreichbar). Variable: $page ('impressum' oder 'datenschutz')
$title = $page === 'impressum' ? 'Impressum' : 'Datenschutzerklärung';
?><!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= $title ?> – Pistengaudi</title>
<meta name="theme-color" content="#eef3f8">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<style>
  :root { --text: #1d1d1f; --muted: #6e6e73; --accent: #0a84ff; }
  * { box-sizing: border-box; }
  html, body { margin: 0; color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", system-ui, Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
  body { min-height: 100vh; padding: max(20px, env(safe-area-inset-top)) 16px max(28px, env(safe-area-inset-bottom)); background: linear-gradient(180deg, #bcd9f2 0%, #e9eff6 40%, #f7f9fc 100%); }
  main { max-width: 760px; margin: 0 auto; padding: 26px 24px 22px; border-radius: 30px; background: rgba(255, 255, 255, 0.86); box-shadow: 0 20px 50px rgba(30, 60, 100, 0.15), inset 0 0 0 0.5px rgba(255, 255, 255, 0.8); line-height: 1.55; font-size: 15px; }
  .back { display: inline-flex; align-items: center; gap: 4px; margin-bottom: 8px; padding: 8px 14px; border-radius: 999px; background: rgba(118, 118, 128, 0.12); color: var(--text); text-decoration: none; font-weight: 600; font-size: 14px; }
  h1 { margin: 8px 0 14px; font-size: 30px; letter-spacing: -0.02em; }
  h2 { margin: 24px 0 6px; font-size: 18px; }
  h3 { margin: 16px 0 4px; font-size: 15.5px; }
  p, ul { margin: 6px 0; } ul { padding-left: 20px; }
  a { color: var(--accent); }
  .muted { color: var(--muted); font-size: 13px; }
  address { font-style: normal; }
  nav.foot { margin-top: 22px; padding-top: 12px; border-top: 1px solid rgba(60, 60, 67, 0.15); font-size: 13px; color: var(--muted); }
</style>
</head>
<body>
<main>
<a class="back" href="/">‹ Zurück zu Pistengaudi</a>
<?php if ($page === 'impressum'): ?>
<h1>Impressum</h1>
<h2>Angaben gemäß § 5 DDG</h2>
<address>Moritz Epple<br>St. Barbara Weg 25<br>78567 Fridingen<br>Deutschland</address>
<h2>Kontakt</h2>
<p>E-Mail: <a href="mailto:mo@epple-online.de">mo@epple-online.de</a></p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
<p>Moritz Epple, Anschrift wie oben</p>
<h2>Hinweis</h2>
<p>Pistengaudi ist ein privates, nicht kommerzielles Hobbyprojekt. Es gibt keine Werbung und keine kostenpflichtigen Inhalte.</p>
<h2>Haftung für Links</h2>
<p>Pistengaudi enthält Links zu externen Websites (z. B. zu anderen Spielen). Für deren Inhalte sind ausschließlich die jeweiligen Anbieter verantwortlich. Bei Bekanntwerden von Rechtsverletzungen werden solche Links umgehend entfernt.</p>
<h2>Kartendaten und Gelände</h2>
<p>Echte Skigebiete: Gelände aus AWS Terrain Tiles (u. a. SRTM, Copernicus DEM), Karte © <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap-Mitwirkende</a> (ODbL). Felsen im Donautal aus dem Geländemodell DGM1, Formen und Dachfarben der Häuser dort aus dem 3D-Gebäudemodell LoD2, dem Oberflächenmodell DOM1 und dem Luftbild DOP20, Beläge, Gärten und Bäume der Orte aus dem Liegenschaftskataster ALKIS, DOM1 und DOP20, Datenquelle: LGL, <a href="https://www.lgl-bw.de" rel="noopener" target="_blank">www.lgl-bw.de</a>, <a href="https://www.govdata.de/dl-de/by-2-0" rel="noopener" target="_blank">dl-de/by-2-0</a> (bearbeitet). Farben und Fenster mancher Häuser in Fridingen und Mühlheim nach Straßenbildern auf <a href="https://www.mapillary.com" rel="noopener" target="_blank">Mapillary</a> (CC BY-SA 4.0). Alle übrigen Grafiken und Töne werden im Spiel erzeugt.</p>
<?php else: ?>
<h1>Datenschutzerklärung</h1>
<p>Hier steht, welche personenbezogenen Daten Pistengaudi verarbeitet, wofür und welche Rechte du hast. Pistengaudi ist ein privates, nicht kommerzielles Hobbyprojekt ohne Werbung und ohne fremde Tracking-Dienste.</p>

<h2>1. Verantwortlicher</h2>
<address>Moritz Epple<br>St. Barbara Weg 25<br>78567 Fridingen, Deutschland<br>E-Mail: <a href="mailto:mo@epple-online.de">mo@epple-online.de</a></address>

<h2>2. Server und Aufruf der Seite</h2>
<p>Pistengaudi läuft auf einem eigenen Server des Betreibers in Deutschland. Beim Aufruf verarbeitet der Server technisch notwendige Angaben: IP-Adresse, Zeitpunkt, aufgerufene Adresse, übertragene Datenmenge sowie Browser- und Geräteangaben. Sie werden nur genutzt, um die Seite auszuliefern, Fehler zu finden und Missbrauch abzuwehren, nicht an Dritte weitergegeben und nur so lange in Server-Protokollen aufbewahrt, wie es dafür nötig ist. Rechtsgrundlage ist das berechtigte Interesse an einem sicheren und funktionierenden Angebot (Art. 6 Abs. 1 lit. f DSGVO).</p>

<h3>Cloudflare</h3>
<p>Der Server ist über das Netzwerk von Cloudflare erreichbar (Schutz vor Angriffen, verschlüsselte Verbindung, Zwischenspeicher). Anbieter ist die Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA. Dabei werden die oben genannten Verbindungsdaten, insbesondere die IP-Adresse, über Server von Cloudflare geleitet, auch in den USA. Cloudflare ist nach dem EU-US Data Privacy Framework zertifiziert. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (sicherer und schneller Betrieb). Mehr: <a href="https://www.cloudflare.com/privacypolicy/" rel="noopener" target="_blank">Datenschutzerklärung von Cloudflare</a>.</p>

<h2>3. Anmeldung mit Google</h2>
<p>Zum Spielen meldest du dich mit deinem Google-Konto an. Anbieter ist die Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google übermittelt dabei an Pistengaudi: eine Kennung deines Google-Kontos, deinen Namen, deine E-Mail-Adresse und die Adresse deines Profilbilds. Ein Passwort erhält Pistengaudi nicht. Bei der Anmeldung verarbeitet Google selbst Daten nach seinen eigenen Bestimmungen: <a href="https://policies.google.com/privacy" rel="noopener" target="_blank">Datenschutzerklärung von Google</a>.</p>
<p>Rechtsgrundlage ist die Bereitstellung deines Spielkontos auf deinen Wunsch (Art. 6 Abs. 1 lit. b DSGVO).</p>

<h2>4. Daten in deinem Spielkonto</h2>
<ul>
  <li><b>Kontodaten:</b> Google-Kennung, Name, E-Mail-Adresse, Adresse des Profilbilds, Zeitpunkt der Registrierung und der letzten Anmeldung sowie die IP-Adresse der letzten Anmeldung (zum Schutz vor Missbrauch).</li>
  <li><b>Spielstände:</b> bis zu fünf Spielstände und einige ältere Sicherungen davon, damit du auf allen Geräten weiterspielen kannst.</li>
  <li><b>Nickname</b> für die Hall of Fame.</li>
  <li><b>Hall of Fame:</b> deine Bestwerte je Gebiet (Pistenkilometer, Lifte, Gäste-Rekord, Bewertung, höchster Kontostand) und deine Einstellung, ob du dort erscheinen möchtest.</li>
  <li><b>Gästebuch:</b> die Einträge, die du dort schreibst, mit Zeitpunkt.</li>
  <li>Falls ein Konto wegen Missbrauchs gesperrt wurde: Zeitpunkt und Grund der Sperre.</li>
</ul>
<p>Zweck ist der Betrieb des Spiels (Art. 6 Abs. 1 lit. b DSGVO); die IP-Adresse der letzten Anmeldung und Sperrvermerke dienen dem Schutz vor Missbrauch (Art. 6 Abs. 1 lit. f DSGVO). Die Daten bleiben gespeichert, solange dein Konto besteht. Möchtest du dein Konto und alle Spielstände löschen lassen, schreib einfach eine E-Mail an die oben genannte Adresse.</p>
<p>Der Betreiber kann im Admin-Bereich die Liste der Konten (mit Name und E-Mail-Adresse) und die Spielstände einsehen, um das Spiel zu betreuen und Missbrauch zu verhindern. Eine Weitergabe an Dritte findet nicht statt.</p>

<h2>5. Hall of Fame und Ansehen von Skigebieten</h2>
<p>Andere Spieler sehen in der Hall of Fame nur deinen <b>Nickname</b> und deine Bestwerte, nicht deinen Namen oder deine E-Mail-Adresse. Sie können außerdem dein bestes Karriere-Skigebiet je Gebiet ansehen (nur anschauen, nicht verändern). In der Hall of Fame kannst du jederzeit einstellen, dass du dort nicht erscheinst; dann ist auch dein Skigebiet für andere nicht mehr sichtbar.</p>
<p><b>Gästebuch:</b> Was du ins Gästebuch schreibst, sehen alle angemeldeten Spieler zusammen mit deinem Nickname (ohne Nickname: Vorname und Anfangsbuchstabe des Nachnamens) und dem Zeitpunkt. Angezeigt werden die letzten 200 Einträge. Der Betreiber kann Einträge löschen; möchtest du einen eigenen Eintrag entfernen lassen, schreib uns über die Kontaktangaben im Impressum.</p>

<h2>6. Auswertung des Spielverlaufs</h2>
<p>Damit wir sehen, wie Pistengaudi wirklich gespielt wird – wo der Einstieg hakt, was zu teuer oder zu schwer ist und welche Funktionen niemand findet –, kann das Spiel kleine Ereignisse an unseren Server melden. Ob das geschieht, legt der Betreiber für alle Spieler fest; ist die Auswertung eingeschaltet, gilt Folgendes:</p>
<ul>
  <li><b>Was erfasst wird:</b> Bauaktionen (was, wann, zu welchen Kosten), abgebrochene und abgelehnte Aktionen und der Grund (z. B. „nicht genug Geld“), Tutorial-Schritte, erreichte Ziele, Tages- und Saisonwerte deines Skigebiets (Gäste, Einnahmen, Kosten, Zufriedenheit, Beschwerden, Spieltempo), welche Funktionen du nutzt (z. B. Fotomodus, Selbst fahren, Menüs), wie lange das Spiel zu sehen war und was beim Verlassen offen war (z. B. ein Bauwerkzeug), die Spielversion sowie die Geräteklasse (Handy, Tablet oder Rechner), das Betriebssystem (z. B. iOS, Android oder Windows, ohne Versionsnummer), die Grafikeinstellungen und technische Probleme (z. B. Grafikabstürze und wie viel Speicher das Spiel und das Gerät dabei hatten). Für die Auswertung werden außerdem die Kennzahlen deiner Spielstände (Lift-, Pisten- und Gebäudetypen, Geld, Spieljahr) und die Einträge im Gästebuch herangezogen.</li>
  <li><b>Was nicht erfasst wird:</b> dein Name, deine E-Mail-Adresse, deine IP-Adresse, deine Browserkennung, Namen, die du im Spiel vergibst, und Klicks oder Fingerbewegungen.</li>
  <li><b>Pseudonym:</b> Die Ereignisse werden nicht unter deinem Konto, sondern unter einem Pseudonym gespeichert, einer Zeichenfolge, die aus deiner Kontonummer und einem geheimen Schlüssel berechnet wird. Ohne diesen Schlüssel, den nur der Server kennt, lässt sich das Pseudonym keinem Konto zuordnen.</li>
  <li><b>Speicherung:</b> auf unserem Server in Deutschland, getrennt von deinem Konto, höchstens <b>6 Monate</b>; ältere Daten werden automatisch gelöscht. Auf deinem Gerät wird dafür nichts gespeichert.</li>
  <li><b>Zweck und Rechtsgrundlage:</b> das Spiel zu verbessern (Balancing, Einstieg, Fehler). Das ist unser berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO); es werden keine Profile über das Spiel hinaus gebildet und keine Daten an Werbe- oder Analysedienste gegeben.</li>
  <li><b>Auswertung mit KI:</b> Die pseudonymen Daten (ohne den geheimen Schlüssel und ohne Kontodaten) können zur Auswertung mit einem KI-Dienst verarbeitet werden, derzeit Claude von Anthropic, PBC (USA).</li>
  <li><b>Widerspruch:</b> Möchtest du nicht, dass dein Spielverlauf ausgewertet wird, schreib eine E-Mail an <a href="mailto:mo@epple-online.de">mo@epple-online.de</a>. Wir löschen dann die bereits gesammelten Daten deines Kontos und erfassen künftig nichts mehr davon (Art. 21 DSGVO). Löschst du dein Konto, werden diese Daten ebenfalls gelöscht.</li>
</ul>

<h2>7. Cookies und Speicher auf deinem Gerät</h2>
<ul>
  <li><b>Anmelde-Cookie</b> („pistengaudi“): hält dich angemeldet, bis du dich abmeldest oder es nach höchstens 90 Tagen abläuft. Es ist technisch notwendig und wird nicht für Werbung oder Tracking genutzt.</li>
  <li><b>Lokaler Speicher</b> im Browser: Spielstände, Einstellungen (z. B. Grafik, Ton) und der Abgleich mit dem Server, damit das Spiel auch ohne Verbindung funktioniert.</li>
  <li><b>Offline-Zwischenspeicher</b> (Service Worker): die Dateien des Spiels, damit es schnell startet und offline läuft.</li>
</ul>
<p>Diese Speicherungen sind für den von dir gewünschten Dienst unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG); eine Einwilligung ist dafür nicht nötig. Du kannst sie jederzeit in deinem Browser löschen.</p>

<h2>8. Links zu anderen Seiten</h2>
<p>Pistengaudi enthält Links zu anderen Websites (z. B. zum Spiel Winzer Brat). Erst wenn du einen solchen Link öffnest, gelten dort die Bestimmungen des jeweiligen Anbieters.</p>

<h2>9. Deine Rechte</h2>
<p>Du hast das Recht auf Auskunft über deine gespeicherten Daten (Art. 15 DSGVO), auf Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und auf Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21). Schreib dazu einfach eine E-Mail an <a href="mailto:mo@epple-online.de">mo@epple-online.de</a>.</p>
<p>Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel beim <a href="https://www.baden-wuerttemberg.datenschutz.de" rel="noopener" target="_blank">Landesbeauftragten für den Datenschutz und die Informationsfreiheit Baden-Württemberg</a>.</p>

<h2>10. Keine automatisierten Entscheidungen</h2>
<p>Es findet keine automatisierte Entscheidungsfindung oder Profilbildung statt.</p>
<p class="muted">Stand: Dezember 2026</p>
<?php endif; ?>
<nav class="foot"><a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></nav>
</main>
</body>
</html>

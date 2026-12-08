'use strict';
// Neuigkeiten (Changelog) und Hall of Fame für den Startbildschirm

// Neueste Version zuerst. Kurze Punkte in Spielersprache.
const CHANGELOG = [
  { v: '2.21.2', items: [
    '🔄 Updates kommen jetzt auf allen Geräten sofort an (der Server liefert die Update-Datei nie mehr aus einem Zwischenspeicher)',
  ] },
  { v: '2.21.1', items: [
    '📲 Installierte App auf iPhone/iPad holt sich neue Versionen jetzt von selbst – auch aus älteren Versionen heraus',
  ] },
  { v: '2.21.0', items: [
    '🏆 Hall of Fame: Wer hat in welchem Gebiet die meisten Pistenkilometer, Lifte, Gäste und die beste Bewertung? (Karriere-Spiele)',
    '✨ Dieser Changelog auf dem Startbildschirm',
    '🧭 Startbildschirm aufgeräumt, Knöpfe passen jetzt auf jedes Gerät',
    '🖱️ Menü-Reiter am PC ohne Scrollen bedienbar',
    '📲 Installierte App (z. B. iPad) aktualisiert sich zuverlässig – beim Öffnen und per „Neue Version“',
  ] },
  { v: '2.20.0', items: [
    '💾 Bis zu 5 Spielstände, auch auf dem Server',
    '🎿 Loipen und Langläufer – ganz ohne Gefälle, auch ohne Lifte',
    '🗺️ Skiarena Donautal: Fridingen, Mühlheim und Neuhausen ob Eck im Winter 2040',
    '✅ Nach dem Bauen ist das Werkzeug wieder abgewählt',
    '🌊 Falschen Fluss bei Fridingen entfernt',
  ] },
  { v: '2.19.0', items: [
    '👆 Touch-Steuerung wie in Karten-Apps: Pinch am Fingermittelpunkt, Kippen mit zwei Fingern, Schwung',
    '👆 Doppeltippen zoomt hinein, Zwei-Finger-Tipp heraus, Zoomen mit einer Hand',
    '🏗️ Bauen mit dem Finger: Ziehen verschiebt die Karte, Lifte per Tippen–Tippen, Bäume-Pinsel',
    '🧭 Kompass (lange drücken: Neigung zurück) und 2D/3D-Knopf',
  ] },
  { v: '2.18.0', items: [
    '🖱️ Maus wie in Karten-Apps: Gelände greifen, um den Mauszeiger drehen und zoomen',
    '⌨️ Tastatur: WASD/Pfeile, Q/E, R/F, +/−, N für Norden – flüssig und mit Shift schneller',
  ] },
  { v: '2.17.0', items: [
    '⚡ Läuft deutlich flüssiger auf Handy und PC – ohne sichtbaren Detailverlust',
    '⚙️ Auto-Grafik passt die Auflösung stufenlos an',
  ] },
  { v: '2.16.0', items: [
    '☁️ Anmeldung mit Google und Spielstände auf dem Server',
    '🚡 Mittelstationen und Lift-Baumenü, neue Höhenlinien',
  ] },
];

const News = {
  SEEN_KEY: 'pistengaudi-news-seen',
  // gibt es Neues seit dem letzten Lesen?
  unseen() { return Store.get(this.SEEN_KEY) !== GAME_VERSION; },
  // Hinweis „neu“ am Knopf, bis die Neuigkeiten dieser Version gelesen wurden
  badge() { const b = $('#s-news'); if (b) { b.textContent = '✨ Neu in Version ' + GAME_VERSION; b.classList.toggle('unseen', this.unseen()); } },
  show() {
    Store.set(this.SEEN_KEY, GAME_VERSION);
    const card = $('#modal .mcard');
    card.innerHTML = '<h2>Neuigkeiten</h2>' + CHANGELOG.map((e, i) => '<div class="news' + (i ? '' : ' cur') + '"><b>Version ' + e.v + (e.v === GAME_VERSION ? ' <span class="slot-tag">aktuell</span>' : '') + '</b><ul>' +
      e.items.map((t) => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul></div>').join('');
    const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; this.badge(); }, 'primary')); card.appendChild(row);
    $('#modal').hidden = false;
  },

  // ---------- Hall of Fame ----------
  CATS: [['km', 'Pistenkilometer', (e) => String(e.km.toFixed(1)).replace('.', ',') + ' km'], ['guests', 'Gäste-Rekord', (e) => fmtNum(e.guests) + ' / Tag'],
    ['rating', 'Bewertung', (e) => (Math.round(e.rating * 50) / 10).toFixed(1).replace('.', ',') + ' ★'], ['lifts', 'Lifte', (e) => fmtNum(e.lifts)]],
  async fame() {
    const card = $('#modal .mcard');
    card.innerHTML = '<h2>🏆 Hall of Fame</h2><p class="muted small">Wird geladen …</p>';
    $('#modal').hidden = false;
    let data = null;
    try { if (Cloud.user) { const r = await Cloud.api('GET', '/fame'); if (r.status === 200) data = r.data; } } catch (e) { data = null; }
    if (!data) {
      card.innerHTML = '<h2>🏆 Hall of Fame</h2><p>Die Hall of Fame ist nur mit Verbindung zum Server verfügbar.</p>';
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; }, 'primary')); card.appendChild(row);
      return;
    }
    await Maps.list();
    const maps = Object.keys(data.maps).sort((a, b) => data.maps[b].length - data.maps[a].length);
    const st = { map: maps.includes(this.lastMap) ? this.lastMap : maps[0], cat: this.lastCat || 'km' };
    const render = () => {
      this.lastMap = st.map; this.lastCat = st.cat;
      card.innerHTML = '<h2>🏆 Hall of Fame</h2><p class="muted small">Bestwerte aus Karriere-Spielen je Gebiet (Freies Bauen zählt nicht). Angezeigt werden Vorname und Anfangsbuchstabe.</p>';
      if (!maps.length) card.insertAdjacentHTML('beforeend', '<p>Noch keine Einträge. Spiele eine Karriere – deine Bestwerte erscheinen hier, sobald dein Spielstand auf dem Server gespeichert ist.</p>');
      else {
        const mt = el('div', 'tabs fame-maps');
        for (const m of maps) { const b2 = el('button', m === st.map ? 'on' : '', escapeHtml(m === 'fantasie' ? 'Fantasieberg' : Slots.mapName(m))); b2.onclick = () => { st.map = m; render(); }; mt.appendChild(b2); }
        card.appendChild(mt);
        const ct = el('div', 'tabs fame-cats');
        for (const [k, n] of this.CATS) { const b2 = el('button', k === st.cat ? 'on' : '', n); b2.onclick = () => { st.cat = k; render(); }; ct.appendChild(b2); }
        card.appendChild(ct);
        const cat = this.CATS.find((c) => c[0] === st.cat), list = data.maps[st.map].slice().sort((a, b) => b[st.cat] - a[st.cat]).slice(0, 10);
        const medal = ['🥇', '🥈', '🥉'];
        const tbl = el('div', 'fame-list');
        list.forEach((e, i) => {
          const row = el('div', 'fame-row' + (e.me ? ' me' : ''));
          row.innerHTML = '<span class="fr">' + (medal[i] || i + 1 + '.') + '</span><span class="fn">' + escapeHtml(e.name) + (e.me ? ' <span class="slot-tag">du' + (e.hidden ? ', verborgen' : '') + '</span>' : '') + '</span><b>' + cat[2](e) + '</b>';
          tbl.appendChild(row);
        });
        card.appendChild(tbl);
      }
      const opt = el('label', 'fame-opt');
      opt.innerHTML = '<input type="checkbox"' + (data.hidden ? '' : ' checked') + '> Mich in der Hall of Fame zeigen';
      opt.querySelector('input').onchange = async (ev) => {
        try { const r = await Cloud.api('PUT', '/fame', { hidden: !ev.target.checked }); if (r.status === 200) data.hidden = r.data.hidden; } catch (e) { /* offline */ }
      };
      card.appendChild(opt);
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; }, 'primary')); card.appendChild(row);
    };
    render();
  },
};

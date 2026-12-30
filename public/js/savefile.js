'use strict';
// Spielstand als Datei exportieren und importieren (zum Umziehen auf ein anderes Gerät)

// ---------- Spielstand-Plätze ----------
// Bis zu fünf Spielstände im Browser. Platz 1 nutzt den bisherigen Schlüssel (ältere Versionen kannten nur ihn).
// Zu jedem Platz gibt es eine Kurzinfo (Gebiet, Modus, Saison, Geld …) für die Auswahlliste.
const Slots = {
  MAX: 5, CUR_KEY: 'pistengaudi-slot', IDX_KEY: 'pistengaudi-slots',
  all() { return [1, 2, 3, 4, 5]; },
  key(n) { return n === 1 ? SAVE_KEY : SAVE_KEY + '-' + n; },
  get cur() { const n = +Store.get(this.CUR_KEY); return n >= 1 && n <= this.MAX ? n : 1; },
  set cur(n) { Store.set(this.CUR_KEY, String(n)); },
  data(n) { return Store.get(this.key(n)); },
  has(n) { return !!this.data(n); },
  used() { return this.all().filter((n) => this.has(n)); },
  firstFree() { return this.all().find((n) => !this.has(n)) || 0; },
  // zuletzt gespielter Platz (für „Weiterspielen“)
  latest() { const u = this.used(); if (u.includes(this.cur)) return this.cur; return u.sort((a, b) => this.at(b) - this.at(a))[0] || 0; },
  idx() { try { return JSON.parse(Store.get(this.IDX_KEY) || '{}'); } catch (e) { return {}; } },
  setIdx(i) { Store.set(this.IDX_KEY, JSON.stringify(i)); },
  at(n) { const e = this.idx()[n]; return (e && e.at) || 0; },
  write(n, str, info) {
    const ok = Store.set(this.key(n), str);
    if (ok) { const i = this.idx(); i[n] = { info: info || this.parse(str), at: Date.now() }; this.setIdx(i); }
    return ok;
  },
  remove(n) { Store.del(this.key(n)); const i = this.idx(); delete i[n]; this.setIdx(i); },
  info(n) {
    const i = this.idx();
    if (i[n] && i[n].info) return i[n].info;
    const s = this.data(n); if (!s) return null;
    const inf = this.parse(s); i[n] = { info: inf, at: (i[n] && i[n].at) || 0 }; this.setIdx(i);
    return inf;
  },
  // Kurzinfo aus dem laufenden Spiel bzw. aus dem gespeicherten Text
  infoOf(G) {
    return { mode: G.mode, map: G.map || null, name: this.mapName(G.map), season: G.season, year: G.year, day: G.day + 1, money: isFinite(G.money) ? Math.round(G.money) : null,
      lifts: G.lifts.length, pistes: G.paths.filter((p) => p.type === 'piste').length,
      // für die Hall of Fame
      km: Math.round(G.paths.filter((p) => p.type === 'piste').reduce((s, p) => s + p.len, 0) / 10) / 100, guests: G.record || 0, rating: Math.round((G.reputation || 0) * 1000) / 1000,
      // Prestige-Rang und Medaillen für die Spielstand-Liste
      rank: prestigeRank(G.prestige || 0).name, medals: G.medals ? medalCount(G) : 0 };
  },
  parse(str) {
    try {
      const o = JSON.parse(str);
      return { mode: o.mode, map: o.map || null, name: this.mapName(o.map), season: o.season, year: o.year, day: (o.day || 0) + 1, money: o.money,
        lifts: (o.lifts || []).length, pistes: (o.paths || []).filter((p) => p.type === 'piste').length,
        rank: prestigeRank(o.prestige || 0).name, medals: medalCount({ medals: o.medals || {} }) };
    } catch (e) { return null; }
  },
  mapName(id) {
    if (!id) return 'Fantasieberg';
    const m = Maps.get(id) || (Maps.index || []).find((q) => q.id === id);
    // ausgeblendete alte Karten stehen nicht mehr im Index
    const OLD = { fridingen: 'Fridingen an der Donau', arlberg: 'Arlberg (alte Karte)' };
    return m ? m.name : OLD[id] || id;
  },
  // eine Zeile für Listen und Dialoge
  label(n, info) {
    info = info || this.info(n);
    if (!info) return '<b>Platz ' + n + '</b> · <span class="muted">frei</span>';
    const sandbox = info.mode === 'sandbox';
    return '<b>' + escapeHtml(info.name || 'Spielstand') + '</b> · ' + (sandbox ? 'Freies Bauen' : 'Karriere') +
      '<br><small class="muted">Platz ' + n + ' · ' + (info.season === 'summer' ? 'Sommer' : 'Winter') + ' ' + (info.year || 1) + ', Tag ' + (info.day || 1) +
      ' · ' + (info.lifts || 0) + ' ' + (info.lifts === 1 ? 'Lift' : 'Lifte') + ', ' + (info.pistes || 0) + ' ' + (info.pistes === 1 ? 'Piste' : 'Pisten') +
      (!sandbox && info.money !== null && info.money !== undefined ? ' · ' + fmtMoney(info.money) : '') +
      (!sandbox && info.rank ? '<br>' + escapeHtml(info.rank) + ' · 🏅 ' + (info.medals || 0) : '') + '</small>';
  },
  // Platz für einen neuen Spielstand: der erste freie, sonst fragen, welcher überschrieben wird
  async forNew(title) {
    const f = this.firstFree();
    if (f) return f;
    return UI.slotDlg({ title: title || 'Alle Plätze belegt', text: 'Du hast schon ' + this.MAX + ' Spielstände. Welchen möchtest du überschreiben?', pick: 'overwrite' });
  },
};

// Spielstand als Datei exportieren und importieren (zum Umziehen auf ein anderes Gerät)

const SaveFile = {
  EXT: '.pistengaudi', // ältere Dateien (.gipfel) lassen sich weiter laden
  // Datei erzeugen: Spielstand (JSON) gzip-komprimiert, falls der Browser das kann
  async pack(str) {
    const wrap = JSON.stringify({ format: 'gipfelglueck-datei', v: 1, game: GAME_VERSION, created: new Date().toISOString(), save: str });
    if (typeof CompressionStream === 'function') {
      try {
        const cs = new Blob([wrap]).stream().pipeThrough(new CompressionStream('gzip'));
        return await new Response(cs).blob();
      } catch (e) { /* unkomprimiert speichern */ }
    }
    return new Blob([wrap], { type: 'application/json' });
  },
  async unpack(buf) {
    const b = new Uint8Array(buf);
    let text;
    if (b[0] === 0x1f && b[1] === 0x8b) {
      if (typeof DecompressionStream !== 'function') throw new Error('Dieser Browser kann die Datei nicht entpacken.');
      text = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    } else text = new TextDecoder().decode(b);
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('Das ist keine Pistengaudi-Spielstanddatei.'); }
    if (o && o.format === 'gipfelglueck-datei' && typeof o.save === 'string') return o.save;
    if (o && o.format === 'gipfelglueck') return text; // roher Spielstand
    throw new Error('Das ist keine Pistengaudi-Spielstanddatei.');
  },
  fileName(G) {
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    return 'pistengaudi-' + (isSandbox(G) ? 'freies-bauen' : 'karriere') + '-jahr' + G.year + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + this.EXT;
  },
  async export() {
    const G = Game.G; if (!G) return;
    Track.ev('funktion', { name: 'export' });
    Game.save();
    try {
      const blob = await this.pack(serialize(G)), name = this.fileName(G);
      const file = new File([blob], name, { type: 'application/octet-stream' });
      // Handy: Teilen-Menü (AirDrop, Mail, Dateien …); sonst Download
      if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Pistengaudi-Spielstand' }); UI.toast('📤 Spielstand geteilt. Öffne ihn auf dem anderen Gerät über „Spielstand laden“.', 'good'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
      UI.toast('💾 Spielstand heruntergeladen (' + Math.max(1, Math.round(blob.size / 1024)) + ' KB). Öffne ihn auf dem anderen Gerät über „Spielstand laden“.', 'good', null, 7000);
    } catch (e) {
      console.error(e);
      UI.toast('⚠️ Export fehlgeschlagen: ' + escapeHtml(e.message || String(e)), 'bad');
    }
  },
  // Datei auswählen, prüfen, nach Rückfrage übernehmen und laden
  import() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; inp.remove();
      if (!f) return;
      Game.loading(true, 'Datei wird geprüft …');
      try {
        const str = await this.unpack(await f.arrayBuffer());
        await new Promise((r) => setTimeout(r, 30));
        const mapId = saveMapId(str);
        if (mapId) await Maps.load(mapId);
        let G;
        try { G = deserialize(str); } finally { setWorld(Game.G && Game.G.map ? Maps.get(Game.G.map) : null); } // prüft die Datei, Welt des laufenden Spiels bleibt
        Game.loading(false);
        const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
        const info = '<b>' + (isSandbox(G) ? 'Freies Bauen' : 'Karriere') + '</b> · ' + (G.map ? escapeHtml(Maps.get(G.map).name) + ' · ' : '') + (G.season === 'winter' ? 'Winter' : 'Sommer') + ' ' + G.year + ', Tag ' + (G.day + 1) + '<br>' +
          pl(G.paths.filter((p) => p.type === 'piste').length, 'Piste', 'Pisten') + ', ' + pl(G.lifts.length, 'Lift', 'Lifte') + ', ' + pl(G.buildings.length, 'Gebäude', 'Gebäude') + (isSandbox(G) ? '' : ' · ' + fmtMoney(G.money));
        // in einen freien Platz laden, sonst fragen, welcher Spielstand ersetzt wird
        if (!(await UI.confirmDlg('Spielstand laden?', info, 'Laden'))) return;
        const n = await Slots.forNew('Wohin laden?');
        if (!n) return;
        if (Game.G && !Game.demo) Game.save();
        Slots.write(n, str);
        Cloud.queue(n, true); // auch auf den Server (ersetzt dort ggf. den alten Stand dieses Platzes)
        Track.ev('funktion', { name: 'import' });
        Game.load(n);
      } catch (e) {
        Game.loading(false);
        console.error(e);
        UI.toast('⚠️ ' + escapeHtml(/Pistengaudi|Browser/.test(e.message || '') ? e.message : 'Die Datei konnte nicht gelesen werden. Ist es eine Pistengaudi-Spielstanddatei?'), 'bad', null, 7000);
      }
    };
    inp.click();
  },
};

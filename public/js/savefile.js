'use strict';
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
        const has = !!Store.get(SAVE_KEY) || (Game.G && !Game.demo);
        if (!(await UI.confirmDlg('Spielstand laden?', info + (has ? '<br><br>Dein aktueller Spielstand auf diesem Gerät wird ersetzt. Exportiere ihn vorher, wenn du ihn behalten willst.' : ''), 'Laden'))) return;
        Store.set(SAVE_KEY, str);
        Cloud.queue(); // auch auf den Server
        Game.loadString(str);
      } catch (e) {
        Game.loading(false);
        console.error(e);
        UI.toast('⚠️ ' + escapeHtml(/Pistengaudi|Browser/.test(e.message || '') ? e.message : 'Die Datei konnte nicht gelesen werden. Ist es eine Pistengaudi-Spielstanddatei?'), 'bad', null, 7000);
      }
    };
    inp.click();
  },
};

'use strict';
// Spielstände auf dem Server (angemeldet mit Google), bis zu fünf Plätze. Der Browser-Speicher bleibt die Grundlage
// (offline spielbar), der Server bekommt jede Speicherung kurz danach. Über die Revision je Platz erkennt der Server,
// wenn ein anderes Gerät inzwischen neuer gespeichert hat. Gelöschte Plätze werden vorgemerkt und beim nächsten
// Kontakt auch auf dem Server gelöscht.

const Cloud = {
  META_KEY: 'pistengaudi-cloud', user: null, online: false, timer: null, busy: false, again: false, conflictOpen: false, retryMs: 0, retryTimer: null,
  // Merkzettel je Platz: { rev, dirty, at, del, sent }; ältere Versionen hatten nur { rev, dirty, at } für einen Spielstand
  meta() {
    let m; try { m = JSON.parse(Store.get(this.META_KEY) || '{}'); } catch (e) { m = {}; }
    if (!m.slots) { m.slots = {}; if (m.rev !== undefined || m.dirty) m.slots[1] = { rev: m.rev ?? null, dirty: !!m.dirty, at: m.at || null }; delete m.rev; delete m.dirty; delete m.at; }
    return m;
  },
  setMeta(m) { Store.set(this.META_KEY, JSON.stringify(m)); },
  slotMeta(n) { return this.meta().slots[n] || {}; },
  setSlot(n, v) { const m = this.meta(); if (v) m.slots[n] = { ...(m.slots[n] || {}), ...v }; else delete m.slots[n]; this.setMeta(m); },
  dirtyAny() { const s = this.meta().slots; return Object.keys(s).some((k) => s[k].dirty || s[k].del); },
  async api(method, path, body) {
    const r = await fetch('/api' + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body !== undefined ? { 'Content-Type': 'application/json', 'X-Pistengaudi': '1' } : { 'X-Pistengaudi': '1' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = null; try { data = await r.json(); } catch (e) { /* leer */ }
    if (r.status === 401) { this.toLogin(data && data.error === 'blocked'); throw new Error('login'); }
    return { status: r.status, data };
  },
  toLogin(blocked) { if (navigator.onLine !== false) location.href = blocked ? '/login?gesperrt=1' : '/login'; }, // gesperrtes Konto: Hinweis auf der Anmeldeseite

  // Beim Start: angemeldet? Danach Spielstände abgleichen. Ohne Netz läuft alles lokal weiter.
  async init() {
    try {
      const r = await this.api('GET', '/me');
      if (r.status !== 200 || !r.data) return false;
      this.user = r.data.user; this.online = true;
    } catch (e) { this.online = false; return false; }
    // Gehören die lokalen Spielstände einem anderen Konto? Dann zur Sicherheit beiseitelegen.
    const m = this.meta();
    if (m.uid && m.uid !== this.user.id) {
      for (const n of Slots.all()) { const old = Slots.data(n); if (old) Store.set(Slots.key(n) + '-konto-' + m.uid, old); Slots.remove(n); }
      this.setMeta({ uid: this.user.id, slots: {} });
    } else if (!m.uid) this.setMeta({ ...m, uid: this.user.id });
    await this.pull();
    this.ready = true; // erster Abgleich fertig
    this.ensureNick(); // noch kein Nickname? Jetzt wählen (läuft im Hintergrund weiter)
    window.addEventListener('online', () => this.flush());
    return true;
  },
  // Server-Stände holen, wenn sie neuer sind; ungespeicherte lokale Änderungen hochladen, vorgemerkte Löschungen ausführen
  async pull() {
    let srv;
    try { srv = await this.api('GET', '/saves'); } catch (e) { return; }
    if (srv.status !== 200 || !srv.data) return;
    const bySlot = {}; for (const s of srv.data.slots || []) bySlot[s.slot] = s;
    for (const n of Slots.all()) {
      const lm = this.slotMeta(n), s = bySlot[n], local = Slots.data(n);
      if (lm.del) { await this.deleteRemote(n, s); continue; }
      if (!s) {
        // auf dem Server nicht (mehr) vorhanden: lokal Neues hochladen; was dort gelöscht wurde, auch hier löschen
        if (local && (lm.dirty || !lm.rev)) await this.upload(n, local);
        else if (local && lm.rev && !lm.dirty && !(Game.G && !Game.demo && Game.slot === n)) { Slots.remove(n); this.setSlot(n, null); }
        continue;
      }
      if (s.rev === lm.rev) { if (lm.dirty && local) await this.upload(n, local); continue; }
      // auf diesem Gerät bewusst neu angelegt (neues Spiel, Datei geladen): ersetzt den Stand auf dem Server
      if (lm.fresh && local) { await this.upload(n, local); continue; }
      if (!local || !lm.dirty) { await this.download(n); continue; }
      // beide Seiten geändert: Der Server entscheidet, ob es wirklich ein anderes Gerät war (sent), sonst fragt conflict()
      await this.upload(n, local);
    }
  },
  async download(n) {
    const r = await this.api('GET', '/save?slot=' + n);
    if (r.status !== 200 || !r.data || !r.data.save) return false;
    const s = r.data.save;
    let info = null; try { info = s.info ? JSON.parse(s.info) : null; } catch (e) { info = null; }
    Slots.write(n, s.data, info || undefined);
    this.setSlot(n, { rev: s.rev, dirty: false, at: s.updated_at, del: false, sent: [] });
    return true;
  },
  // nach jedem lokalen Speichern: kurz warten, dann hochladen. fresh: neuer Spielstand auf dem Platz (ersetzt den alten)
  queue(n, fresh) {
    n = n || Game.slot || 1;
    this.setSlot(n, { dirty: true, del: false, ...(fresh ? { fresh: true } : {}) });
    if (!this.user) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 2500);
  },
  // Platz löschen: lokal sofort, auf dem Server beim nächsten Kontakt
  removeSlot(n) {
    const lm = this.slotMeta(n);
    Slots.remove(n);
    if (lm.rev) this.setSlot(n, { del: true, dirty: false }); else this.setSlot(n, null);
    if (Slots.cur === n) Slots.cur = Slots.latest() || 1;
    this.flush();
  },
  async flush() {
    if (!this.user) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try {
      for (const n of Slots.all()) {
        const lm = this.slotMeta(n);
        if (lm.del) await this.deleteRemote(n);
        else if (lm.dirty && Slots.data(n)) await this.upload(n, Slots.data(n));
      }
    } catch (e) { /* offline: bleibt vorgemerkt */ }
    this.busy = false;
    if (this.again) { this.again = false; this.flush(); }
  },
  async deleteRemote(n, s) {
    const lm = this.slotMeta(n);
    try {
      const r = await this.api('DELETE', '/save?slot=' + n + (lm.rev ? '&base=' + lm.rev : ''), {});
      if (r.status !== 200) return;
      // nicht gelöscht, weil ein anderes Gerät inzwischen neuer gespeichert hat: diesen Stand behalten
      if (!r.data.deleted && s && s.rev !== lm.rev) { this.setSlot(n, { del: false, rev: null }); await this.download(n); return; }
      this.setSlot(n, null);
    } catch (e) { /* offline: bleibt vorgemerkt */ }
  },
  // Prüfsumme eines Spielstands; ohne sichere Verbindung (nur beim Entwickeln) gibt es sie nicht
  async hash(str) {
    try { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))), (b) => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return null; }
  },
  async upload(n, data, force) {
    try {
      // sent: was dieses Gerät zuletzt hochgeladen hat. Geht nur die Antwort verloren (App geschlossen, Funkloch), hat der
      // Server gespeichert, das Gerät kennt aber die neue Revision nicht; ohne sent sähe das wie ein anderes Gerät aus.
      const h = await this.hash(data), lm = this.slotMeta(n), sent = lm.sent || [];
      if (h) this.setSlot(n, { sent: [h, ...sent.filter((x) => x !== h)].slice(0, 5) });
      const info = Slots.info(n);
      // Karriere: Bestwerte für die Hall of Fame mitschicken (der Server merkt sich je Gebiet das Maximum)
      const fame = info && info.mode === 'karriere' && info.km !== undefined ? { map: info.map || 'fantasie', km: info.km, lifts: info.lifts, guests: info.guests, rating: info.rating, money: info.money || 0 } : undefined;
      const r = await this.api('PUT', '/save', { slot: n, data, base: force || lm.fresh ? 'force' : (lm.rev ?? null), sent, version: GAME_VERSION, info: info ? JSON.stringify(info) : '', fame });
      if (r.status === 200) { this.retryMs = 0; this.setSlot(n, { rev: r.data.rev, dirty: Slots.data(n) !== data, at: r.data.updated_at, fresh: false }); }
      else if (r.status === 409) await this.conflict(n, r.data);
      else {
        console.warn('Spielstand nicht hochgeladen', r.status, r.data);
        // Server belegt (503) oder gestört: nichts wurde geschrieben, später noch einmal
        if (r.status >= 500) this.retryLater(r.data && r.data.retry);
      }
    } catch (e) { this.retryLater(); /* offline: bleibt markiert und wird später hochgeladen */ }
  },
  // Hochladen später wiederholen: Pause wächst bis 1 Minute, mit etwas Zufall, damit nicht alle Geräte zugleich
  // wiederkommen. Neue Änderungen (queue) laden weiterhin nach 2,5 s hoch.
  retryLater(sec) {
    this.retryMs = Math.min(60000, Math.max((sec || 0) * 1000, this.retryMs ? this.retryMs * 2 : 4000));
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.flush(), this.retryMs * (0.8 + Math.random() * 0.4));
  },
  // Ein anderes Gerät hat diesen Platz inzwischen neuer gespeichert
  async conflict(n, s) {
    if (this.conflictOpen) return;
    this.conflictOpen = true;
    Track.ev('technik', { art: 'konflikt' });
    const when = s.updated_at ? new Date(s.updated_at.replace(' ', 'T')).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'kürzlich';
    const takeServer = await UI.confirmDlg('Zwei Spielstände', 'Spielstand ' + n + ' (' + escapeHtml((Slots.info(n) || {}).name || '') + ') wurde auf einem anderen Gerät neuer gespeichert (' + escapeHtml(when) + '). Auf diesem Gerät gibt es aber auch Änderungen, die noch nicht auf dem Server sind.<br><br>Welchen Stand möchtest du behalten?', 'Stand vom Server', 'Dieses Gerät');
    this.conflictOpen = false;
    if (takeServer) {
      const open = Game.G && !Game.demo && Game.slot === n;
      if (await this.download(n)) { if (open) Game.load(n); else if (!(Game.G && !Game.demo)) Game.showStart(); }
    } else await this.upload(n, Slots.data(n), true);
  },
  // ---------- Nickname für die Hall of Fame ----------
  NICK_ERR: {
    laenge: 'Dein Nickname muss 3 bis 20 Zeichen lang sein.',
    zeichen: 'Erlaubt sind Buchstaben, Ziffern, Leerzeichen und . _ - (nicht am Anfang oder Ende und nicht doppelt).',
    wort: 'Dieser Nickname ist nicht erlaubt. Bitte wähle einen anderen.',
    vergeben: 'Diesen Nickname hat schon jemand. Bitte wähle einen anderen.',
    ungueltig: 'Bitte gib einen Nickname ein.',
  },
  // Wer noch keinen Nickname hat (neu angemeldet oder schon länger dabei), muss beim Öffnen einen wählen
  async ensureNick() {
    if (!this.user || this.user.nickname || this.nickOpen) return;
    while (!$('#modal').hidden) await new Promise((r) => setTimeout(r, 400)); // erst andere Fenster (z. B. Konflikt) fertig
    if (!this.user.nickname) await this.nickDlg(false);
  },
  // change: Nickname ändern (mit Abbrechen); sonst Pflicht beim ersten Mal
  nickDlg(change) {
    if (this.nickOpen) return Promise.resolve(null);
    this.nickOpen = true;
    return new Promise((res) => {
      const card = $('#modal .mcard');
      card.innerHTML = '<h2>🏷️ ' + (change ? 'Nickname ändern' : 'Wähle deinen Nickname') + '</h2>' +
        '<p>' + (change ? 'Unter diesem Namen erscheinst du in der Hall of Fame.' : 'Unter diesem Namen erscheinst du in der <b>Hall of Fame</b> – dein echter Name wird dort nicht gezeigt.') + '</p>' +
        '<p class="muted small">3–20 Zeichen: Buchstaben, Ziffern, Leerzeichen und . _ -</p>';
      const inp = el('input', 'nick-in'); inp.maxLength = 20; inp.value = this.user.nickname || ''; inp.placeholder = 'z. B. Pistenfuchs';
      inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Nickname'); inp.spellcheck = false;
      const err = el('p', 'negt small nick-err'); err.hidden = true;
      card.append(inp, err);
      const row = el('div', 'btnrow');
      const done = (v) => { this.nickOpen = false; $('#modal').hidden = true; res(v); };
      if (change) row.appendChild(btn('Abbrechen', () => done(null)));
      const ok = btn(change ? 'Speichern' : 'Los geht\'s', async () => {
        const v = inp.value.trim();
        if (v.length < 3) { err.textContent = this.NICK_ERR.laenge; err.hidden = false; inp.focus(); return; }
        ok.disabled = true;
        let r = null;
        try { r = await this.api('PUT', '/nickname', { nickname: v }); } catch (e) { r = null; }
        ok.disabled = false;
        if (r && r.status === 200 && r.data && r.data.ok) {
          this.user.nickname = r.data.nickname; Game.showUser();
          UI.toast('🏷️ Du heißt in der Hall of Fame jetzt <b>' + escapeHtml(r.data.nickname) + '</b>.', 'good');
          done(r.data.nickname); return;
        }
        err.textContent = r && r.data && this.NICK_ERR[r.data.error] ? this.NICK_ERR[r.data.error] : 'Das hat nicht geklappt – bist du online? Bitte versuche es noch einmal.';
        err.hidden = false; inp.focus();
      }, 'primary');
      row.appendChild(ok);
      card.appendChild(row);
      inp.onkeydown = (e) => { if (e.key === 'Enter') ok.click(); };
      inp.oninput = () => { err.hidden = true; };
      $('#modal').hidden = false;
      setTimeout(() => inp.focus(), 50);
    });
  },
  logout() {
    Game.save();
    const go = () => { location.href = '/logout'; };
    if (this.dirtyAny()) this.flush().finally(go); else go();
  },
};

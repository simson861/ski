'use strict';
// Spielstand auf dem Server (angemeldet mit Google). Der Browser-Speicher bleibt die Grundlage (offline spielbar),
// der Server bekommt jede Speicherung kurz danach. Über die Revision erkennt der Server, wenn ein anderes Gerät
// inzwischen neuer gespeichert hat.

const Cloud = {
  META_KEY: 'pistengaudi-cloud', user: null, online: false, timer: null, busy: false, again: false, conflictOpen: false,
  meta() { try { return JSON.parse(Store.get(this.META_KEY) || '{}'); } catch (e) { return {}; } },
  setMeta(m) { Store.set(this.META_KEY, JSON.stringify(m)); },
  async api(method, path, body) {
    const r = await fetch('/api' + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body !== undefined ? { 'Content-Type': 'application/json', 'X-Pistengaudi': '1' } : { 'X-Pistengaudi': '1' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) { this.toLogin(); throw new Error('login'); }
    let data = null; try { data = await r.json(); } catch (e) { /* leer */ }
    return { status: r.status, data };
  },
  toLogin() { if (navigator.onLine !== false) location.href = '/login'; },

  // Beim Start: angemeldet? Danach Spielstände abgleichen. Ohne Netz läuft alles lokal weiter.
  async init() {
    try {
      const r = await this.api('GET', '/me');
      if (r.status !== 200 || !r.data) return false;
      this.user = r.data.user; this.online = true;
    } catch (e) { this.online = false; return false; }
    // Gehört der lokale Spielstand einem anderen Konto? Dann zur Sicherheit beiseitelegen.
    const m = this.meta();
    if (m.uid && m.uid !== this.user.id) {
      const old = Store.get(SAVE_KEY);
      if (old) Store.set(SAVE_KEY + '-konto-' + m.uid, old);
      Store.del(SAVE_KEY); this.setMeta({ uid: this.user.id });
    } else if (!m.uid) this.setMeta({ ...m, uid: this.user.id });
    await this.pull();
    window.addEventListener('online', () => this.flush());
    return true;
  },
  // Server-Stand holen, wenn er neuer ist; ungespeicherte lokale Änderungen hochladen
  async pull() {
    const m = this.meta(), local = Store.get(SAVE_KEY);
    let srv;
    try { srv = await this.api('GET', '/save?meta=1'); } catch (e) { return; }
    const s = srv.status === 200 && srv.data && srv.data.save;
    if (!s) { if (local) await this.upload(local); return; }
    if (s.rev === m.rev) { if (m.dirty && local) await this.upload(local); return; }
    if (!local || !m.dirty) { await this.download(); return; }
    await this.conflict(s);
  },
  async download() {
    const r = await this.api('GET', '/save');
    if (r.status !== 200 || !r.data || !r.data.save) return false;
    Store.set(SAVE_KEY, r.data.save.data);
    this.setMeta({ uid: this.user.id, rev: r.data.save.rev, dirty: false, at: r.data.save.updated_at });
    return true;
  },
  // nach jedem lokalen Speichern: kurz warten, dann hochladen
  queue() {
    if (!this.user) return;
    const m = this.meta(); m.dirty = true; this.setMeta(m);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 2500);
  },
  async flush() {
    if (!this.user) return;
    const m = this.meta(), local = Store.get(SAVE_KEY);
    if (!m.dirty || !local) return;
    await this.upload(local);
  },
  async upload(data, force) {
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try {
      const m = this.meta();
      const r = await this.api('PUT', '/save', { data, base: force ? 'force' : (m.rev ?? null), version: GAME_VERSION });
      if (r.status === 200) this.setMeta({ uid: this.user.id, rev: r.data.rev, dirty: Store.get(SAVE_KEY) !== data, at: r.data.updated_at });
      else if (r.status === 409) await this.conflict(r.data);
      else console.warn('Spielstand nicht hochgeladen', r.status, r.data);
    } catch (e) { /* offline: bleibt markiert und wird später hochgeladen */ }
    this.busy = false;
    if (this.again) { this.again = false; this.flush(); }
  },
  // Ein anderes Gerät hat inzwischen neuer gespeichert
  async conflict(s) {
    if (this.conflictOpen) return;
    this.conflictOpen = true;
    const when = s.updated_at ? new Date(s.updated_at.replace(' ', 'T')).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'kürzlich';
    const takeServer = await UI.confirmDlg('Zwei Spielstände', 'Auf einem anderen Gerät wurde dein Spiel neuer gespeichert (' + escapeHtml(when) + '). Auf diesem Gerät gibt es aber auch Änderungen, die noch nicht auf dem Server sind.<br><br>Welchen Spielstand möchtest du behalten?', 'Stand vom Server', 'Dieses Gerät');
    this.conflictOpen = false;
    if (takeServer) {
      const had = Game.G && !Game.demo;
      if (await this.download()) { if (had) Game.load(); else Game.showStart(); }
    } else await this.upload(Store.get(SAVE_KEY), true);
  },
  logout() {
    Game.save();
    const go = () => { location.href = '/logout'; };
    if (this.meta().dirty) this.flush().finally(go); else go();
  },
};

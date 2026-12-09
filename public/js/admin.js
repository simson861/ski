'use strict';
// Admin-Bereich (nur für Konten aus ADMIN_EMAILS): alle Benutzer mit vollem Namen, E-Mail, Nickname, Aktivität und
// Spielständen; Benutzer sperren und entsperren; Spielstände im Ansehen-Modus öffnen (nur lesen, nichts wird gespeichert).

const Admin = {
  users: [], filter: 'all', q: '',
  // Datum „08.12.2026“ bzw. mit Uhrzeit; Server liefert „2026-12-08 14:03:00“ (UTC)
  date(s, time) {
    if (!s) return '–';
    const d = new Date(s.replace(' ', 'T') + 'Z');
    return isNaN(d) ? s : d.toLocaleString('de-DE', time ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'medium' });
  },
  ago(s) {
    if (!s) return 'nie';
    const days = Math.floor((Date.now() - new Date(s.replace(' ', 'T') + 'Z')) / 86400000);
    return days <= 0 ? 'heute' : days === 1 ? 'gestern' : 'vor ' + days + ' Tagen';
  },
  daysSince(s) { return s ? (Date.now() - new Date(s.replace(' ', 'T') + 'Z')) / 86400000 : Infinity; },

  async open() {
    if (!Cloud.user || !Cloud.user.admin) return;
    let p = $('#admin');
    if (!p) {
      p = el('div', '', '<div class="adm-head"><h2>🛡️ Admin</h2><button class="close" aria-label="Schließen">' + ICON('close') + '</button></div><div class="adm-body"></div>');
      p.id = 'admin'; document.body.appendChild(p);
      p.querySelector('.close').onclick = () => this.close();
    }
    p.hidden = false;
    p.querySelector('.adm-body').innerHTML = '<p class="muted">Wird geladen …</p>';
    await this.load();
  },
  close() { const p = $('#admin'); if (p) p.hidden = true; },
  async load() {
    let r = null;
    try { r = await Cloud.api('GET', '/admin/users'); } catch (e) { r = null; }
    const body = $('#admin .adm-body');
    if (!r || r.status !== 200) { body.innerHTML = '<p class="negt">Die Benutzerliste konnte nicht geladen werden' + (r && r.status === 403 ? ' (kein Admin-Zugang).' : '. Bist du online?') + '</p>'; return; }
    this.users = r.data.users || [];
    this.render();
  },
  render() {
    const body = $('#admin .adm-body'), U = this.users;
    const act = (n) => U.filter((u) => this.daysSince(u.last_active) <= n).length;
    const saves = U.reduce((s, u) => s + u.slots.length, 0);
    body.innerHTML = '<div class="kpis adm-kpis">' +
      [['Benutzer', U.length], ['Aktiv (7 Tage)', act(7)], ['Aktiv (30 Tage)', act(30)], ['Spielstände', saves], ['Gesperrt', U.filter((u) => u.blocked).length]]
        .map(([k, v]) => '<div class="kpi"><span>' + k + '</span><b>' + fmtNum(v) + '</b></div>').join('') + '</div>';
    // Suche und Filter
    const bar = el('div', 'adm-bar');
    const inp = el('input'); inp.type = 'search'; inp.placeholder = 'Name, E-Mail oder Nickname suchen'; inp.value = this.q;
    inp.oninput = () => { this.q = inp.value; this.renderList(); };
    const tabs = el('div', 'tabs');
    for (const [k, n] of [['all', 'Alle'], ['active', 'Aktiv (30 T.)'], ['blocked', 'Gesperrt'], ['admin', 'Admins']]) {
      const b = el('button', this.filter === k ? 'on' : '', n); b.onclick = () => { this.filter = k; this.render(); }; tabs.appendChild(b);
    }
    bar.append(inp, tabs);
    body.appendChild(bar);
    body.appendChild(el('div', 'adm-list'));
    this.renderList();
  },
  renderList() {
    const list = $('#admin .adm-list'); list.innerHTML = '';
    const q = this.q.trim().toLowerCase();
    const shown = this.users.filter((u) => (this.filter === 'all' || (this.filter === 'active' && this.daysSince(u.last_active) <= 30) || (this.filter === 'blocked' && u.blocked) || (this.filter === 'admin' && u.admin)) &&
      (!q || [u.name, u.email, u.nickname].some((s) => s && s.toLowerCase().includes(q))));
    if (!shown.length) { list.innerHTML = '<p class="muted">Keine passenden Benutzer.</p>'; return; }
    for (const u of shown) list.appendChild(this.card(u));
  },
  card(u) {
    const c = el('section', 'box adm-user' + (u.blocked ? ' blocked' : ''));
    const fresh = this.daysSince(u.last_active);
    const dot = fresh <= 1 ? '🟢' : fresh <= 7 ? '🟡' : fresh <= 30 ? '🟠' : '⚪';
    c.innerHTML = '<div class="adm-top"><b>' + dot + ' ' + escapeHtml(u.name || '(ohne Namen)') + '</b>' +
      (u.admin ? ' <span class="tag ok">Admin</span>' : '') + (u.blocked ? ' <span class="tag bad">Gesperrt</span>' : '') + '</div>' +
      '<div class="muted small">' + escapeHtml(u.email) + ' · Nickname: <b>' + escapeHtml(u.nickname || '–') + '</b> · #' + u.id + '</div>' +
      '<div class="muted small">Dabei seit ' + this.date(u.created_at) + ' · zuletzt angemeldet ' + this.ago(u.last_login_at) + ' · zuletzt gespeichert ' + this.ago(u.last_save_at) + (u.fame ? ' · 🏆 ' + u.fame + ' Gebiet(e) in der Hall of Fame' : '') + '</div>' +
      (u.blocked ? '<p class="negt small">🚫 Gesperrt am ' + this.date(u.blocked.at, true) + (u.blocked.reason ? ': ' + escapeHtml(u.blocked.reason) : '') + '</p>' : '');
    // Spielstände
    if (u.slots.length) {
      const t = el('div', 'adm-slots');
      for (const s of u.slots) {
        const i = s.info || {};
        const row = el('div', 'adm-slot', '<span><b>Platz ' + s.slot + '</b> · ' + (i.mode === 'sandbox' ? 'Freies Bauen' : 'Karriere') + ' · ' + escapeHtml(i.name || Slots.mapName(i.map)) +
          (i.year ? ' · ' + (i.season === 'summer' ? 'Sommer' : 'Winter') + ' ' + i.year + ', Tag ' + (i.day || 1) : '') +
          (i.mode !== 'sandbox' && i.money !== null && i.money !== undefined ? ' · ' + fmtMoney(i.money) : '') +
          (i.km !== undefined ? ' · ' + String(i.km).replace('.', ',') + ' km' : '') + (i.lifts !== undefined ? ' · ' + i.lifts + ' Lifte' : '') +
          '<br><small class="muted">gespeichert ' + this.date(s.updated_at, true) + ' · ' + Math.round(s.size / 1024) + ' KB · Version ' + escapeHtml(s.version || '?') + '</small></span>');
        row.appendChild(btn('👀', () => this.view(u, s), 'sec')).title = 'Spielstand ansehen (nur lesen)';
        t.appendChild(row);
      }
      c.appendChild(t);
    } else c.appendChild(el('p', 'muted small', 'Keine Spielstände auf dem Server.'));
    // Sperren / Entsperren (nicht für Admins)
    if (!u.admin) {
      const r = el('div', 'btnrow');
      r.appendChild(u.blocked ? btn('✅ Entsperren', () => this.block(u, false), 'primary') : btn('🚫 Sperren', () => this.block(u, true), 'danger'));
      c.appendChild(r);
    }
    return c;
  },
  async block(u, on) {
    let reason = '';
    if (on) {
      reason = await UI.ask('Grund für die Sperre von ' + (u.name || u.email) + ' (optional)', '');
      if (reason === null) return;
      if (!(await UI.confirmDlg('🚫 Benutzer sperren', '<b>' + escapeHtml(u.name || u.email) + '</b> wird sofort abgemeldet, kann sich nicht mehr anmelden und verschwindet aus der Hall of Fame. Die Spielstände bleiben erhalten.', '🚫 Sperren'))) return;
    }
    let r = null;
    try { r = await Cloud.api('PUT', '/admin/block', { user: u.id, blocked: on, reason }); } catch (e) { r = null; }
    if (!r || r.status !== 200) { UI.toast(r && r.data && r.data.error === 'admin' ? 'Admins können nicht gesperrt werden.' : 'Das hat nicht geklappt.', 'warn'); return; }
    u.blocked = r.data.blocked || null;
    UI.toast(on ? '🚫 ' + escapeHtml(u.name || u.email) + ' ist gesperrt.' : '✅ ' + escapeHtml(u.name || u.email) + ' ist entsperrt.', on ? 'warn' : 'good');
    this.render();
  },
  // Spielstand im Ansehen-Modus öffnen (wie die Hall of Fame: nur lesen, nichts wird gespeichert)
  async view(u, s) {
    let r = null;
    try { r = await Cloud.api('GET', '/admin/save?user=' + u.id + '&slot=' + s.slot); } catch (e) { r = null; }
    if (!r || r.status !== 200 || !r.data.save) { UI.toast('Der Spielstand konnte nicht geladen werden.', 'warn'); return; }
    this.close();
    $('#modal').hidden = true;
    if (Game.G && !Game.demo && !Game.viewing) Game.save(); // eigenes Spiel vorher sichern
    UI.cancelTool(); UI.closeSheet();
    const info = s.info || {};
    Game.loadString(r.data.save.data, { name: (u.name || u.email) + ' · Platz ' + s.slot, map: info.map || null, admin: true });
  },
};

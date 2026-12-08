'use strict';
// Geführter Einstieg

const TUT_STEPS = [
  { text: (G) => '👋 <b>Willkommen in ' + (CURMAP ? escapeHtml(CURMAP.town.name) : 'deinem Skigebiet') + '!</b><br>Ein Finger verschiebt die Karte, zwei Finger zoomen, drehen und kippen. Vorne liegt das Dorf, dahinter der Berg.' + (G.lifts.some((l) => l.feeder) ? ' Die <b>Talbahnen</b> aus dem Ort fahren schon – oben baust du dein Skigebiet.' : ''), btn: 'Los geht\'s' },
  { text: '🚡 Gäste brauchen zuerst einen <b>Lift</b>. Öffne <b>Lifte</b> und wähle den <b>Sessellift</b>.', hl: '#toolbar .tb[data-cat=lift]', done: () => UI.tool && UI.tool.kind === 'lift' },
  { text: (G) => G.lifts.some((l) => l.feeder) ? '👆 Setze den Finger in die Nähe einer <b>Bergstation der Talbahn</b> und ziehe den Hang hinauf. Dort entsteht die Bergstation.' : '👆 Setze den Finger in den <b>grünen Talboden</b> und ziehe den Hang hinauf. Dort entsteht die Bergstation.', done: () => UI.tool && UI.tool.kind === 'lift' && UI.tool.plan && UI.tool.plan.ok },
  { text: '✅ Prima! Mit den runden Punkten kannst du Tal- und Bergstation noch verschieben. Tippe dann auf <b>✓ Bauen</b>.', hl: '#hint .ok', done: (G) => G.lifts.some((l) => !l.feeder) },
  { text: '⛷️ Jetzt eine <b>Piste</b>: Öffne <b>Wege</b> und wähle <b>Piste</b>.', hl: '#toolbar .tb[data-cat=path]', done: () => UI.tool && UI.tool.kind === 'path' },
  { text: (G) => '📍 Tippe den ersten Punkt an die <b>Bergstation</b> (grüner Kreis), dann weitere Punkte den Hang hinunter bis ' + (G.lifts.some((l) => l.feeder) ? 'zur <b>Talstation deines Lifts</b>' : 'ins <b>Tal</b>') + '. Punkte docken an Liften und Pisten an. Je flacher, desto leichter (blau).', done: () => UI.tool && UI.tool.kind === 'path' && UI.tool.plan && UI.tool.plan.ok },
  { text: '🎨 Die Punkte lassen sich verschieben, und unten stellst du die Breite ein. Dann <b>✓ Bauen</b>.', hl: '#hint .ok', done: (G) => G.paths.some((p) => p.type === 'piste') },
  { text: '🍲 Hungrige Gäste brauchen eine <b>Hütte</b>. Öffne <b>Gebäude</b> → Gastro → <b>Skihütte</b> und setze sie direkt <b>neben</b> die Piste.', hl: '#toolbar .tb[data-cat=build]', done: (G) => G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro') },
  { text: '▶ Starte die Zeit! Die Gäste kommen ins Tal. <b>Tippe einen Skifahrer an</b>, um zu sehen, was er denkt.', hl: '#b-play', done: (G) => Tutorial.flags.guest },
  { text: '📊 Unter <b>☰</b> findest du Attraktivität, Finanzen, Events und Ziele. Mit <b>Land</b> kaufst du neue Hänge dazu. Viel Spaß mit deinem Skigebiet!', hl: '#b-menu', btn: 'Fertig' },
];

const Tutorial = {
  flags: {},
  start(G, restart) {
    if (restart) G.tutorial = 0;
    this.flags = {};
    this.show(G);
  },
  flag(k) { this.flags[k] = true; },
  check(G) {
    if (!G || G.tutorial < 0 || G.tutorial === undefined || Game.demo) { $('#tut').hidden = true; return; }
    const s = TUT_STEPS[G.tutorial];
    if (!s) { G.tutorial = -1; $('#tut').hidden = true; return; }
    if (s.done && s.done(G)) { G.tutorial++; this.show(G); }
    else if ($('#tut').hidden) this.show(G);
  },
  show(G) {
    document.querySelectorAll('.tut-hl').forEach((e) => e.classList.remove('tut-hl'));
    const s = TUT_STEPS[G.tutorial];
    const box = $('#tut');
    if (!s) { box.hidden = true; G.tutorial = -1; return; }
    box.innerHTML = '<div class="tut-step">' + (G.tutorial + 1) + '/' + TUT_STEPS.length + '</div><div>' + (typeof s.text === 'function' ? s.text(G) : s.text) + '</div>';
    const row = el('div', 'btnrow');
    if (s.btn) row.appendChild(btn(s.btn, () => { G.tutorial++; this.show(G); }, 'primary'));
    row.appendChild(btn('Überspringen', () => { G.tutorial = -1; box.hidden = true; document.querySelectorAll('.tut-hl').forEach((e) => e.classList.remove('tut-hl')); }));
    box.appendChild(row);
    box.hidden = false;
    if (s.hl) { const e = $(s.hl); if (e) e.classList.add('tut-hl'); }
  },
};

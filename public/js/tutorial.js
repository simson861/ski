'use strict';
// Geführter Einstieg

// Karriere, erster eigener Lift: Bleibt nach dem Bau genug für die erste Piste, eine Skihütte und ein paar Tage Betrieb?
// Sonst { text } (Spielauswertung: Wer alles in den Lift steckt, steht danach ohne Piste da und verdient nichts)
function firstLiftTight(G, p) {
  if (!G || isSandbox(G) || !p || !p.ok || G.lifts.some((l) => !l.feeder) || G.paths.some((q) => q.type === 'piste')) return null;
  const d = LIFTS[p.type], op = (p.sections || [p]).reduce((s, r) => s + d.op + d.opM * r.len + (LIFT_STAFF[p.type] || 0), 0);
  const need = Math.ceil((p.len * 1.3 * PATHS.piste.defW * PATHS.piste.perM2 + BUILDINGS.huette.cost + 5 * op) / 5000) * 5000, rest = G.money - p.cost;
  if (rest >= need) return null;
  return { text: (rest < 0 ? 'Für diesen Lift reicht dein Geld nicht.' : 'Danach bleiben dir nur <b>' + fmtMoney(rest) + '</b>. Für die erste Piste, eine Skihütte und die ersten Betriebstage brauchst du noch etwa <b>' + fmtMoney(need) + '</b>.')
    + ' Nimm eine günstigere Bahn oder eine kürzere Strecke' + (rest < 0 ? '.' : ' – oder leih dir Geld (☰ → Finanzen).') };
}

const TUT_STEPS = [
  { text: (G) => '👋 <b>Willkommen in ' + (CURMAP ? escapeHtml(CURMAP.town.name) : 'deinem Skigebiet') + '!</b><br>' + (UI.isTouch() ? 'Ein Finger verschiebt die Karte, zwei Finger zoomen und drehen, zwei Finger <b>parallel hoch/runter</b> kippen. Doppeltippen zoomt hinein, Zwei-Finger-Tipp heraus.' : 'Links ziehen verschiebt die Karte, das Mausrad zoomt, rechts ziehen dreht und kippt.') + ' Vorne liegt das Dorf, dahinter der Berg.' + (G.lifts.some((l) => l.feeder) ? ' Die <b>Talbahnen</b> aus dem Ort fahren schon – oben baust du dein Skigebiet.' : ''), btn: 'Los geht\'s' },
  { text: '🚡 Gäste brauchen zuerst einen <b>Lift</b>. Öffne <b>Lifte</b> und wähle den <b>Sessellift</b>.', hl: '#toolbar .tb[data-cat=lift]', done: () => UI.tool && UI.tool.kind === 'lift' },
  { text: (G) => {
    const at = G.lifts.some((l) => l.feeder) ? 'in die Nähe einer <b>Bergstation der Talbahn</b>' : 'in den <b>grünen Talboden</b>';
    return UI.isTouch() ? '👆 Tippe ' + at + ' – dort entsteht die Talstation. Dann tippe weiter oben am Hang für die <b>Bergstation</b>. (Ziehen verschiebt die Karte.)'
      : '👆 Setze die Maus ' + at + ' und ziehe den Hang hinauf. Dort entsteht die Bergstation.';
  }, done: () => UI.tool && UI.tool.kind === 'lift' && UI.tool.plan && UI.tool.plan.ok },
  // live: Text folgt dem Plan, solange er verschoben wird (Tutorial.check)
  { text: (G) => {
    const k = firstLiftTight(G, UI.tool && UI.tool.kind === 'lift' && UI.tool.plan);
    return k ? '💰 <b>Moment, das wird knapp!</b> ' + k.text : '✅ Prima! Mit den runden Punkten kannst du Tal- und Bergstation noch verschieben. Tippe dann auf <b>✓ Bauen</b>.';
  }, live: true, hl: '#hint .ok', done: (G) => G.lifts.some((l) => !l.feeder) },
  { text: '⛷️ Jetzt eine <b>Piste</b>: Öffne <b>Wege</b> und wähle <b>Piste</b>.', hl: '#toolbar .tb[data-cat=path]', done: () => UI.tool && UI.tool.kind === 'path' },
  { text: (G) => '📍 Tippe den ersten Punkt an die <b>Bergstation</b> (grüner Kreis), dann weitere Punkte den Hang hinunter bis ' + (G.lifts.some((l) => l.feeder) ? 'zur <b>Talstation deines Lifts</b>' : 'ins <b>Tal</b>') + '. Punkte docken an Liften und Pisten an. Je flacher, desto leichter (blau).', done: () => UI.tool && UI.tool.kind === 'path' && UI.tool.plan && UI.tool.plan.ok },
  { text: '🎨 Die Punkte lassen sich verschieben, und unten stellst du die Breite ein. Dann <b>✓ Bauen</b>.', hl: '#hint .ok', done: (G) => G.paths.some((p) => p.type === 'piste') },
  { text: '🍲 Hungrige Gäste brauchen eine <b>Hütte</b>. Öffne <b>Gebäude</b> → Gastro → <b>Skihütte</b> und setze sie direkt <b>neben</b> die Piste (sonst kommt kein Gast vorbei). Die Farben zeigen, wo Gästen ein freier Tisch fehlt: Rote Strecken werden grün, wenn die Hütte sie versorgt.', hl: '#toolbar .tb[data-cat=build]', done: (G) => G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro') },
  { text: '▶ Starte die Zeit! Die Gäste kommen ins Tal. <b>Tippe einen Skifahrer an</b>, um zu sehen, was er denkt.', hl: '#b-play', done: (G) => Tutorial.flags.guest },
  { text: '🎯 Hier oben stehen deine <b>Aufgaben</b>. Schorsch sagt dir, was als Nächstes kommt – und hier holst du deine Prämien ab. Finanzen, Events und mehr findest du unter <b>☰</b>. Viel Spaß mit deinem Skigebiet!', hl: '#h-goal', btn: 'Fertig' },
];

// Starthilfe im freien Bauen: nur das Nötigste (Lift, Piste, wie es weitergeht). Jeder Schritt nennt den ganzen Ablauf und
// wartet nur auf das Ergebnis, damit der Text auch noch stimmt, wenn man das Werkzeug zwischendurch schließt.
const SANDBOX_STEPS = [
  { text: (G) => '👋 <b>Freies Bauen:</b> Geld spielt keine Rolle, das ganze Gebiet gehört dir. Zuerst ein <b>Lift</b>: Öffne <b>Lifte</b>, wähle den <b>Sessellift</b> und ' + (UI.isTouch() ? 'tippe ' : 'klicke ')
    + (G.lifts.some((l) => l.feeder) ? 'in die Nähe einer <b>Bergstation der Talbahn</b>' : 'in den <b>grünen Talboden</b>') + ', dann weiter oben am Hang. Zum Schluss <b>✓ Bauen</b>.',
  hl: '#toolbar .tb[data-cat=lift]', done: (G) => G.lifts.some((l) => !l.feeder) },
  { text: () => '⛷️ Jetzt eine <b>Piste</b>: Öffne <b>Wege</b> und wähle <b>Piste</b>. Fang oben an der <b>Bergstation</b> an und ' + (UI.isTouch() ? 'tippe' : 'klicke') + ' Punkt für Punkt den Hang <b>hinunter</b> bis zur Talstation. Dann <b>✓ Bauen</b>.',
    hl: '#toolbar .tb[data-cat=path]', done: (G) => G.paths.some((p) => p.type === 'piste') },
  { text: '🎉 Geschafft – die ersten Gäste können fahren! Als Nächstes freuen sie sich über eine <b>Skihütte</b> direkt neben der Piste (<b>Gebäude</b> → Gastro). Danach baust du, was dir gefällt.', hl: '#toolbar .tb[data-cat=build]', btn: 'Fertig' },
];
const tutSteps = (G) => (isSandbox(G) ? SANDBOX_STEPS : TUT_STEPS);

const Tutorial = {
  flags: {}, txt: '',
  start(G, restart) {
    if (restart) G.tutorial = 0;
    this.flags = {};
    this.show(G);
  },
  flag(k) { this.flags[k] = true; },
  check(G) {
    if (!G || G.tutorial < 0 || G.tutorial === undefined || Game.demo) { $('#tut').hidden = true; return; }
    const s = tutSteps(G)[G.tutorial];
    if (!s) { G.tutorial = -1; $('#tut').hidden = true; return; }
    if (s.done && s.done(G)) { G.tutorial++; this.show(G); }
    else if ($('#tut').hidden || (s.live && s.text(G) !== this.txt)) this.show(G);
  },
  show(G) {
    document.querySelectorAll('.tut-hl').forEach((e) => e.classList.remove('tut-hl'));
    Track.tut(G);
    const steps = tutSteps(G), s = steps[G.tutorial];
    const box = $('#tut');
    if (!s) { box.hidden = true; G.tutorial = -1; return; }
    this.txt = typeof s.text === 'function' ? s.text(G) : s.text;
    box.innerHTML = '<img class="tut-fig" src="img/schorsch.svg" alt="Schorsch"><div class="tut-step">' + (G.tutorial + 1) + '/' + steps.length + '</div><div>' + this.txt + '</div>';
    const row = el('div', 'btnrow');
    if (s.btn) row.appendChild(btn(s.btn, () => { G.tutorial++; this.show(G); }, 'primary'));
    row.appendChild(btn('Überspringen', () => { Track.tut(G, true); G.tutorial = -1; box.hidden = true; document.querySelectorAll('.tut-hl').forEach((e) => e.classList.remove('tut-hl')); }));
    box.appendChild(row);
    box.hidden = false;
    document.documentElement.style.setProperty('--tuth', box.offsetHeight + 'px'); // Meldungen erscheinen darunter
    if (s.hl) { const e = $(s.hl); if (e) e.classList.add('tut-hl'); }
  },
};

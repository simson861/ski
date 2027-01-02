'use strict';
// Rechenzeit sparen beim Fahren mit Skidoo und Quad, ohne dass am Bild etwas fehlt (seit 3.37.0):
// Verdecktes weglassen (verdeckt…), nur am PC: Auf Augenhöhe steht im Ort fast alles hinter den vordersten Häusern und Hecken, gezeichnet wurde es
// trotzdem. Die Grafikkarte zählt, ob vom etwas vergrößerten Quader um ein Netz auch nur ein Bildpunkt zu sehen wäre (Occlusion Query). Die
// Antwort kommt ein, zwei Bilder später. Zweimal nichts: Das Netz fällt aus dem Bild, bis sein Quader wieder auftaucht. Es wirft weiter Schatten
// Gemessen und verworfen: Schattenkarte in Scheiben über mehrere Bilder (+12 ms), Zeichnen von vorn nach hinten (kein Gewinn), Kleinteile und
// Begleitbäume bei Tempo weglassen (0,2 ms). Die Schattenkarte jedes zweite Bild steht in S3.shadowTick
const SPAR = {
  an: { weg: true }, // zum Vergleichen abschaltbar
  sicht: 12, zu: 6,   // ein sichtbares Netz wird jedes wievielte Bild geprüft, ein weggelassenes jedes wievielte (jede Frage kostet: 600 im Bild waren 4 ms)
  rand: 1.2,          // Meter, um die der Quader größer ist als das Netz, dazu …
  vor: 8,             // … der Weg der Kamera in so vielen Bildern (so alt kann eine Antwort sein)
  dreh: 0.0006,       // so viel (Bogenmaß je Bild) darf sich die Kamera drehen, damit auch Netze am Bildrand wegfallen dürfen
  minTri: 600,        // kleinere Netze lohnen die Prüfung nicht
};
Object.assign(S3, {
  spartAn() { return !!(this.ride && this.ride.kfz) && !this.photo && !Bench.on; },

  // ---------- Verdecktes weglassen ----------
  verdecktStoff() {
    if (this._vdM) return this._vdM;
    return (this._vdM = new THREE.ShaderMaterial({ uniforms: { uAb: { value: new THREE.Vector3() }, uBis: { value: new THREE.Vector3() } }, side: THREE.DoubleSide, colorWrite: false, depthWrite: false,
      vertexShader: 'uniform vec3 uAb, uBis; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(mix(uAb, uBis, position), 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }));
  },
  verdecktInit() {
    const m = this.verdecktStoff(), g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const me = new THREE.Mesh(g, m); me.renderOrder = 0.5; me.frustumCulled = false; me.visible = false; // nach allem Undurchsichtigen, vor dem Panorama
    me.onAfterRender = () => this.verdecktFragen(me);
    return (this.verdeckt = { me, L: [], n: 0, neu: 0, cam: new THREE.Vector3(), weg: 0, fr: new THREE.Frustum(), pm: new THREE.Matrix4(), q: [], ver: 0 });
  },
  // Quader eines Netzes in Weltmaßen: [x0, y0, z0, x1, y1, z1]
  verdecktBox(o) {
    // eben erst eingehängte Netze haben noch keine Weltmatrix, deshalb wird sie hier gerechnet
    const g = o.geometry, b = new THREE.Box3(); if (!g.boundingBox) g.computeBoundingBox();
    if (o.isInstancedMesh) { const M = new THREE.Matrix4(), t = new THREE.Box3(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); b.union(t.copy(g.boundingBox).applyMatrix4(M)); } } else b.copy(g.boundingBox);
    o.updateWorldMatrix(true, false); b.applyMatrix4(o.matrixWorld); return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
  },
  // Netze sammeln, die infrage kommen: stehende, einzeln gezeichnete Netze und die nahen Bäume
  verdecktSammeln(V) {
    const L = [], fz = Fahrt.k && Fahrt.k.grp, geh = (o, baum) => {
      if (o === fz || o.userData.bewegt) return;
      if (o.isMesh && o.frustumCulled && (!o.isInstancedMesh || baum)) {
        const g = o.geometry, s = (o.isInstancedMesh && o.boundingSphere) || g.boundingSphere, n = (g.index || g.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1);
        if (s && n >= SPAR.minTri) { let e = o._vd; if (!e || e.g !== g) e = o._vd = { o, g, b: this.verdecktBox(o), I: o.instanceMatrix, ver: o.instanceMatrix ? o.instanceMatrix.version : 0, zahl: o.count, lage: o.matrixWorld.clone(), q: e ? e.q : null, offen: false, null: 0, weg: false, nr: L.length }; if (Number.isFinite(e.b[0] + e.b[3] + e.b[1] + e.b[4] + e.b[2] + e.b[5])) L.push(e); }
      }
      for (const c of o.children) geh(c, baum || o === this.treeGroup);
    };
    for (const c of this.root.children) if (c._an !== false) geh(c, c === this.treeGroup);
    const da = new Set(L); for (const e of V.L) if (!da.has(e)) { e.weg = false; if (e.q) V.q.push(e.q); e.q = null; e.offen = false; if (e.o._vd === e) e.o._vd = null; }
    V.L = L;
  },
  // abgestiegen: alles wieder zeigen und vergessen
  verdecktAus() { const V = this.verdeckt, gl = this.renderer.getContext(); for (const e of V.L) { e.weg = false; if (e.q) gl.deleteQuery(e.q); if (e.o._vd === e) e.o._vd = null; } for (const q of V.q) gl.deleteQuery(q); V.L = []; V.q = []; V.frage = []; V.me.visible = false; V.weg = 0; V.neu = 0; },
  // je Bild vor dem Zeichnen: Antworten abholen, entscheiden, was als Nächstes geprüft wird
  verdecktTick() {
    const an = SPAR.an.weg && this.spartAn() && !this.isMobile(); let V = this.verdeckt;
    if (!an) { if (V && V.me.visible) this.verdecktAus(); return; }
    if (!V) V = this.verdecktInit(); if (V.me.parent !== this.scene) this.scene.add(V.me);
    const gl = this.renderer.getContext(), c = this.camera, p = c.position; V.me.visible = true; V.n++;
    if (this.tnLost || this._vdGl !== gl) { this._vdGl = gl; V.q = []; for (const e of V.L) { e.q = null; e.offen = e.weg = false; } }
    if (V.neu-- <= 0) { this.verdecktSammeln(V); V.neu = 20; }
    const schritt = V.cam.distanceTo(p); V.cam.copy(p); V.v = schritt > 15 ? 0 : Math.max(schritt, (V.v || 0) * 0.9); // Kamera versetzt: alles neu prüfen
    // Was über den Bildrand ragt, ist nur zum Teil geprüft: Dreht sich die Kamera, käme der Rest ungesehen herein
    const qa = V.qa || (V.qa = c.quaternion.clone()), dreh = V.dreh = Math.max(2 * Math.acos(Math.min(1, Math.abs(qa.dot(c.quaternion)))), (V.dreh || 0) * 0.85); qa.copy(c.quaternion); const rand = dreh > SPAR.dreh;
    const r = V.r = SPAR.rand + Math.min(12, V.v * SPAR.vor), nah = r + 2.5; c.updateMatrixWorld(); V.fr.setFromProjectionMatrix(V.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const B = this._vdB || (this._vdB = new THREE.Box3()); V.frage = []; V.weg = 0;
    for (let i = 0; i < V.L.length; i++) {
      const e = V.L[i];
      // Bäume neu verteilt (ortTeilen) oder Netz versetzt: neuer Quader, bis zur nächsten Antwort sichtbar
      if (e.I ? e.ver !== e.I.version || e.zahl !== e.o.count : !e.lage.equals(e.o.matrixWorld)) { e.b = this.verdecktBox(e.o); e.lage.copy(e.o.matrixWorld); if (e.I) { e.ver = e.I.version; e.zahl = e.o.count; } e.weg = false; e.null = -1; }
      const b = e.b;
      if (e.offen && gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE)) { e.offen = false; if (gl.getQueryParameter(e.q, gl.QUERY_RESULT)) { e.null = 0; e.weg = false; } else if (++e.null > 1) e.weg = true; }
      // außerhalb des Bilds, Kamera im Quader oder gerade versetzt: gilt als sichtbar
      B.min.set(b[0] - r, b[1] - r, b[2] - r); B.max.set(b[3] + r, b[4] + r, b[5] + r);
      if (schritt > 15 || !V.fr.intersectsBox(B) || (rand && !this.verdecktInnen(V.fr, B)) || (p.x > b[0] - nah && p.x < b[3] + nah && p.y > b[1] - nah && p.y < b[4] + nah && p.z > b[2] - nah && p.z < b[5] + nah)) { e.weg = false; e.null = 0; continue; }
     
      if (e.weg) V.weg++;
      if (!e.offen && ((e.null && !e.weg) || (V.n + i) % (e.weg ? SPAR.zu : SPAR.sicht) === 0)) V.frage.push(e);
    }
  },
  // liegt der Quader ganz zwischen den vier Seitenflächen des Bilds?
  verdecktInnen(fr, B) { for (let i = 0; i < 4; i++) { const n = fr.planes[i].normal; if (n.x * (n.x > 0 ? B.min.x : B.max.x) + n.y * (n.y > 0 ? B.min.y : B.max.y) + n.z * (n.z > 0 ? B.min.z : B.max.z) + fr.planes[i].constant < 0) return false; } return true; },
  verdecktFragen(me) {
    const V = this.verdeckt; if (!V.frage || !V.frage.length) return;
    const R = this.renderer, gl = R.getContext(), pr = R.properties.get(me.material).currentProgram; if (!pr) return;
    if (V.pr !== pr.program) { V.pr = pr.program; V.ab = gl.getUniformLocation(pr.program, 'uAb'); V.bis = gl.getUniformLocation(pr.program, 'uBis'); }
    const r = V.r, W = gl.ANY_SAMPLES_PASSED_CONSERVATIVE;
    for (const e of V.frage) {
      const b = e.b; if (!e.q) e.q = V.q.pop() || gl.createQuery();
      gl.uniform3f(V.ab, b[0] - r, b[1] - r, b[2] - r); gl.uniform3f(V.bis, b[3] + r, b[4] + r, b[5] + r);
      gl.beginQuery(W, e.q); gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0); gl.endQuery(W); e.offen = true;
    }
    gl.uniform3f(V.ab, 0, 0, 0); gl.uniform3f(V.bis, 0, 0, 0); // three.js merkt sich die Werte des Materials (0)
    V.frage = [];
  },
  // three.js sieht die Szene zweimal durch: für das Bild (Weggelassenes ausgeblendet) und danach für die Schattenkarte (alles)
  verdecktBlende(an) { const V = this.verdeckt; if (!V || !V.weg || an === !!V.aus) return; V.aus = an; for (const e of V.L) if (e.weg || !an) e.o.layers.mask = an ? 0 : 1; },

});

'use strict';
// Kleinteile echter Orte (Karten „donautal“ und „fridingen“): Wegkreuze, Bildstöcke, Bänke, Wegweiser, Haltestellen, Hochsitze, Laternen, dazu
// Strommasten mit Leitungen, Eisenbahnbrücken, das Donauwehr. Lage: OpenStreetMap (ODbL), Aussehen: Fotos.
// Nur Zeichnung: Die Simulation kennt nichts davon, gespeichert wird nichts, und wo gebaut wird, verschwinden sie.
// Kleines steht in Kacheln von 256 m und entsteht nur in der Nähe der Kamera (kleinStep, Reichweite wie die Hecken), Großes ist immer da (KLEIN_FERN).
// Ein Eintrag: [x, z, Zusatz] in Metern der Karte „donautal“ (für „fridingen“ rechnet friUm um).

// Altfridingen: Randwall um die Südseite der Kuppe (Zugang im östlichen Drittel), drei Türme im Südosten, Schutthügel der Häuser
const ALTFRID = (() => {
  const L = [], z = [[5362, 4752], [5378, 4768], [5402, 4780], [5430, 4786], [5458, 4784], [5484, 4772], [5503, 4752], [5513, 4728], [5514, 4704]];
  for (let i = 0; i < z.length - 1; i++) { const [a, b] = z[i], [c, d] = z[i + 1], n = Math.round(Math.hypot(c - a, d - b) / 5.5); for (let k = 0; k < n; k++) { const x = a + (c - a) * k / n, y = b + (d - b) * k / n; if (Math.hypot(x - 5471, y - 4779) > 5) L.push([+x.toFixed(1), +y.toFixed(1), (i + k) % 5 === 2 ? 'm' : 'w']); } }
  for (const p of [[5460, 4781], [5496, 4760], [5512, 4732], [5402, 4742], [5418, 4752], [5436, 4760], [5426, 4736], [5446, 4744], [5466, 4752], [5452, 4726], [5470, 4732], [5486, 4738], [5440, 4708], [5462, 4708], [5482, 4714]]) L.push([...p, 't']);
  for (const p of [[5496, 4676], [5486, 4666], [5474, 4657], [5448, 4694], [5456, 4692]]) L.push([...p, 'm']); return L;
})();
// Mäuerchen mit Geländer und Blumenkästen zwischen Fahrbahn und Parkstreifen: Linienzug, je 2,5 m ein Stück
const STRASSENGEL = [[[6675.5, 5554], [6671, 5598], [6666.5, 5627], [6663.4, 5640]]];
const gelStuecke = () => { const L = []; for (const z of STRASSENGEL) { let rest = 0, n = 0; for (let i = 0; i < z.length - 1; i++) { const [a, b] = z[i], [c, d] = z[i + 1], l = Math.hypot(c - a, d - b); let t = rest; for (; t < l; t += 2.5) L.push([a + (c - a) * t / l, b + (d - b) * t / l, n++ % 3]); rest = t - l; } } return L; };
// Stützmauer am Hang der Landesstraße in Mühlheim, Laternen und Poller vor der Kreuzung
const linie = (P, s) => { const L = []; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], n = Math.round(Math.hypot(c - a, d - b) / s); for (let k = 0; k < n; k++) L.push([a + (c - a) * (k + 0.5) / n, b + (d - b) * (k + 0.5) / n]); } return L; };
// Bäume [x, z, Höhe, Radius, Farbe] und geparkte Autos [x, z, Winkel, Lack], die in den Daten aus dem Luftbild fehlen (bodenPrep hängt sie an)
// Wohnstraße in der Mühlheimer Unterstadt: Einfassung der Vorgärten neben der Fahrbahn. neben(i, a, b, quer) = Strecke am Abschnitt i, a und b Meter ab
// dessen Anfang, quer Meter neben der Mitte (− = Nordwestseite)
const UNTERSTADT = [[2645, 5152], [2831, 4950], [2960, 4821], [3024, 4771]];
const neben = (i, a, b, q) => { const [x0, z0] = UNTERSTADT[i], [x1, z1] = UNTERSTADT[i + 1], l = Math.hypot(x1 - x0, z1 - z0), c = (x1 - x0) / l, s = (z1 - z0) / l; return [a, b].map((t) => [x0 + c * t - s * q, z0 + s * t + c * q]); };
const einfassung = (art, ...P) => linie(P, 2).map((p) => [...p, art]);
const ORT_DAZU = {
  // Hecken [Höhe, Linienzug]
  hecke: [[1.8, neben(0, 26, 37, -3.8)], [1.8, neben(0, 58.5, 73, -4.1)], [1.8, neben(0, 82, 105, -4.1)], [1.6, neben(0, 175, 197, -3.9)], [1, neben(0, 198, 219, -3.8)], [1.4, neben(0, 250, 270, -3.8)], [1.7, neben(1, 84, 92, -3.9)], [1.8, neben(1, 97, 109, -3.9)], [1.5, neben(1, 82, 99, 5)], [1.6, neben(1, 111, 124, 5)], [1.4, neben(1, 161, 173, 5.6)], [1.5, neben(2, 8, 20, -5.6)]],
  baum: [[6667.6, 5599.5, 6.2, 2.1, 3], [6664.6, 5617.5, 5.8, 2, 3], [6660.6, 5640, 6, 2.2, 3]],
  auto: [...[[41, 6.7, 0], [49.5, 6.2, 3], [52.3, 6.3, 2], [54.8, 6.3, 1], [66.5, 6.3, 0], [69, 6.2, 3], [71.5, 6.2, 4], [61, -6, 2], [73, -6, 5]].map(([t, q, f]) => [...neben(1, t, t, q)[0], Math.PI / 4, f]), [...neben(1, 83.5, 83.5, 2.5)[0], Math.PI * 0.75, 2],
    [6666.6, 5605, 1.668, 0], [6665.4, 5611.5, 1.668, 5], [6663.7, 5627, 1.668, 1], [6662.3, 5634.6, 1.7, 2]],
};
const KLEIN = {
  laterne: [[3290, 5490, 'a'], [3305, 5486, 'a'], [3322, 5486, 'a'], [3339, 5505.5, 'a']],
  // Fahrbahnmarkierung: Strecke [Abschnitt, a, quer a, b, quer b] in der Unterstadt, je Strich Mitte und [halber Weg x, z, Breite]
  strich: [[0, 57.6, -1.4, 57.6, 1.1], [0, 225.6, -1.7, 225.6, 1], [0, 225.6, 1, 229.2, 1], [1, 57.4, -2, 57.4, 0.4], [1, 57.4, 0.4, 60.8, 0.4], [1, 88, 1.1, 91.8, 1.1], [1, 91.8, 1.1, 91.8, 3], [1, 161.4, 1.5, 163.2, 1.5], [1, 162.3, 1.5, 162.3, 3.4], [1, 166, 1.5, 168, 1.5], [1, 167, 1.5, 167, 3.4], [1, 170.2, 1.5, 172.4, 1.5], [1, 172.4, 1.5, 172.4, 3.4],
    ...[0, 1, 2, 3].flatMap((i) => [[0, 108.3 + i * 1.7, -2.4, 109.2 + i * 1.7, -2.4], [0, 221.3 + i * 1.3, -2.6, 222 + i * 1.3, -2.6]]), ...[0, 1, 2, 3, 4].map((i) => [1, 122.8 + i * 1.5, -2.4, 123.7 + i * 1.5, -2.4])].flatMap(([i, a, p, b, q]) => { const [A] = neben(i, a, a, p), [B] = neben(i, b, b, q), n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 1.6), dx = (B[0] - A[0]) / n, dz = (B[1] - A[1]) / n; return Array.from({ length: n }, (_, k) => [A[0] + dx * (k + 0.5), A[1] + dz * (k + 0.5), [dx / 2, dz / 2, 0.13]]); }),
  // Zusatz bei zaun: p Granitpalisaden, d dunkles Mäuerchen mit Betonpfosten, g Steinkörbe und Holzfelder im Wechsel, b liegende Bretter, l stehende Latten, m Stabmatten, s Sandsteinmauer
  zaun: [...einfassung('p', ...neben(0, 58.5, 73, -3.35)), ...einfassung('p', ...neben(0, 82, 104, -3.35)), ...einfassung('d', ...neben(0, 139, 160, -3.4)), ...einfassung('g', ...neben(0, 228, 249, -3.45)), ...einfassung('b', ...neben(1, 6, 20, -3.4)), ...einfassung('l', ...neben(1, 20, 30, -3.4)), ...einfassung('m', ...neben(1, 30, 46, -3.4)), ...einfassung('s', ...neben(1, 156, 176, -3.4)), ...einfassung('s', ...neben(2, 6, 22, -4.6))],
  gel: gelStuecke(), ortstafel: [[6643.5, 5662], [3298, 5488, 'm'], [3300.5, 5487, 'm']], stuetz: linie([[3062.2, 5652.4], [3182.2, 5552.6], [3212.4, 5535.9], [3277, 5509.4]], 2.4), poller: linie([[3325.5, 5489.5], [3337, 5501.5]], 2.2),
  // Freibad: Planschbecken, Spielgerät im Sand, Sonnenschirme am Kiosk (Zusatz: Farbe)
  plansch: [[5884.7,6088.8]], spiel: [[5886.7,6122.4]],
  schirm: [[6657.2,5628.6,0x2a4f9a], [6658.2,5624.8,0x2a4f9a], [7955.6,4820,0x2a4f9a], [7953.4,4842.6,0x2a4f9a], [7951.4,4849,0x2a4f9a], [5962,6118,0xf3f1ea], [5969.5,6120,0xf3f1ea], [5973.5,6118,0xf3f1ea], [5971,6124.5,0xf3f1ea], [5967,6126.5,0xf3f1ea], [5963.5,6124,0xd9694a], [5960,6128.5,0xf3f1ea], [5957.5,6131,0xf3f1ea], [5955.5,6132.8,0xd9694a]],
  // Info-Pavillon an der Donauversickerung, Spielplatz am Berggasthof
  pavillon: [[6577.6,6899.2]], kletter: [[7961,4818.5]],
  // Altfridingen: w überwachsener Randwall, t Schutthügel eines Turms oder Hauses, m Mauerbrocken
  wall: ALTFRID,
  // Zusatz bei bank: Blickrichtung (Azimut), sonst talwärts. Die ersten acht stehen vor der Kapelle der Ruine Maria Hilf
  bank: [[4421.2,5479.2,271],[4420.8,5481.5,288],[4419.8,5483.6,304],[4418.2,5485.3,320],[4423.8,5479.6,273],[4423.4,5482.0,286],[4422.5,5484.1,298],[4421.2,5486.1,311], [9039,5446], [6797,6017], [6699,6090], [9036,5437], [7753,6131], [7217,6380], [7049,6082], [6941,6268], [7018,6065], [5544,7117], [5416,3747], [7854,6197], [7495,6011], [7993,5809], [8029,4796], [8022,4792], [8011,4784], [7924,4437], [7945,4391], [7756,6134], [7793,5474], [6907,5826], [6132,5458], [6052,5342], [6203,5652], [5269,4846], [6653,5819], [6655,5818], [6653,5815], [6577,6900], [7146,6113], [7598,5970], [6524,5802], [6315,6948], [6266,6948], [6857,6597], [6204,6185], [6264,6064], [6270,6057], [6313,5962], [6464,5701], [6520,5655], [6591,5576], [5328,4034], [6032,3967], [5664,3905], [5541,7113], [7712,5179], [6167,6249], [6233,6121], [6841,4550], [6835,4549], [6238,6940], [6230,6943], [6233,6943], [6235,6947], [6237,6947], [6243,6947], [6029,6714], [6651,5467], [5995,3948], [7120,6763], [6272,6948], [5548,7118], [6793,6062], [6656,5680], [7968,4814], [6658,5684], [7122,6100], [6817,5992], [7004,6069], [7962,4829], [7135,6764], [7131,6762], [6182,5826], [6186,5821], [5554,6537], [4990,6454], [5315,4862], [4972,5964], [6960,3361], [5502,8052], [5692,7852], [6873,4558], [6873,4557]],
  tisch: [[5771,7485], [7912,4452], [7924,4445], [7908,4443], [7916,4438], [8666,4722], [9039,5441], [6357,5878], [6355,5881], [5555,7293], [5623,7817]],
  eimer: [[7910,4447], [7919,4434], [7606,5978], [6831,4546], [6844,4548], [6245,6947], [6659,5687], [6658,5681], [6228,2667], [6885,3322], [6607,4691], [5684,7859]],
  tafel: [[6653,5822], [5446,7168], [7927,4793], [9081,4624], [9264,4773], [6846,4579], [6033,6421], [9051,5447], [9036,5442], [8976,5017], [5484,4718], [4933,5274], [7947,4427], [5042,6534]],
  weiser: [[9261,4784], [8073,5977], [5977,7724], [5201,4187], [9015,4757], [8825,4705], [9530,4587], [9066,4633], [9281,4510], [8899,4735], [6825,5923], [8739,4750], [8876,4718], [6863,6590], [6777,6546], [6775,6243], [7051,6080], [7930,4779], [5447,7164], [5477,7145], [8976,5076], [6400,5811], [6731,4826], [5633,3910], [6719,6088], [8369,5232], [7927,4760], [7797,4743], [7770,6130], [6853,6592], [6399,5812], [6729,4824], [6128,5779], [6797,4937], [6797,4933], [4750,5792]],
  // Zusatz bei bus: 1 = mit Wartehäuschen
  bus: [[6063,5636,0], [5380,5431,0], [5716,5068,0], [6543,5753,0], [5419,5417,0], [5392,7187,0], [5406,7170,0], [5961,5796,0], [5957,5781,1], [6493,5819,0], [6489,5809,0], [6627,5689,0], [6626,5676,0], [6778,5169,1], [6801,5152,1], [6831,4550,1], [7940,4760,0]],
  post: [[8910,4724], [5392,7192], [6520,5816], [6653,5705]],
  hochsitz: [[9570,5406], [6733,6352], [7052,6083], [7917,6012], [7861,5520], [7674,5446], [5171,4129], [7469,4800], [7770,4764], [6330,3374], [5025,6759], [4982,6585], [4620,6207], [4666,6521], [9977,4735]],
  brunnen: [[5450,7151], [6657,5837]],
  huette: [[7331,5337]],
  grotte: [[6825,5986]],
  // Zusatz bei kreuz: h Holzkreuz mit Schindeldach, b großes Holzkreuz, w weißes Gipfelkreuz, k dunkles Kruzifix im Ort, s Sandstein auf Sockel, g Granit, m weißer Stein
  kreuz: [[6705,6090,'h'], [5546,7114,'b'], [6201,5654,'g'], [5502,8054,'m'], [5539,7634,'s'], [6434,4387,'g'], [5188,4191,'s'], [6938,6266,'m'], [6799,6569,'s'], [6236,6941,'m'], [6030,6717,'s'], [6759,5251,'m'], [7114,4798,'w'], [6678,5645,'k'], [6189,4806,'m'], [6183,5823,'s'], [5552,6530,'s'], [5121,6533,'g'], [5003,6456,'s'], [4966,5981,'m'], [6964,3364,'s'], [5352,6288,'g']],
  // Zusatz bei bildstock: k größere Kapelle, offen nach Osten
  bildstock: [[7117,6763], [5939,4640], [7015,6064], [6016,3955], [6798,6059], [7003,6069], [7446,4343], [5386,7161.5,'k']],
  // Zusatz bei stein: e trauernder Engel, sonst Gedenkstein
  // Barbaraweg: helle Felsbrocken am Straßenrand vor den Gärten (Zusatz: Größe)
  brocken: [...linie(neben(0, 119, 134, -3.6), 1.4).map(([x, z], i) => [x, z, 0.5 + (i * 7 % 5) * 0.05]), [5731.8,5317.5,0.5], [5733.6,5320,0.45], [5735.6,5322.2,0.6], [5738,5324.6,0.5], [5740.6,5326.6,0.45], [5743.5,5328,0.6], [5746.6,5328.8,0.5], [5750,5329.2,0.45], [5753.4,5329.2,0.55], [5757,5328.8,0.5], [5760.6,5328.2,0.45], [5764,5327.4,0.5], [5767.4,5326.6,0.45], [5770.8,5325.9,0.5], [5742.2,5322.4,0.8], [5752.4,5322.6,0.75], [5782,5321.6,0.5], [5785.6,5320.2,0.5], [5788.8,5318.2,0.55], [5791.4,5315.6,0.5], [5767.8,5285.6,0.5], [5770.6,5286.2,0.55], [5773.4,5285.4,0.5], [5776,5284,0.5], [5764.8,5262.6,0.5], [5766.6,5266,0.5], [5768.8,5269.2,0.5]],
  stein: [[9050,5438], [7113,6761,'e'], [9049,5517], [8628,4640], [4937,5276], [5463,4726], [7916,4479]],
};
// Großes. hoch: 110-kV-Leitung (Gittermasten), mittel: 20-kV-Leitungen (Betonmasten), bahn: Fachwerkbrücken [x0, z0, x1, z1, Bogenhöhe]
const KLEIN_FERN = {
  hoch: [[[136,6741], [377,6624], [597,6516], [809,6457], [963,6630], [1086,6776], [1213,6920], [1470,6970], [1698,7013], [1920,7056], [2121,6921], [2326,6780], [2402,6582], [2476,6389], [2809,6291], [3273,6481], [3610,6621], [3826,6709], [4024,6615], [4204,6529], [4507,6689], [4625,7008], [4758,7066], [4920,7137], [5191,7075], [5445,7016], [5685,6868]],
    [[5685,6868], [5760,6771], [5769,6761]],
    [[5685,6868], [5749,6761], [5758,6751]]],
  mittel: [[[9281,2634], [9141,2739], [9031,2876], [8927,3031], [8854,3143], [8779,3257], [8679,3401], [8585,3547], [8525,3694], [8468,3833], [8402,3973], [8333,4113], [8263,4254], [8271,4342], [8273,4430], [8275,4518], [8275,4606], [8277,4694], [8277,4782], [8314,4826], [8367,4837], [8433,4818], [8504,4796], [8659,4749], [8687,4741], [8738,4725], [8902,4674], [9146,4606], [9254,4609], [9373,4613], [9396,4773], [9404,4877], [9375,5028], [9465,5131], [9598,5285], [9694,5482], [9744,5592], [9782,5665], [9802,5704], [9859,5820], [9922,5950], [10052,6027], [10075,6041], [10154,6088], [10267,6153], [10398,6231], [10514,6300], [10606,6354], [10751,6440], [10890,6487], [11041,6539], [11179,6586], [11287,6622], [11424,6672], [11544,6711], [11674,6757], [11746,6781], [11812,6804], [11942,6849], [12084,6898], [12214,6943], [12366,6995], [12493,7038], [12619,7082]],
    [[7429,4290], [7376,4148], [7344,4006], [7246,3887], [7165,3789], [7070,3706], [6970,3618], [6927,3443], [6888,3323], [6779,3254], [6714,3217], [6580,3134], [6461,3059], [6479,2888], [6563,2819], [6771,2622], [6827,2563], [6947,2441], [7065,2361], [7181,2284], [7305,1989], [7318,1945], [7328,1911], [7339,1870], [7352,1825], [7371,1769], [7491,1344], [7532,1289], [7562,1256], [7589,1231], [7621,1200], [7658,1166], [7696,1127], [7727,1095], [7753,1068], [7785,1035], [7805,1012], [8063,982], [8154,970], [8293,952], [8388,940], [8438,934], [8478,928], [8524,923], [8563,918], [8616,912], [8656,907], [8733,881], [8761,859], [8798,834], [8856,793], [8902,763], [8967,718], [8996,699]],
    [[6352,2735], [6372,2759], [6405,2828], [6479,2888]],
    [[6999,4704], [7110,4645], [7217,4587], [7309,4543], [7409,4439], [7429,4290], [7683,4306], [7758,4310], [7867,4317], [8037,4306], [8263,4254]],
    [[8689,10120], [8757,10111], [8873,10098], [8990,10086], [9103,10073], [9155,9937], [9213,9786], [9278,9617], [9328,9489], [9385,9341], [9461,9174], [9539,9003], [9610,8847], [9652,8653], [9694,8457], [9774,8318], [9856,8175], [9932,8037], [10016,7894], [10082,7776], [10162,7637], [10240,7501], [10304,7393], [10362,7288], [10424,7183]]],
  weg: [[6825, 5986], [6781, 5204], [9360, 2593]], // Häuser der Karte, die hier als Bauwerk stehen (Grotte) oder zur Fassade daneben gehören (sb31), und das alte Widerlager der Straßenbrücke in Beuron
  bahn: [[6426, 4443.7, 6318.3, 4404.9, 9], [5365.7, 4199, 5279.3, 4242.2, 8], [8930, 2896.7, 8859, 2972.7, 9], [7453.2, 4411.9, 7428.2, 4416.4, 0]],
};
// Straßenlaternen: Abstand (m), Umkreis der alten Laternen (Altstadt), der Tellerleuchten (Unterstadt von Mühlheim) und der Gemeinden [x, z, Radius]
const KLEIN_LICHT = { ab: 34, alt: [6595, 5815, 175], teller: [2830, 4940, 330], orte: [[6500, 5750, 1150], [3330, 5330, 900]] };

// Bauhilfe: alles in Metern um den Fuß des Gegenstands, Vorderseite +z
class Klein {
  constructor() { this.B = new GB(); this.B.gr = null; this.W = new GB(); this.F = new GB(); this.M = new THREE.Matrix4(); this.f = 1; }
  an(x, y, z, ry, f = 1) { this.M.makeRotationY(ry); if (f !== 1) this.M.scale(_kv.set(f, f, f)); this.M.setPosition(x, y, z); return this; }
  geo(g, c, m, x, y, z, rx, ry, rz, G = this.B) { G.mt(m); G.add(g, c, _km.multiplyMatrices(this.M, G.mat(x, y, z, ry, rx, rz, 1, 1, 1, _km))); G.mt(MT.PLAIN); return this; }
  qu(w, h, d, c, m, x, y, z, rx, ry, rz, G) { G.mt(m); G.quader(w, h, d, c, _km.multiplyMatrices(this.M, G.mat(x, y, z, ry, rx, rz, 1, 1, 1, _km))); G.mt(MT.PLAIN); return this; }
  bx(w, h, d, x, y, z, c, m = MT.PLAIN, rx = 0, ry = 0, rz = 0) { return this.qu(w, h, d, c, m, x, y + h / 2, z, rx, ry, rz, this.B); }
  cy(a, b, h, n, x, y, z, c, m = MT.PLAIN, rx = 0, rz = 0) { return this.geo(new THREE.CylinderGeometry(a, b, h, n), c, m, x, y + h / 2, z, rx, 0, rz); }
  li(w, h, d, x, y, z) { return this.qu(w, h, d, 0xfff0c8, MT.PLAIN, x, y + h / 2, z, 0, 0, 0, this.W); }
  // Felsbrocken: unregelmäßig zerklüftete Kugel, b = Höhe zu Breite
  fels(a, x, y, z, b, c) {
    const g = new THREE.IcosahedronGeometry(a, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getY(i), w = P.getZ(i), f = 1 + 0.3 * (hash01(Math.round((u + x) * 40), Math.round((v + y) * 40), Math.round((w + z) * 40)) - 0.5); P.setXYZ(i, u * f, v * f, w * f); }
    this.B.mt(MT.PLAIN).add(g, c, this.M.clone().multiply(this.B.mat(x, y, z, 0, 0, 0, 1, b, 1))); return this;
  }
  // Stab von a nach b
  st(a, b, r, c, m = MT.PLAIN, n = 4) {
    const v = _kv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(), g = new THREE.CylinderGeometry(r, r, l, n, 1, true);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()), new THREE.Vector3(1, 1, 1)));
    this.B.mt(m).add(g, c, this.M); this.B.mt(MT.PLAIN); return this;
  }
  // Satteldach, First entlang z (Giebel vorn): Breite w, Tiefe d, Höhe h über y
  da(w, d, h, y, c, m, t = 0.05, z = 0) { const a = Math.atan2(h, w / 2), l = Math.hypot(w / 2, h); for (const q of [-1, 1]) this.bx(l + t, t, d, q * w / 4, y + h / 2, z, c, m, 0, 0, -q * a); return this; }
}
const _kv = new THREE.Vector3(), _km = new THREE.Matrix4();

// Gegenstände: (k, h Zufall 0…1, Zusatz)
const KL_FEST = { strich: 0, plansch: -0.67, spiel: 0.28, schirm: 0.55, pavillon: 4.155, kletter: 0 }; // feste Drehung statt Ausrichtung zur Straße
const kleinSchirm = (k, x, z, r, c, y = 0) => { k.cy(0.035, 0.035, 2.3, 6, x, y, z, 0xd8d8d4); k.geo(new THREE.ConeGeometry(r, 0.55, 8), c, MT.PLAIN, x, y + 2.45, z, 0, 0, 0); };
const KLEIN_BAU = {
  gel(k, h, n) { // Betonsockel, Geländer aus Rohr, Kästen auf der Seite der Parkplätze (−z); im Winter Tannengrün statt Blumen
    const c = 0x46564e, w = S3.G.season === 'winter'; k.bx(2.52, 0.34, 0.24, 0, 0, 0, 0xb4b0a6); k.bx(2.52, 0.05, 0.3, 0, 0.34, 0, 0xc4c0b6);
    k.bx(2.52, 0.06, 0.06, 0, 1.2, 0, c); k.bx(2.52, 0.04, 0.04, 0, 0.78, 0, c); k.bx(0.06, 0.86, 0.06, -1.2, 0.36, 0, c); if (n === 2) return;
    k.bx(1.5, 0.2, 0.24, 0.05, 0.92, -0.16, 0x5c4433);
    for (let i = 0; i < 9; i++) { const q = (h * 13 + i * 0.37 + n * 0.21) % 1, b = !w && i % 2; k.geo(new THREE.IcosahedronGeometry(b ? 0.11 : 0.16, 0), b ? [0xc8203a, 0xe0527a, 0xd8342c, 0xf0ece4][Math.floor(q * 4)] : w ? 0x2c4a30 : 0x44702f, b ? MT.PLAIN : MT.LAUB, -0.6 + i * 0.165, 1.16 + q * 0.1 + (b ? 0.05 : 0), -0.18 + (q - 0.5) * 0.12, q * 3, q * 5, 0); }
  },
  stuetz(k, h, a, x, z, ry) { // Betonmauer, so hoch wie der Hang dahinter (−z = bergseitig)
    const s = Math.sin(ry), c = Math.cos(ry), y = S3.groundH(x, z), t = Math.max(...[1.2, 2.5].map((d) => S3.groundH(x - s * d, z - c * d))) - y, H = clamp(t + 0.35, 0.7, 2.8);
    k.bx(2.46, H + 0.6, 0.3, 0, -0.6, 0, 0x8d8c84, MT.PLASTER); k.bx(2.46, 0.08, 0.36, 0, H, 0, 0x9b9a92); k.bx(0.03, H, 0.01, 1.2, 0, 0.152, 0x6f6e68);
  },
  strich(k, h, [a, b, w], x, z) { // liegt auf der Fahrbahn; im Winter unter Schnee
    if (S3.G.season === 'winter') return;
    const l = Math.hypot(a, b), n = [-b / l * w / 2, a / l * w / 2], y0 = S3.groundH(x, z) - 0.03, E = [[-a - n[0], -b - n[1]], [-a + n[0], -b + n[1]], [a + n[0], b + n[1]], [a - n[0], b - n[1]]].map(([u, v]) => [u, S3.groundH(x + u, z + v) + 0.045 - y0, v]), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...E[0], ...E[1], ...E[2], ...E[0], ...E[2], ...E[3]], 3)); k.geo(g, 0xdcdcd6, MT.PLAIN, 0, 0, 0);
  },
  zaun(k, h, a) { // Stück von 2 m, Vorderseite zur Straße
    if (a === 'p') { for (let i = 0; i < 8; i++) { const q = (h * 17 + i * 0.37) % 1; k.bx(0.23, 0.85 + q * 0.3, 0.2, -0.875 + i * 0.25, -0.3, 0, q > 0.5 ? 0xb4b1ab : 0xa5a29c, MT.STONE); } return; }
    if (a === 'd') { k.bx(2.02, 0.75, 0.2, 0, -0.2, 0, 0x3c3c3f); if (h > 0.55) { k.bx(0.4, 1.15, 0.4, 0, -0.2, 0, 0x9d9789, MT.STONE); k.geo(new THREE.IcosahedronGeometry(0.24, 0), 0x3f6a34, MT.LAUB, 0, 1.12, 0, 0, 0, 0); } return; }
    if (a === 'g') { k.bx(0.8, 2, 0.32, -0.6, -0.2, 0, 0xaca89f, MT.STONE); k.bx(1.2, 1.75, 0.06, 0.4, 0, 0, 0x5a4332, MT.BOARD); k.bx(0.06, 2, 0.1, 0.98, -0.2, 0, 0x5b6064); return; }
    if (a === 'b') { for (let i = 0; i < 6; i++) k.bx(2, 0.24, 0.05, 0, 0.08 + i * 0.26, 0, i % 2 ? 0xa58f76 : 0x957f68); k.bx(0.1, 1.75, 0.1, 0.95, -0.1, 0.02, 0x8a745e); return; }
    if (a === 'l') { for (let i = 0; i < 14; i++) k.bx(0.09, 1.45, 0.03, -0.93 + i * 0.143, 0.08, 0.03, i % 3 ? 0x9a6a48 : 0x8c5f40); for (const y of [0.35, 1.2]) k.bx(2, 0.08, 0.05, 0, y, -0.02, 0x7e5438); return; }
    if (a === 'm') { const c = 0x34403c; k.bx(0.06, 1.3, 0.06, -0.98, -0.1, 0, c); for (let i = 1; i < 10; i++) k.bx(0.015, 1.1, 0.015, -0.98 + i * 0.2, 0.05, 0, c); for (const y of [0.08, 0.4, 0.75, 1.12]) k.bx(2, 0.02, 0.03, 0, y, 0, c); return; }
    k.bx(2.02, 0.75, 0.3, 0, -0.3, 0, 0xa29780, MT.STONE); k.bx(2.02, 0.07, 0.38, 0, 0.45, 0, 0xa8a49a);
  },
  poller(k) { k.cy(0.075, 0.085, 0.95, 8, 0, 0, 0, 0x565b60); k.cy(0.05, 0.1, 0.08, 8, 0, 0.95, 0, 0x565b60); },
  ortstafel(k, h, art) { // Sammelwegweiser im roten Rahmen; 'm' = Mühlheimer Tafel an grauen Pfosten
    if (art === 'm') { for (const x of [-0.75, 0.75]) k.cy(0.05, 0.05, 2.3, 6, x, 0, 0, 0x4c5155); for (let i = 0; i < 6; i++) { k.bx(1.5, 0.24, 0.04, 0, 0.8 + i * 0.25, 0.03, i < 2 ? 0x1f86c4 : 0xd8d2b4); k.bx(0.95, 0.05, 0.01, -0.05, 0.9 + i * 0.25, 0.055, i < 2 ? 0xe8eef0 : 0x5a564c); } return; }
    const r = 0xc02a2a; for (const x of [-0.85, 0.85]) k.bx(0.12, 2.5, 0.12, x, 0, 0, r); k.bx(1.82, 0.1, 0.12, 0, 2.42, 0, r);
    for (const [y, c] of [[1.95, r], [1.55, 0x2f6fae], [1.15, r]]) { k.bx(1.58, 0.32, 0.05, 0, y, 0, c); k.bx(1.1, 0.06, 0.01, 0.1, y + 0.13, 0.03, 0xf2f0ea); }
  },
  wall(k, h, art) { // Zahl der Steine nach Zufall, halb im Boden
    const mo = [0x465029, 0x4f5732, 0x3f4826][Math.floor(h * 3) % 3], S = (n, r, y) => { for (let i = 0; i < n; i++) { const a = (h * 9 + i * 2.4) % 6.28, q = r * (0.35 + ((h * 31 + i * 7) % 5) / 8), s = 0.4 + ((h * 17 + i * 3) % 4) * 0.14; k.bx(s * 1.3, s * 0.8, s, Math.cos(a) * q * (art === 'w' ? 1.6 : 1), y - (art === 't' ? q * 0.3 : 0), Math.sin(a) * q * (art === 'w' ? 0.4 : 1), i % 3 ? 0xa39c8c : 0x8d8a72, MT.PLAIN, 0.3 * Math.sin(i * 3), a, 0.25 * Math.cos(i * 5)); } };
    if (art === 't') { k.cy(1.6, 4.2, 1.9, 9, 0, -0.7, 0, mo); S(9, 2.6, 0.95); } else if (art === 'm') { k.bx(3, 2, 0.9, 0, -0.7, 0, 0xaea695, MT.STONE, 0, 0, 0.04); k.bx(1.4, 1, 0.85, -0.6, 1.2, 0, 0xaea695, MT.STONE, 0, 0, -0.06); S(5, 1.8, 0); } else { k.geo(new THREE.CylinderGeometry(1.7, 1.8, 6.6, 7), mo, MT.PLAIN, 0, -0.75, 0, 0, 0, Math.PI / 2); S(7, 1.9, 0.6); }
  },
  pavillon(k) { // Gründach auf Stahlpfosten, am runden Ende Holzlatten mit Bank, Korb voller Steine, Schautafeln; Vorderseite zum Radweg
    const st = 0x46545e, F = (u) => { const s = new THREE.Shape(), R = 1.9 + u, x0 = -2.2, x1 = 3.4 + u; s.moveTo(x0, -R); s.lineTo(x1 - 0.9, -R); s.lineTo(x1, -R + 1.1); s.lineTo(x1, R - 1.1); s.lineTo(x1 - 0.9, R); s.lineTo(x0, R); for (let i = 1; i < 10; i++) { const a = Math.PI / 2 + Math.PI * i / 10; s.lineTo(x0 + Math.cos(a) * R, Math.sin(a) * R); } return s; };
    const pl = (u, t, y, c, m) => k.geo(new THREE.ExtrudeGeometry(F(u), { depth: t, bevelEnabled: false }), c, m, 0, y, 0, -Math.PI / 2, 0, 0); pl(1.5, 0.5, -0.46, 0xcdbd9c, MT.PLAIN); pl(0.1, 0.36, 2.75, st, MT.PLAIN); pl(-0.12, 0.06, 2.71, 0xcaa468, MT.BOARD); pl(-0.15, 0.1, 3.08, 0x77903f, MT.LAUB);
    for (const [x, z] of [[-2.2, 1.75], [-2.2, -1.75], [2.5, 1.75], [2.5, -1.75], [3.35, 0.7], [3.35, -0.7]]) k.bx(0.2, 2.8, 0.14, x, 0, z, st);
    for (let i = 0; i <= 26; i++) { const a = Math.PI / 2 + Math.PI * i / 26; k.bx(0.05, 2.7, 0.14, -2.2 + Math.cos(a) * 1.8, 0.03, Math.sin(a) * 1.8, i % 3 ? 0xb9854f : 0xa87440, MT.PLAIN, 0, -a); } for (const y of [0.5, 1.4, 2.3]) for (let i = 0; i < 8; i++) { const a = Math.PI / 2 + Math.PI * i / 8, b = a + Math.PI / 8; k.st([-2.2 + Math.cos(a) * 1.7, y, Math.sin(a) * 1.7], [-2.2 + Math.cos(b) * 1.7, y, Math.sin(b) * 1.7], 0.03, st); }
    for (let i = 0; i < 8; i++) { const a = Math.PI / 2 + Math.PI * (i + 0.5) / 8; k.bx(0.5, 0.07, 0.62, -2.2 + Math.cos(a) * 1.35, 0.43, Math.sin(a) * 1.35, 0xb07c46, MT.BOARD, 0, -a); }
    k.cy(0.42, 0.42, 2.45, 12, -1.2, 0, 0, 0xb3a68a, MT.PLASTER); for (let i = 0; i < 40; i++) { const a = i * 2.4, y = 0.1 + i * 0.058; k.bx(0.2, 0.13, 0.1, -1.2 + Math.cos(a) * 0.4, y, Math.sin(a) * 0.4, i % 3 ? 0xcdc2a8 : 0x94886e, MT.PLAIN, 0, -a + Math.PI / 2); } for (const y of [0.6, 1.2, 1.8, 2.4]) k.cy(0.44, 0.44, 0.03, 12, -1.2, y, 0, 0x6a7074);
    for (const [x, z, r] of [[0.3, 0.9, 0.1], [1.5, -0.7, 0.9], [2.4, 0.4, -1.2]]) { k.bx(0.85, 1.15, 0.08, x, 0, z, 0x5a64a8, MT.PLAIN, 0, r); k.bx(0.85, 0.85, 0.08, x, 1.15, z, 0xeef1f4, MT.PLAIN, 0, r); k.bx(0.86, 0.26, 0.09, x, 1.2, z, 0x2f55a4, MT.PLAIN, 0, r); }
    for (let i = 0; i < 6; i++) k.bx(0.05, 1, 0.05, -4 + i * 1.6, 0, -2.7, 0x50585c); for (const y of [0.55, 0.97]) k.bx(8.1, 0.05, 0.05, 0, y, -2.7, 0x50585c);
  },
  kletter(k) { // Sandplatz mit Holzturm, gelber Rutsche und Schaukel
    const o = 0x8a6a48; k.bx(6.4, 0.7, 6.6, 0, -0.6, 0, 0xcbb189, MT.PLATZ); for (const x of [-1.9, -0.6]) for (const z of [-1.5, -0.2]) k.bx(0.13, 3, 0.13, x, 0, z, o, MT.BOARD); k.bx(1.45, 0.1, 1.45, -1.25, 1.3, -0.85, o, MT.BOARD); k.da(1.8, 1.7, 0.8, 2.6, 0x7a7268, MT.BOARD, 0.07, -0.85); for (const x of [-1.9, -0.6]) k.bx(0.05, 0.55, 1.3, x, 1.45, -0.85, o, MT.BOARD);
    for (let i = 0; i < 6; i++) k.bx(0.6, 0.06, 0.42, -1.25, 1.22 - i * 0.2, 0.05 + i * 0.36, 0xeab42a, MT.PLAIN, 0.42); for (const q of [-0.3, 0.3]) k.bx(0.05, 0.2, 2.4, -1.25 + q, 0.72, 0.95, 0xeab42a, MT.PLAIN, 0.5);
    for (const x of [0.4, 2.6]) for (const q of [-0.7, 0.7]) k.st([x, 0, 1.2 + q], [x, 2.4, 1.2], 0.07, o); k.st([0.2, 2.4, 1.2], [2.8, 2.4, 1.2], 0.07, o); for (const q of [-0.2, 0.2]) k.st([1.5 + q, 0.5, 1.2], [1.5 + q, 2.4, 1.2], 0.015, 0x5a5a5a); k.bx(0.5, 0.05, 0.22, 1.5, 0.45, 1.2, 0x2b2b2b);
  },
  schirm(k, h, c) { if (S3.G.season === 'winter') return; kleinSchirm(k, 0, 0, 1.7, c); k.cy(0.55, 0.55, 0.05, 8, 0, 0.7, 0, 0xe8e6e0); for (const x of [-0.95, 0.95]) k.bx(0.4, 0.45, 1.1, x, 0, 0, 0xe8e6e0); },
  plansch(k) { // gepflasterte Terrasse, rundes Becken mit Überlauf ins eckige, Findlinge, gelbe Schirme
    const wa = S3.G.season === 'winter' ? 0xe9eef2 : 0x7fcfe4; k.bx(16, 0.7, 9, 0, -0.45, 0, 0xb9ada2); k.bx(6.4, 0.3, 4.9, 3.3, 0.2, -0.8, 0xe6e9ea); k.bx(5.8, 0.05, 4.3, 3.3, 0.48, -0.8, wa); k.cy(1.95, 1.95, 0.62, 20, -2.3, 0.2, -0.4, 0xaab2b6, MT.METAL); k.cy(1.75, 1.75, 0.05, 20, -2.3, 0.8, -0.4, wa); k.bx(1.5, 0.12, 1.1, -0.4, 0.68, -0.6, wa);
    for (let i = 0; i < 11; i++) { const w = 0.7 + i * 0.5, r = 2.6 + (i % 3) * 0.2; if (Math.abs(Math.sin(w)) < 0.35 && Math.cos(w) > 0) continue; k.fels(0.42 + (i * 7 % 5) * 0.07, -2.3 + Math.cos(w) * r, 0.4, -0.4 + Math.sin(w) * r, 0.7, 0x948a80); }
    k.st([-3.6, 0.8, -1.5], [-3.1, 1.5, -1.1], 0.08, 0x3c4652); if (S3.G.season !== 'winter') for (const [x, z] of [[-4.9, -0.7], [0.7, -3.4], [0.8, 2.7]]) kleinSchirm(k, x, z, 1.65, 0xf0dc5a, 0.25); k.bx(1.8, 0.08, 0.45, 6.9, 0.7, 2.6, 0x9a7044, MT.BOARD); for (const x of [6.2, 7.6]) k.bx(0.12, 0.45, 0.4, x, 0.25, 2.6, 0x8b8578);
  },
  spiel(k) { // Sandplatz mit Kletterturm, Rutsche und Schaukel
    k.bx(10.8, 0.5, 8.2, 0, -0.38, 0, 0xd9bf93); for (const z of [-4.1, 4.1]) k.bx(10.9, 0.3, 0.2, 0, 0, z, 0x8a6a45, MT.BOARD); for (const x of [-5.4, 5.4]) k.bx(0.2, 0.3, 8.4, x, 0, 0, 0x8a6a45, MT.BOARD);
    for (const x of [-3.9, -2.5]) for (const z of [-2.6, -1.2]) k.bx(0.12, 2.9, 0.12, x, 0, z, 0xb98548); k.bx(1.5, 0.1, 1.5, -3.2, 1.3, -1.9, 0xb98548, MT.BOARD); k.geo(new THREE.ConeGeometry(1.35, 1, 4), 0xe8912f, MT.PLAIN, -3.2, 3.35, -1.9, 0, Math.PI / 4, 0); for (const z of [-2.6, -1.2]) k.bx(1.4, 0.6, 0.06, -3.2, 1.4, z, 0x2f62b8);
    k.bx(2.7, 0.08, 0.6, -1.3, 0.75, -1.9, 0x2f62b8, MT.PLAIN, 0, 0, -0.5); for (const z of [-2.2, -1.6]) k.bx(2.7, 0.22, 0.05, -1.3, 0.75, z, 0x2f62b8, MT.PLAIN, 0, 0, -0.5);
    for (const x of [0.6, 4.2]) { k.st([x, 0, 0.9], [x, 2.3, 1.9], 0.06, 0xd8a24a); k.st([x, 0, 2.9], [x, 2.3, 1.9], 0.06, 0xd8a24a); } k.st([0.5, 2.3, 1.9], [4.3, 2.3, 1.9], 0.06, 0xd8a24a); for (const x of [1.6, 3.2]) { for (const q of [-0.2, 0.2]) k.st([x + q, 0.5, 1.9], [x + q, 2.3, 1.9], 0.015, 0x5a5a5a); k.bx(0.5, 0.05, 0.22, x, 0.48, 1.9, 0xc8372f); }
  },
  bank(k, h) { // zwei Bohlen als Sitz, zwei als Lehne, Betonfüße oder Holz
    const c = h < 0.5 ? 0x8a6238 : h < 0.75 ? 0x6e4a2a : 0x7b8a5e, f = h < 0.5 ? 0x9a978f : 0x4a4038;
    for (const z of [-0.1, 0.1]) k.bx(1.8, 0.05, 0.18, 0, 0.43, z, c, MT.BOARD);
    for (const y of [0.6, 0.8]) k.bx(1.8, 0.15, 0.04, 0, y, -0.24 - (y - 0.6) * 0.25, c, MT.BOARD, -0.2);
    for (const x of [-0.68, 0.68]) { k.bx(0.12, 0.43, 0.4, x, 0, 0, f); k.bx(0.08, 0.6, 0.06, x, 0.36, -0.24, f, MT.PLAIN, -0.2); }
  },
  tisch(k) {
    k.bx(1.9, 0.06, 0.75, 0, 0.72, 0, 0x8a6238, MT.BOARD); for (const z of [-0.72, 0.72]) k.bx(1.9, 0.06, 0.28, 0, 0.43, z, 0x7d5731, MT.BOARD);
    for (const x of [-0.65, 0.65]) { k.bx(0.09, 0.09, 1.65, x, 0.35, 0, 0x5f4227); for (const q of [-1, 1]) k.bx(0.09, 0.85, 0.09, x, 0, q * 0.32, 0x5f4227, MT.PLAIN, -q * 0.35); }
  },
  eimer(k) { k.bx(0.06, 1.05, 0.06, 0, 0, -0.18, 0x55595c); k.cy(0.17, 0.15, 0.5, 8, 0, 0.45, 0, 0x3f5a46); k.bx(0.4, 0.03, 0.42, 0, 1.03, -0.02, 0x55595c); },
  tafel(k) { // Übersichtstafel unter kleinem Dach
    for (const x of [-0.85, 0.85]) k.bx(0.12, 2.1, 0.12, x, 0, 0, 0x6e4c2c, MT.BOARD);
    k.bx(1.6, 1.1, 0.06, 0, 0.85, 0, 0x6e4c2c, MT.BOARD); k.bx(1.44, 0.96, 0.02, 0, 0.92, 0.045, 0xe9ebe2); k.bx(0.8, 0.6, 0.01, -0.24, 1.15, 0.06, 0x9dbb83); k.bx(0.42, 0.7, 0.01, 0.42, 1.05, 0.06, 0xc9d3d8);
    for (const q of [-1, 1]) k.bx(2.1, 0.04, 0.42, 0, 2.12, q * 0.17, 0x59412b, MT.SCHINDEL, q * 0.5);
  },
  weiser(k, h) { // Wegweiser des Albvereins: gelbe Schilder mit Spitze an einem Rohr
    k.cy(0.035, 0.035, 2.75, 6, 0, 0, 0, 0x8d9296); const n = 2 + Math.floor(h * 3);
    for (let i = 0; i < n; i++) { const q = (h * 7 + i) % 2 < 1 ? 1 : -1, y = 2.55 - i * 0.22, a = (h * 5 + i * 1.3) % 1 - 0.5, c = i === n - 1 && h > 0.5 ? 0xf0f2ec : 0xf2cf1e; k.bx(0.72, 0.18, 0.025, q * 0.36 * Math.cos(a), y, -q * 0.36 * Math.sin(a), c, MT.PLAIN, 0, a); k.bx(0.13, 0.13, 0.024, q * 0.72 * Math.cos(a), y + 0.025, -q * 0.72 * Math.sin(a), c, MT.PLAIN, 0, a, Math.PI / 4); }
  },
  bus(k, h, art) { // Haltestellenschild, mit Zusatz 1 ein Wartehäuschen dahinter
    const x = art ? 2.4 : 0; k.cy(0.04, 0.04, 2.6, 6, x, 0, 0.3, 0x9a9fa3);
    k.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), 0xf3d11c, MT.PLAIN, x, 2.42, 0.34, Math.PI / 2, 0, 0); k.geo(new THREE.TorusGeometry(0.2, 0.03, 4, 16), 0x1c7a3c, MT.PLAIN, x, 2.42, 0.36, 0, 0, 0);
    k.bx(0.05, 0.22, 0.01, x - 0.06, 2.31, 0.36, 0x1c7a3c); k.bx(0.05, 0.22, 0.01, x + 0.06, 2.31, 0.36, 0x1c7a3c); k.bx(0.1, 0.05, 0.01, x, 2.4, 0.36, 0x1c7a3c); k.bx(0.42, 0.55, 0.05, x, 1.3, 0.32, 0xe6e8e4);
    if (!art) return;
    k.bx(3.6, 2.2, 0.06, 0, 0.1, -1.5, 0x9fb4bd, MT.GLAS); for (const s of [-1, 1]) { k.bx(0.05, 2.1, 1.1, s * 1.8, 0.1, -0.95, 0x9fb4bd, MT.GLAS); for (const z of [-1.5, -0.3]) k.bx(0.09, 2.35, 0.09, s * 1.8, 0, z, 0x5d666c); }
    k.bx(4, 0.12, 1.8, 0, 2.35, -0.85, 0x5d666c); k.bx(2.6, 0.06, 0.4, 0, 0.45, -1.2, 0x8a6238, MT.BOARD); for (const s of [-1, 1]) k.bx(0.06, 0.45, 0.3, s, 0, -1.2, 0x5d666c);
  },
  post(k) { k.bx(0.5, 0.85, 0.36, 0, 0.75, 0, 0xf6c500); k.bx(0.54, 0.05, 0.4, 0, 1.6, 0, 0xe0b200); k.bx(0.3, 0.03, 0.01, 0, 1.45, 0.185, 0x2a2a26); k.bx(0.12, 0.75, 0.12, 0, 0, 0, 0x6a6e70); },
  hochsitz(k) { // geschlossene Kanzel auf vier Stangen
    const c = 0x6b5237, H = 3.6; for (const x of [-1, 1]) for (const z of [-1, 1]) k.st([x * 1.05, -0.3, z * 1.05], [x * 0.7, H, z * 0.7], 0.08, c, MT.BOARD, 5);
    for (const x of [-1, 1]) k.st([x * 1, 0.4, -1], [-x * 0.75, H - 0.4, -0.75], 0.05, c); k.bx(1.7, 0.08, 1.7, 0, H, 0, c, MT.BOARD);
    k.bx(1.6, 0.9, 1.6, 0, H + 0.08, 0, 0x5a4630, MT.BOARD); for (const x of [-0.76, 0.76]) for (const z of [-0.76, 0.76]) k.bx(0.1, 0.7, 0.1, x, H + 0.95, z, c); k.bx(1.5, 0.62, 1.5, 0, H + 0.98, 0, 0x14130f);
    k.bx(2, 0.07, 2.1, 0, H + 1.72, 0, 0x4a4238, MT.PLAIN, 0.1); for (const x of [-0.25, 0.25]) k.st([x, 0, 2], [x, H, 0.85], 0.045, c); for (let i = 1; i < 9; i++) k.bx(0.6, 0.05, 0.05, 0, H * i / 9, 2 - 1.15 * i / 9, c);
  },
  brunnen(k) { // Steintrog mit Säule und Blumen
    const c = 0xb3a78f; k.bx(2.6, 0.75, 1.3, 0, 0, 0, c, MT.STONE); k.bx(2.7, 0.1, 1.4, 0, 0.75, 0, 0xc2b8a2); k.bx(2.2, 0.02, 0.9, 0, 0.845, 0, 0x5f8fa3); k.bx(0.5, 1.9, 0.5, 0, 0, -0.85, c, MT.STONE); k.bx(0.62, 0.14, 0.62, 0, 1.9, -0.85, 0xc2b8a2);
    k.geo(new THREE.SphereGeometry(0.24, 8, 6), 0xc2b8a2, MT.PLAIN, 0, 2.25, -0.85, 0, 0, 0); k.cy(0.03, 0.03, 0.55, 5, 0, 1.15, -0.4, 0x4a4a46, MT.PLAIN, Math.PI / 2 - 0.15); for (const x of [-1, 1]) k.bx(0.7, 0.25, 0.3, x * 0.85, 0.85, -0.5, x > 0 ? 0xc8354a : 0xd9556e);
  },
  huette(k) { // offene Schutzhütte
    for (const x of [-1.9, 1.9]) for (const z of [-1.3, 1.3]) k.bx(0.16, 2.2, 0.16, x, 0, z, 0x5f4429, MT.BOARD); k.bx(3.8, 2.1, 0.08, 0, 0, -1.3, 0x77583a, MT.BOARD); for (const s of [-1, 1]) k.bx(0.08, 2.1, 2.6, s * 1.9, 0, 0, 0x77583a, MT.BOARD);
    for (const q of [-1, 1]) k.bx(4.8, 0.09, 2.1, 0, 2.55, q * 0.9, 0x6a4a38, MT.ROOF_R, q * 0.5); k.bx(3.4, 0.06, 0.45, 0, 0.45, -1, 0x8a6238, MT.BOARD);
  },
  kreuz(k, h, art) {
    const leib = (y, f, c) => { k.bx(0.13 * f, 0.5 * f, 0.09 * f, 0, y - 0.45 * f, 0.1, c); k.bx(0.1 * f, 0.5 * f, 0.08 * f, 0, y - 0.93 * f, 0.1, c, MT.PLAIN, 0.06); k.geo(new THREE.SphereGeometry(0.08 * f, 6, 5), c, MT.PLAIN, 0.02, y + 0.13 * f, 0.13, 0, 0, 0); for (const q of [-1, 1]) k.bx(0.46 * f, 0.06 * f, 0.06 * f, q * 0.25 * f, y, 0.09, c, MT.PLAIN, 0, 0, q * 0.3); };
    if (art === 'h') { // Kruzifix mit Strahlenkranz unter breitem Schindeldach
      k.bx(0.2, 3.7, 0.2, 0, 0, 0, 0x4d3a28, MT.BOARD); k.bx(1.35, 0.16, 0.14, 0, 2.72, 0, 0x4d3a28, MT.BOARD); leib(2.76, 1.25, 0xd8c3a2);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.bx(0.05, i % 2 ? 0.75 : 0.55, 0.03, Math.sin(a) * 0.42, 2.62 + Math.cos(a) * 0.42 - (i % 2 ? 0.375 : 0.275) + 0.1, 0.03, 0xb59345, MT.PLAIN, 0, 0, -a); }
      k.da(2.2, 0.95, 0.95, 3.1, 0x6d6a64, MT.SCHINDEL, 0.09, 0.12);
      for (const x of [-1.1, 1.1]) k.geo(new THREE.ConeGeometry(0.3, 1.1, 7), 0x2f5a32, MT.PLAIN, x, 0.55, 0.3, 0, 0, 0);
    } else if (art === 'b') { k.bx(0.3, 6.6, 0.3, 0, 0, 0, 0x9b7a55, MT.BOARD); k.bx(3, 0.28, 0.24, 0, 4.9, 0, 0x9b7a55, MT.BOARD, 0, 0, -0.03); k.bx(0.9, 0.3, 0.9, 0, 0, 0, 0xa8a398, MT.STONE); }
    else if (art === 'w') { k.bx(0.26, 5.2, 0.26, 0, 0, 0, 0xf2f2ee); k.bx(2.4, 0.26, 0.24, 0, 3.7, 0, 0xf2f2ee); k.bx(0.8, 0.4, 0.8, 0, 0, 0, 0xb5b0a4, MT.STONE); }
    else if (art === 'k') { k.bx(0.2, 3.9, 0.16, 0, 0, 0, 0x2e2620, MT.BOARD); k.bx(1.5, 0.16, 0.12, 0, 3.15, 0, 0x2e2620, MT.BOARD); leib(3.18, 1.3, 0xd9cdb8); k.da(1.7, 0.6, 0.4, 3.35, 0x2b2623, MT.PLAIN, 0.06, 0.08); k.bx(0.3, 0.18, 0.04, 0, 3.6, 0.1, 0xe6dfcc); }
    else { // Stein: gestufter Sockel, Inschrift, Kreuz mit Christusfigur
      const c = art === 'g' ? 0xb9babb : art === 'm' ? 0xe3e0d8 : 0xa69a85, d = art === 'g' ? 0x8f9193 : art === 'm' ? 0xc7c3b8 : 0x8f836e, m = MT.STONE, u = art === 'g' ? 0.62 : 1.35;
      k.bx(0.95, 0.2, 0.6, 0, 0, 0, d, m); k.bx(0.72, u, 0.42, 0, 0.18, 0, c, m); k.bx(0.56, u * 0.6, 0.02, 0, 0.18 + u * 0.2, 0.215, d); k.bx(0.8, 0.12, 0.5, 0, 0.18 + u, 0, d);
      const y = 0.3 + u; k.bx(0.26, 1.5, 0.2, 0, y, 0, c); k.bx(0.95, 0.26, 0.2, 0, y + 0.85, 0, c); leib(y + 1.02, 0.75, art === 's' ? 0x8b7f6b : 0x4d5a55);
      if (h > 0.4) for (const x of [-0.75, 0.75]) k.geo(new THREE.IcosahedronGeometry(0.38, 1), 0x3f6a34, MT.LAUB, x, 0.3, 0.2, 0, 0, 0);
    }
  },
  bildstock(k, h, art) { // verputztes Kapellchen mit rundbogiger Nische hinter einem Gitter
    if (art === 'k') k.M.scale(_kv.set(1.55, 1.55, 1.55)); const w = 1.5, d = 1.1, H = 2.1, c = 0xf0e6d2, ro = 0xe0aa9c; k.bx(w, 0.35, d + 0.1, 0, 0, 0, 0xb9b0a0, MT.STONE); k.bx(w, H, d - 0.3, 0, 0, -0.15, c, MT.PLASTER);
    for (const q of [-1, 1]) k.bx(0.4, H, 0.3, q * 0.55, 0, 0.4, c, MT.PLASTER); k.bx(w, 0.35, 0.3, 0, H - 0.35, 0.4, c, MT.PLASTER); k.bx(0.7, 1.35, 0.02, 0, 0.4, 0.26, 0x8f8878); k.bx(0.3, 0.85, 0.12, 0, 0.55, 0.3, 0x77604c); k.geo(new THREE.SphereGeometry(0.1, 7, 6), 0xd6bd9c, MT.PLAIN, 0, 1.5, 0.32, 0, 0, 0);
    for (const q of [-1, 1]) { k.bx(0.09, 1.25, 0.03, q * 0.39, 0.35, 0.56, ro); k.bx(0.34, 0.09, 0.03, q * 0.22, 1.66, 0.56, ro, MT.PLAIN, 0, 0, -q * 0.6); } for (let i = -3; i < 4; i++) k.bx(0.02, 1.15, 0.02, i * 0.1, 0.4, 0.54, 0x3a3f40);
    k.geo(new THREE.CylinderGeometry(0.01, 0.87, 1, 3, 1), c, MT.PLASTER, 0, H + 0.34, 0, 0, 0, 0); k.da(w + 0.5, d + 0.5, 0.95, H - 0.12, 0x9a5a40, MT.BIBER, 0.08); k.bx(0.05, 0.5, 0.05, 0, H + 0.85, 0.5, 0x3a3f40); k.bx(0.28, 0.05, 0.05, 0, H + 1.12, 0.5, 0x3a3f40);
  },
  grotte(k) { // Lourdesgrotte: Felsnische mit Efeu, Madonna, Geländer und Blumen
    const r = 0xb3a48a; for (const [x, y, z, a, b] of [[-3, 1.2, -0.4, 1.9, 1.3], [3, 1.2, -0.4, 1.9, 1.3], [-2.4, 3.2, -0.9, 1.7, 1], [2.4, 3.3, -0.9, 1.8, 1], [0, 4.2, -1.1, 2.4, 0.75], [0, 2.2, -4.7, 3.3, 1.2], [-4.4, 0.6, -0.8, 1.6, 1], [4.5, 0.7, -0.8, 1.7, 1]]) k.fels(a, x, y, z, b, r);
    k.B.mt(MT.PLAIN); k.bx(3.6, 3.4, 0.1, 0, 0, -1.2, 0x4d4437); for (const [x, y, z, a] of [[-2.6, 4.6, -0.3, 1.1], [0.4, 5, -0.4, 1.2], [2.8, 4.7, -0.3, 1.2], [-4.3, 2.2, 0.1, 1.1], [4.4, 2.4, 0.1, 1.2]]) k.geo(new THREE.IcosahedronGeometry(a, 1), 0x3d6430, MT.LAUB, x, y, z, 0, 0, 0);
    k.bx(0.8, 0.9, 0.7, 0, 0, -0.7, 0x8f846e, MT.STONE); k.cy(0.13, 0.24, 1.05, 8, 0, 0.9, -0.65, 0xeeeae0); k.geo(new THREE.SphereGeometry(0.13, 8, 6), 0xeeeae0, MT.PLAIN, 0, 2.05, -0.62, 0, 0, 0); k.bx(0.3, 0.07, 0.04, 0, 1.45, -0.45, 0x7f9cc4);
    for (let i = 0; i <= 16; i++) k.bx(0.03, 0.95, 0.03, -2.4 + i * 0.3, 0, 0.9, 0x2d3032); for (const y of [0.15, 0.92]) k.bx(4.8, 0.04, 0.04, 0, y, 0.9, 0x2d3032); for (let i = 0; i < 9; i++) k.geo(new THREE.IcosahedronGeometry(0.2, 0), [0xc83a5a, 0xf0ece4, 0x4b7a3a, 0xe0a030][i % 4], MT.PLAIN, -1.9 + i * 0.47, 0.3, 0.45, 0, 0, 0);
    k.bx(3.2, 0.07, 0.35, -1, 0.45, 2.3, 0x9a7044, MT.BOARD); for (const x of [-2.2, 0.2]) k.bx(0.12, 0.45, 0.3, x, 0, 2.3, 0x8b8578);
  },
  brocken(k, h, a = 0.5) { k.fels(a, 0, a * 0.35, 0, 0.72, 0xc9c1ab); k.fels(a * 0.7, a * 1.5, a * 0.2, (h - 0.5) * 0.6, 0.7, 0xbab29c); },
  stein(k, h, art) {
    if (art === 'e') { // Engel, die Hände vor dem Gesicht
      const c = 0xc9c3b2; k.bx(0.95, 0.2, 0.7, 0, 0, 0, 0xa8a18f, MT.STONE); k.cy(0.26, 0.42, 1.25, 9, 0, 0.18, 0, c); k.cy(0.2, 0.27, 0.45, 9, 0, 1.38, 0, c); k.geo(new THREE.SphereGeometry(0.18, 9, 7), c, MT.PLAIN, 0, 1.98, 0.02, 0, 0, 0); k.bx(0.34, 0.3, 0.12, 0, 1.75, -0.14, 0xb0a894);
      for (const q of [-1, 1]) { k.bx(0.1, 0.42, 0.1, q * 0.19, 1.48, 0.2, c, MT.PLAIN, 0.5, 0, q * 0.35); k.bx(0.24, 1.75, 0.14, q * 0.38, 0.3, -0.2, 0xb8b09c, MT.STONE, 0, 0, q * 0.06); } k.bx(0.6, 0.1, 0.6, 0, 0, 0.95, 0x8e8b7c, MT.STONE); return;
    }
    k.bx(0.8, 1.25, 0.34, 0, -0.1, 0, 0xa9a291, MT.STONE, -0.05, 0, 0.03); k.bx(0.5, 0.35, 0.02, 0, 0.6, 0.16, 0x6a6a62);
  },
  laterne(k, h, art) {
    if (art === 'a') { // alte Laterne: gusseiserner Mast, vierseitiges Glas mit Haube
      const c = 0x24282b; k.cy(0.09, 0.13, 0.7, 8, 0, 0, 0, c); k.cy(0.045, 0.07, 2.5, 6, 0, 0.7, 0, c); k.cy(0.09, 0.05, 0.12, 6, 0, 3.15, 0, c); k.li(0.27, 0.42, 0.27, 0, 3.3, 0); k.geo(new THREE.ConeGeometry(0.29, 0.26, 4), c, MT.PLAIN, 0, 3.85, 0, 0, Math.PI / 4, 0); k.bx(0.05, 0.16, 0.05, 0, 3.95, 0, c);
      for (const x of [-0.15, 0.15]) for (const z of [-0.15, 0.15]) k.bx(0.03, 0.44, 0.03, x, 3.28, z, c); return;
    }
    if (art === 't') { // Tellerleuchte auf rotbraunem Mast
      const c = 0x7a4a44; k.cy(0.05, 0.065, 3.9, 6, 0, 0, 0, c); k.cy(0.09, 0.07, 0.12, 8, 0, 3.85, 0, 0xb8bcbe); k.cy(0.14, 0.12, 0.38, 8, 0, 3.97, 0, 0xe4e6e4); k.cy(0.46, 0.5, 0.05, 12, 0, 4.38, 0, 0xc6cacb); k.cy(0.1, 0.44, 0.1, 12, 0, 4.43, 0, 0xc6cacb); k.li(0.2, 0.02, 0.2, 0, 4.35, 0); return;
    }
    const c = 0x8b9194; k.cy(0.055, 0.085, 5.2, 6, 0, 0, 0, c); k.bx(0.06, 0.06, 0.85, 0, 5.15, 0.38, c); k.bx(0.2, 0.09, 0.55, 0, 5.12, 0.95, 0x6b7174); k.li(0.15, 0.02, 0.45, 0, 5.1, 0.95);
  },
};
// 110-kV-Gittermast mit drei Querträgern, d = Winkel der Leitung; gibt die Aufhängepunkte zurück
const KL_HOCH = [[17.5, 4.6], [21.5, 6.2], [25.5, 4.4]], KL_MITTEL = [[10.4, 0], [9.7, 1.05]];
function kleinMast(k) {
  const c = 0x8d948f, w = (y) => lerp(2.3, 0.45, Math.min(1, y / 27)), Y = [0, 4.5, 8.6, 12.2, 15.2, 17.5, 21.5, 25.5, 29.5];
  for (let i = 0; i < Y.length - 1; i++) {
    const a = Y[i], b = Y[i + 1], p = w(a), q = i === Y.length - 2 ? 0.08 : w(b);
    for (const [s, t] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { k.st([s * p, a - (i ? 0 : 0.8), t * p], [s * q, b, t * q], 0.09, c); const u = -t, v = s; k.st([s * p, a, t * p], [u * q, b, v * q], 0.05, c, MT.PLAIN, 3); k.st([u * p, a, v * p], [s * q, b, t * q], 0.05, c, MT.PLAIN, 3); }
  }
  for (const [y, l] of KL_HOCH) for (const s of [-1, 1]) { for (const z of [-0.4, 0.4]) { k.st([s * 0.4, y, z], [s * l, y + 0.15, 0], 0.06, c, MT.PLAIN, 3); k.st([s * 0.4, y + 1.3, z], [s * l, y + 0.15, 0], 0.05, c, MT.PLAIN, 3); } k.st([s * l, y + 0.1, 0], [s * l, y - 1.4, 0], 0.09, 0x6b4a3a, MT.PLAIN, 5); }
}
function kleinMast20(k) { k.cy(0.13, 0.24, 11.4, 8, 0, -1, 0, 0xaeaca4); k.bx(2.4, 0.12, 0.12, 0, 9.35, 0, 0x7c8285); for (const [y, x] of [[9.47, -1.05], [9.47, 1.05], [10.4, 0]]) k.cy(0.05, 0.07, 0.3, 6, x, y - 0.05, 0, 0x5b3b30); }
// Fachwerkbrücke der Donautalbahn: rostbrauner Bogenträger, Länge L, Bogenhöhe H (0 = nur Blechträger), Schienen auf y = 0
function kleinBahn(k, L, H) {
  const c = 0x6a4030, n = Math.max(2, Math.round(L / 7.2)), W = 2.6, bo = (i) => (H ? 1.6 + (H - 1.6) * Math.sin(Math.PI * i / n) : 0), X = (i) => -L / 2 + L * i / n;
  k.bx(L, 0.18, 2.6, 0, -0.42, 0, 0x7b756b); for (const z of [-0.75, 0.75]) k.bx(L, 0.16, 0.08, 0, -0.24, z, 0x5d544d); for (let i = 0; i < L / 0.9; i += 2) k.bx(0.26, 0.1, 2.5, -L / 2 + 0.45 + i * 0.9, -0.28, 0, 0x4a3a2c);
  for (const s of [-1, 1]) {
    k.bx(L, H ? 0.75 : 1.5, 0.34, 0, H ? -1.1 : -1.5, s * W, c); if (!H) { k.bx(L, 0.05, 0.05, 0, 0.9, s * W, 0x5d666c); continue; }
    for (let i = 0; i < n; i++) { const a = [X(i), bo(i), s * W], b = [X(i + 1), bo(i + 1), s * W]; k.st(a, b, 0.24, c, MT.PLAIN, 4); k.st([X(i), -0.6, s * W], a, 0.13, c, MT.PLAIN, 4); const l = i < n / 2; k.st([X(l ? i : i + 1), bo(l ? i : i + 1), s * W], [X(l ? i + 1 : i), -0.6, s * W], 0.1, c, MT.PLAIN, 4); }
    k.st([X(n), -0.6, s * W], [X(n), bo(n), s * W], 0.13, c, MT.PLAIN, 4);
  }
  if (H) for (let i = 0; i <= n; i++) { k.bx(0.25, 0.4, W * 2, X(i), -1.1, 0, c); if (bo(i) > 6) { k.st([X(i), bo(i), -W], [X(i), bo(i), W], 0.1, c); if (i < n && bo(i + 1) > 6) { k.st([X(i), bo(i), -W], [X(i + 1), bo(i + 1), W], 0.06, c); k.st([X(i), bo(i), W], [X(i + 1), bo(i + 1), -W], 0.06, c); } } }
  for (const s of [-1, 1]) k.bx(3, 14, 6.4, s * (L / 2 + 0.6), -15.2, 0, 0xa39a88, MT.STONE);
}
// Gerade Bauteile zwischen zwei Punkten: +x von a nach b, y = 0 auf der Höhe y
const kleinLinie = (k, a, b, y) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.an((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0])); return l; };
const kleinGel = (k, l, z, y = 0) => { for (const h of [0.55, 1.05]) k.bx(l, 0.05, 0.05, 0, y + h, z, 0x9aa3a4); const n = Math.round(l / 2.2); for (let i = 0; i <= n; i++) k.bx(0.05, 1.05, 0.05, -l / 2 + l * i / n, y, z, 0x9aa3a4); };
// Donauwehr bei der Bäramündung: vier Tafeln zwischen Betonpfeilern, Bediensteg, Häuschen; Einlauf zum Kraftwerkskanal mit Rechenreinigern;
// Fischtreppe am rechten Ufer. Dazu die Schwelle bei der Ziegelhütte
function kleinWehr(k, um, G) {
  const be = 0xb1aca0, st = 0x74807b, gr = 0x93a79d; let L = kleinLinie(k, um([6729.5, 4905]), um([6753, 4888.6]), 627.6);
  k.bx(L + 4, 0.55, 2.7, 0, -0.55, 0, be, MT.CONCRETE); kleinGel(k, L + 4, -1.25); kleinGel(k, L + 4, 1.25);
  for (let i = 0; i <= 4; i++) { const x = -L / 2 + L * i / 4; k.bx(1.1, 9, 4.6, x, -9.5, 0, be, MT.CONCRETE); if (i < 4) { const m = x + L / 8; k.bx(L / 4 - 1, 3, 0.25, m, -5.4, -1, st, MT.METAL); k.bx(L / 4 - 1, 0.5, 2, m, -5.3, 1.2, 0xe4ecee); k.bx(1.5, 0.85, 0.9, m, 0, -0.5, gr); k.bx(L / 4 - 1, 0.12, 0.12, m, 0.55, -0.5, 0x6d7672); for (const q of [-2, 2]) k.bx(0.4, 1.1, 0.5, m + q, 0, -0.5, gr); } }
  for (const x of [-9, 0, 9]) { k.bx(0.09, 3.6, 0.09, x, 0, 1.2, 0x8b9194); k.bx(1.3, 0.08, 0.3, x, 3.6, 1, 0xe4e6e2); }
  k.bx(2.8, 2.7, 2.5, -L / 2 - 3.6, -1.6, 0, 0xdcd8cc, MT.PLASTER); k.bx(3, 0.14, 2.7, -L / 2 - 3.6, 1.1, 0, 0x9a968c); k.bx(0.05, 1.9, 0.9, -L / 2 - 5.02, -1.6, 0.4, 0x7a6748); for (let i = 0; i < 7; i++) k.bx(1.2, 0.3, 0.35, -L / 2 - 1.4, -0.4 - i * 0.28, 1.5 + i * 0.34, be);
  L = kleinLinie(k, um([6741.3, 4866.5]), um([6752.6, 4884.5]), 627.4); k.bx(L, 0.5, 2.6, 0, -0.5, 0, be, MT.CONCRETE); k.bx(L, 5, 0.7, 0, -5.5, 0.8, be, MT.CONCRETE); kleinGel(k, L, -1.2); kleinGel(k, L, 1.2);
  for (const x of [-5, 1.5]) { for (const q of [-1.1, 1.1]) k.bx(0.7, 1.9, 0.8, x + q, 0, -0.4, 0xb4bab6); k.st([x, 1.7, 0.6], [x, 2.6, -1.4], 0.22, 0x9aa3a0); k.st([x, 2.6, -1.4], [x, -1.6, -3.4], 0.16, 0x9aa3a0); k.bx(3, 0.12, 0.5, x, -1.6, -3.3, 0x7b3f33); k.st([x + 1.1, 1.8, -0.4], [x, 2.6, -1.4], 0.1, 0x7d8683); }
  k.bx(0.12, 6, 0.12, -1.7, 0, 0.9, 0x8b9194); k.bx(0.35, 0.3, 0.35, -1.7, 6, 0.9, 0x5a6062);
  for (const [a, b] of [[[6742, 4863.2], [6758.5, 4851.2]], [[6744.8, 4868], [6761.3, 4856]], [[6753.4, 4889], [6757, 4896.5]], [[6757, 4896.5], [6763.5, 4911]]]) { const p = um(a), q = um(b), y = Math.max(th(G, p[0], p[1]), th(G, q[0], q[1])) + 0.35; L = kleinLinie(k, p, q, y); k.bx(L, 4, 0.55, 0, -4, 0, 0xc3bdb0, MT.CONCRETE); kleinGel(k, L, 0); }
  // Fischtreppe: zwei Wände mit Querriegeln, in Stufen von 3 m
  for (const [a, b] of [[[6699.5, 4871.5], [6728.6, 4903.4]], [[6730.4, 4906], [6736.4, 4914.6]]]) {
    const p = um(a), q = um(b), n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3);
    for (let i = 0; i < n; i++) { const c = [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)], d = [lerp(p[0], q[0], (i + 1) / n), lerp(p[1], q[1], (i + 1) / n)], y = Math.max(th(G, c[0], c[1]), th(G, d[0], d[1])) + 0.5; L = kleinLinie(k, c, d, y); for (const z of [-1.25, 1.25]) k.bx(L + 0.05, 2.4, 0.4, 0, -2.4, z, 0xc6c1b5, MT.CONCRETE); k.bx(0.25, 1.6, 2.2, 0, -1.9, 0, 0xa29d92); k.bx(L, 0.05, 2.1, 0, -0.8, 0, 0x2f4448); }
  }
  const a = um([7202.5, 6749.3]), b = um([7229, 6732]); L = kleinLinie(k, a, b, 616.2); k.bx(L, 1.6, 1.1, 0, -1.6, 0, 0xa59c88, MT.STONE); k.bx(L * 0.55, 0.14, 1.3, -L * 0.16, -0.32, 1, 0xeef2f2); k.bx(3, 1.4, 1.6, -L / 2 - 2.6, -0.8, 0, 0xb9b2a2, MT.STONE); k.bx(2.4, 2.4, 2.2, -L / 2 - 8.5, -0.2, 0, 0xdcd8cc, MT.PLASTER); k.bx(2.8, 0.14, 2.6, -L / 2 - 8.5, 2.2, 0, 0x8f8a80);
}
// Naturbühne Steintäle: Sitzreihen aus Bohlen auf Steinstufen im Halbrund vor der Bühne
function kleinBuehne(k, um, G, S) {
  // 14 leicht gebogene Reihen am Nordhang: Trockenmauer, darauf graue Bretter mit Lehne; Blick nach Süden zur Spielfläche
  const g = [0, 13].map((r) => [-6, -2, 2, 6].reduce((s, x) => { const p = um([7262.4 + x - r * 0.18, 5904 + r * 0.92 - x * 0.2]); return s + S.groundH(p[0], p[1]) / 4; }, 0));
  for (let r = 0; r < 14; r++) for (let i = -2; i <= 2; i++) { const x = i * 3.3, q = um([7262.4 + x - r * 0.18, 5904 + r * 0.92 - x * 0.2 - i * i * 0.12]), y = lerp(g[0], g[1], r / 13); k.an(q[0], y, q[1], 0.2 + i * 0.07); k.bx(3.36, 2.6, 0.75, 0, -2.5, -0.2, r % 3 ? 0x9a9582 : 0x8b8c6a, MT.STONE); k.bx(3.3, 0.06, 0.36, 0, 0.42, 0.05, 0x8d9296); k.bx(3.3, 0.24, 0.05, 0, 0.6, -0.18, 0x7d8387); for (const u of [-1.3, 0, 1.3]) k.bx(0.08, 0.75, 0.08, u, 0.05, -0.15, 0x5f6569); }
}
const kleinWeg = (d) => !!CURMAP && (CURMAP.id === 'donautal' || CURMAP.id === 'fridingen') && d.w < 15 && KLEIN_FERN.weg.some((q) => { const p = CURMAP.id === 'donautal' ? q : friUm(q); return Math.hypot(p[0] - d.x, p[1] - d.z) < 4; });

Object.assign(S3, {
  // Listen der Karte: Kleines je Kachel, Laternen an den Straßen der Orte
  kleinPrep() {
    const M = CURMAP; if (this.kleinM === M) return this.kleinL; this.kleinM = M; this.kleinL = null;
    if (!M || (M.id !== 'donautal' && M.id !== 'fridingen')) return null;
    const um = M.id === 'donautal' ? (q) => q : friUm, T = new Map(), S = 256, drin = (x, z) => x > 20 && z > 20 && x < WORLD - 20 && z < WORLD - 20;
    const da = (art, x, z, zu, ry) => { if (!drin(x, z)) return; const k = Math.floor(z / S) * 256 + Math.floor(x / S); let L = T.get(k); if (!L) T.set(k, (L = [])); L.push([art, x, z, zu, ry]); };
    for (const art in KLEIN) for (const e of KLEIN[art]) { const [x, z] = um(e); da(art, x, z, e[2]); }
    const TG = (T.garten = new Map()); for (const [x, z, zu] of gartenListe(um)) { if (!drin(x, z)) continue; const k = Math.floor(z / GARTEN_S) * 1024 + Math.floor(x / GARTEN_S); let L = TG.get(k); if (!L) TG.set(k, (L = [])); L.push(['garten', x, z, zu, 0]); } // Vorgärten (gaerten.js): eigene, kleinere Kacheln mit zwei Stufen
    for (const [cx, cz, R] of KLEIN_LICHT.orte) {
      const [ox, oz] = um([cx, cz]), [ax, az] = um(KLEIN_LICHT.alt), [tx, tz] = um(KLEIN_LICHT.teller), ist = [];
      for (const r of M.roads) {
        if (r.w < 4) continue; let rest = 12, s = r.p.length % 2 ? 1 : -1;
        for (let i = 0; i < r.p.length - 1; i++) {
          const [x0, z0] = r.p[i], [x1, z1] = r.p[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.5) continue; const ux = (x1 - x0) / l, uz = (z1 - z0) / l; let t = rest;
          for (; t < l; t += KLEIN_LICHT.ab) {
            const q = r.w / 2 + 1.7, x = x0 + ux * t - uz * q * s, z = z0 + uz * t + ux * q * s; if (Math.hypot(x - ox, z - oz) > R || Maps.onRoad(M, x, z, 0.4) || ist.some((p) => Math.abs(p[0] - x) + Math.abs(p[1] - z) < 24)) continue;
            ist.push([x, z]); da('laterne', x, z, Math.hypot(x - ax, z - az) < KLEIN_LICHT.alt[2] ? 'a' : Math.hypot(x - tx, z - tz) < KLEIN_LICHT.teller[2] ? 't' : 'n', Math.atan2(uz * s, -ux * s)); s = -s;
          }
          rest = t - l;
        }
      }
    }
    return (this.kleinL = T);
  },
  // wo keine Bäume gezeichnet werden: Bahnbrücken, Wehr, Turm und Bühne (buildTrees)
  kleinMarken(mark) {
    if (!this.kleinPrep()) return; const um = CURMAP.id === 'donautal' ? (q) => q : friUm, li = (a, b, r) => { a = um(a); b = um(b); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5); for (let i = 0; i <= n; i++) mark(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), r); };
    for (const [a, b, c, d] of KLEIN_FERN.bahn) li([a, b], [c, d], 5); li([6699, 4871], [6738, 4917], 3); li([6728, 4906], [6756, 4887], 5); li([6741, 4866], [6753, 4886], 5); li([6937, 4247], [6938, 4248], 7); li([6825, 5986], [6826, 5987], 5); li([7256, 5909], [7268, 5907], 8); li([7252, 5923], [7274, 5919], 7); li([6573, 6902], [6582, 6897], 4); li([7959, 4817], [7963, 4820], 4); li([5879, 6085], [5890, 6093], 4); this.sportMarken(mark); li([5917, 6111], [5947, 6093], 9); li([5922, 6119], [5944, 6106], 9); li([5883, 6123], [5891, 6121], 3);
  },
  // Lage eines Gegenstands: neben der Fahrbahn, Vorderseite zur Straße oder talwärts
  kleinOrt(e) {
    let [art, x, z, zu, ry] = e; const M = CURMAP;
    if (art === 'laterne') { for (let i = 0; i < 6 && Maps.bodenAt(M, x, z) === 1; i++) { x -= Math.sin(ry) * 0.5; z -= Math.cos(ry) * 0.5; } return [x, z, ry]; } // der wirkliche Asphalt reicht oft weiter als die Linie der Karte
    if (zu === 'k' && art === 'bildstock') ry = Math.PI / 2; else if (KL_FEST[art] != null) return [x, z, KL_FEST[art]];
    if (ry == null) {
      const s = Maps.roadSeg(M, x, z, 9), an = s && art !== 'hochsitz' && art !== 'tisch';
      if (an) {
        const [d, t] = distSeg(x, z, s[0], s[1], s[2], s[3]), px = s[0] + (s[2] - s[0]) * t, pz = s[1] + (s[3] - s[1]) * t; let nx = x - px, nz = z - pz, l = Math.hypot(nx, nz);
        if (l < 0.3) { l = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1; nx = -(s[3] - s[1]) / l; nz = (s[2] - s[0]) / l; } else { nx /= l; nz /= l; }
        const min = s[4] + (art === 'bus' ? 0.9 : art === 'weiser' ? 0.7 : art === 'gel' || art === 'zaun' ? 0.45 : 1.3); if (d < min) { x = px + nx * min; z = pz + nz * min; } ry = Math.atan2(-nx, -nz);
      }
      if (art === 'bank' && zu != null) ry = Math.PI - zu * Math.PI / 180;
      else if (!an) { const gx = th(this.G, x + 8, z) - th(this.G, x - 8, z), gz = th(this.G, x, z + 8) - th(this.G, x, z - 8); ry = Math.hypot(gx, gz) > 0.4 ? Math.atan2(-gx, -gz) : hash01(Math.round(x), Math.round(z), 5) * 6.28; }
    }
    return [x, z, ry];
  },
  // Häuser rasten nicht: steht dort eins (Laternen in engen Gassen, ungenaue Lage)?
  kleinFrei(x, z, r) {
    if (this.ortFrei && !this.ortFrei(x, z)) return false;
    const D = this.kleinD || (this.kleinD = { d: null, g: new Map() }), dec = this.G.village && this.G.village.decor || this.G.decor, S = 32;
    if (D.d !== dec || D.n !== dec.length) { D.d = dec; D.n = dec.length; D.g.clear(); for (const o of dec) { if (kleinWeg(o)) continue; const R = Math.hypot(o.w, o.d) / 2 + 1; for (let j = Math.floor((o.z - R) / S); j <= (o.z + R) / S; j++) for (let i = Math.floor((o.x - R) / S); i <= (o.x + R) / S; i++) { const k = j * 1024 + i, L = D.g.get(k); if (L) L.push(o); else D.g.set(k, [o]); } } }
    for (const o of D.g.get(Math.floor(z / S) * 1024 + Math.floor(x / S)) || []) { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), dx = x - o.x, dz = z - o.z; if (Math.abs(dx * c - dz * s) < o.w / 2 + r && Math.abs(dx * s + dz * c) < o.d / 2 + r) return false; }
    return true;
  },
  // je Bild: Kacheln in Reichweite bauen (eine Zeitscheibe), ferne freigeben
  kleinStep() {
    const O = this.kleinPrep(), R = O ? this.gruenR() : 0, L = this.kleinT || (this.kleinT = new Map()), LG = this.kleinG || (this.kleinG = new Map());
    if (this.kleinO !== O || !R) { for (const M of [L, LG]) { for (const g of M.values()) if (g.grp) this.drop(g.grp); M.clear(); } this.kleinO = O; if (!R) return; }
    const p = this.camera.position, key = this.G.season + this.gruenVer + '/' + (this.levelsSeen || 0), S = 256; let best = null;
    const i0 = Math.max(0, Math.floor((p.x - R) / S)), i1 = Math.floor((p.x + R) / S), j0 = Math.max(0, Math.floor((p.z - R) / S)), j1 = Math.floor((p.z + R) / S);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * 256 + i, T = O.get(k); if (!T) continue; const x = (i + 0.5) * S, z = (j + 0.5) * S, d = Math.hypot(x - p.x, z - p.z) - S * 0.7; if (d > R) continue;
      let g = L.get(k); if (!g) L.set(k, (g = { grp: null, key: '', job: null, x, z })); if (g.key !== key && (!best || d < best.d)) best = { g, T, d, key };
    }
    for (const [k, g] of L) if (Math.hypot(g.x - p.x, g.z - p.z) - S * 0.7 > R * 1.25) { if (g.grp) this.drop(g.grp); L.delete(k); }
    // Vorgärten: nah mit Blättern, Halmen und allen Stäben, weiter weg einfacher gebaut (gartenGrob); die alte Kachel bleibt stehen, bis die neue fertig ist
    const RF = this.photo ? 1e9 : this.Q.close + 25;
    for (const [k, T] of O.garten) {
      const x = ((k % 1024) + 0.5) * GARTEN_S, z = (Math.floor(k / 1024) + 0.5) * GARTEN_S, d = Math.hypot(x - p.x, z - p.z) - GARTEN_S * 0.7; let g = LG.get(k);
      if (d > R * (g ? 1.25 : 1)) { if (g) { if (g.grp) this.drop(g.grp); LG.delete(k); } continue; }
      if (!g) { LG.set(k, (g = { grp: null, key: '', job: null, x, z, y: this.groundH(x, z), fein: false })); }
      const e = Math.hypot(Math.max(0, d), p.y - g.y); g.fein = e < RF * (g.fein ? 1.25 : 1);
      const ks = key + (g.fein ? 'f' : 'g'); if (g.key !== ks && (!best || d < best.d)) best = { g, T, d, key: ks, grob: !g.fein };
    }
    this.kleinOffen = !!best; if (!best) return;
    // mindestens gut 1 ms je Bild: sonst kommt nach einem Wechsel der Jahreszeit, wenn alles nachlädt, nur ein Stück je Bild dazu
    const g = best.g, T = best.T, until = Math.max(this.bgUntil(2.5), performance.now() + 1.2); if (!g.job || g.job.key !== best.key) { g.job = { key: best.key, i: 0, k: new Klein() }; g.job.k.B.gr = new Gruen(); } gartenGrob = !!best.grob;
    for (const J = g.job; J.i < T.length; J.i++) {
      if (J.i && performance.now() > until) return;
      const e = T[J.i], [x, z, ry] = this.kleinOrt(e), h = hash01(Math.round(x), Math.round(z), 91); if (!(e[0] === 'garten' || this.kleinFrei(x, z, e[0] === 'laterne' ? 0.3 : 0.1)) || (e[0] !== 'pavillon' && inLake(x, z))) continue;
      J.k.an(x, this.groundH(x, z) - 0.03, z, ry); KLEIN_BAU[e[0]](J.k, h, e[3], x, z, ry);
    }
    if (g.grp) this.drop(g.grp); const k = g.job.k, grp = (g.grp = new Bund()); g.key = best.key; g.job = null;
    const laub = k.B.gr.build(); if (laub) { const m = new THREE.Mesh(laub, this.matHecke); m.castShadow = !this.isMobile(); m.receiveShadow = true; grp.add(this.schattenHuelle(m)); }
    if (!k.B.empty) { const m = new THREE.Mesh(k.B.build(), this.matBody); m.castShadow = m.receiveShadow = true; grp.add(m); } if (!k.W.empty) grp.add(new THREE.Mesh(k.W.build(), this.matWin)); if (!k.F.empty) { const m = new THREE.Mesh(k.F.build(), this.matBelag); m.receiveShadow = true; grp.add(m); }
    grp.messen().traverse((o) => { o.matrixAutoUpdate = false; }); this.root.add(grp); this.castersDirty = true; for (const m of grp.children) if (m.material !== this.matHecke) this.feinSort(m, 0.8);
  },
  // Großes: Masten, Leitungen, Bahnbrücken und Turm; neu, wenn sich Gelände oder Gebautes ändert (syncAll)
  kleinFern() {
    if (this.kleinF) { this.drop(this.kleinF); this.kleinF = null; } if (!this.kleinPrep()) return;
    const um = CURMAP.id === 'donautal' ? (q) => q : friUm, grp = (this.kleinF = new THREE.Group()), k = new Klein(), dr = [], G = this.G, drin = (p) => p[0] > 30 && p[1] > 30 && p[0] < WORLD - 30 && p[1] < WORLD - 30, frei = (x, z) => !this.ortFrei || this.ortFrei(x, z);
    const seil = (a, b, hang) => { let v = a; for (let i = 1; i <= 10; i++) { const t = i / 10, w = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - hang * 4 * t * (1 - t), lerp(a[2], b[2], t)]; dr.push(...v, ...w); v = w; } };
    const leitung = (P, hoch) => {
      let vor = null; P = P.map(um);
      for (let i = 0; i < P.length; i++) {
        const [x, z] = P[i]; if (!drin(P[i])) { vor = null; continue; }
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], la = Math.hypot(x - a[0], z - a[1]) || 1, lb = Math.hypot(b[0] - x, b[1] - z) || 1, ry = -Math.atan2((x - a[0]) / la + (b[0] - x) / lb, (z - a[1]) / la + (b[1] - z) / lb) * -1, y = this.groundH(x, z), c = Math.cos(ry), s = Math.sin(ry);
        const kurz = hoch && P.length < 4 && i; k.an(x, y, z, ry, kurz ? 0.45 : 1); if (frei(x, z)) (hoch ? kleinMast : kleinMast20)(k);
        const f = kurz ? 0.45 : 1, H = hoch ? [...KL_HOCH.flatMap(([yy, l]) => [[-l, yy - 1.4], [l, yy - 1.4]]), [0, 29.5]] : [[0, 10.6], [-1.05, 9.7], [1.05, 9.7]], pk = H.map(([l, yy]) => [x + c * l * f, y + yy * f, z - s * l * f]);
        if (vor) pk.forEach((q, n) => seil(vor[n], q, Math.min(12, la * la / (hoch ? 9000 : 11000)))); vor = pk;
      }
    };
    for (const P of KLEIN_FERN.hoch) leitung(P, true); for (const P of KLEIN_FERN.mittel) leitung(P, false);
    for (const [x0, z0, x1, z1, H] of KLEIN_FERN.bahn) {
      const a = um([x0, z0]), b = um([x1, z1]); if (!drin(a) || !drin(b)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ya = th(G, a[0] - ux * 4, a[1] - uz * 4), yb = th(G, b[0] + ux * 4, b[1] + uz * 4);
      k.M.makeRotationFromEuler(new THREE.Euler(0, -Math.atan2(uz, ux), Math.atan2(yb - ya, L), 'YXZ')).setPosition((a[0] + b[0]) / 2, (ya + yb) / 2 + 0.55, (a[1] + b[1]) / 2); kleinBahn(k, L + 2, H);
    }
    { const p = um([6741, 4897]); if (drin(p) && frei(p[0], p[1])) kleinWehr(k, um, G); const q = um([7265, 5905]); if (drin(q) && frei(q[0], q[1])) kleinBuehne(k, um, G, this); }
    this.sportBau(k, dr, grp);
    if (!k.B.empty) { const m = new THREE.Mesh(k.B.build(), this.matBody); m.castShadow = m.receiveShadow = true; grp.add(m); }
    if (dr.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dr, 3)); grp.add(new THREE.LineSegments(g, this.kleinDraht || (this.kleinDraht = new THREE.LineBasicMaterial({ color: 0x4a4f52, transparent: true, opacity: 0.55, depthWrite: false })))); }
    grp.updateMatrixWorld(true); grp.traverse((o) => { o.matrixAutoUpdate = false; }); this.root.add(grp); this.castersDirty = true;
  },
});

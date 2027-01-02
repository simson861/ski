'use strict';
// Spieldaten und Konstanten (alle Längen in Metern)

// Weltmaße: fiktive Karte 6,4 km; echte Karten setzen ihre Werte über setWorld()
let WORLD = 6400;              // Kantenlänge des Geländes
const HN = 257;                // Höhenpunkte pro Seite
let CELL = WORLD / (HN - 1);   // 25 m (echte Karten bis 50 m)
let PLAY_MIN = 700, PLAY_MAX = 5700;  // bebaubarer Bereich
let PARCEL = 1000;
const PARCELS = 5;             // 5×5 Grundstücke
let BASE_ALT = 1000;           // Höhe des Talbodens bzw. Hauptorts
const VILLAGE = { x: 3200, z: 5480 };
const SPAWN = { x: 3200, z: 5380 };
let VALLEY_Z = 4780;           // fiktive Karte: ab hier Talboden
const LAKE = { x: 2080, z: 5470, r: 165 };     // Bergsee im Tal (nur fiktive Karte)
let CURMAP = null;             // geladene echte Karte (oder null für die fiktive)
// Laubbäume (Buche, Ahorn) als Mischwald unterhalb dieser Höhe in Metern; nur Grafik, die Baumliste bleibt gleich.
// Ohne Eintrag: Alpentäler bis 1000 m, Fantasieberg bis 1150 m. Donautal und Fridingen: Buchenwald der Alb.
const LEAF_ALT = { donautal: 99999, fridingen: 99999, feldberg: 1350, sonnenkopf: 1100, montafon: 1050 };
// Hauptwind für den Schnee (x, z: die Richtung, in die er weht; Westwind): Triebschnee im Lee hinter Graten, weniger auf
// der Luvseite, Windgangeln quer dazu. Nur Grafik (S3.reliefShade, Gelände-Shader).
const SNOW_WIND = [0.92, 0.38];
// Breite der Feldwege (M.tracks) in Metern: Bodentextur und Straßenband
const TRACK_W = 3;
const leafAlt = () => (CURMAP ? LEAF_ALT[CURMAP.id] ?? 1000 : 1150);
// Besondere echte Gebäude je Karte: Das OSM-Haus bei `at` bekommt ein eigenes Modell (makeLandmark in models.js); weitere
// OSM-Häuser im Umkreis r gehören dazu (Anbauten) und werden nicht gezeichnet. Die Lage kommt aus den Kartendaten.
// Neues Modell: Eintrag hier, Grundfläche in LANDMARK_FOOT, Fall in makeLandmark.
const LANDMARKS = {
  donautal: [{ id: 'antoni', at: [7031, 5981], r: 22 }, { id: 'antoniGarage', at: [7002, 5953], r: 5 }],
  fridingen: [{ id: 'antoni', at: [3943, 6592], r: 22 }, { id: 'antoniGarage', at: [3913, 6564], r: 5 }],
};
// Grundfläche der Modelle in Hauskoordinaten [Mitte x, Mitte z, Länge, Tiefe]: wird eingeebnet (Hof), sonst steckt das Haus im Hang
const LANDMARK_FOOT = { antoni: [-3.25, 1.75, 28, 13.5], antoniGarage: [0, 0, 10.5, 8] };
// Felsen nach dem Geländemodell (Maps.felsPrep): Teile je Rasterfeld und Klasse (wie in tools/maps/build.js); ab FELS_KAHL Neigung
// (1 = 45°) steht kein Baum mehr
const FELS_R = [0, 4, 8, 16, 32], FELS_KAHL = 1.25;
// Echte Häuser von Fridingen, die ein eigenes Modell nach Fotos haben (FRIDINGEN in fridingen.js): Mitte x, z und Drehung des
// Modells, Länge × Tiefe der Grundfläche, Trauf- und Firsthöhe über dem Boden (amtliches 3D-Gebäudemodell LoD2 des LGL),
// dahinter die höchste Stelle (Turm), falls höher als der First. Koordinaten der Karte donautal; genVillage (townModels)
// ersetzt damit die OSM-Häuser, die auf dieser Fläche stehen. Es wird nichts eingeebnet.
const FRIDINGEN_AT = {
  rathaus: [6664.0, 5846.1, -1.452, 24.4, 12.1, 9.9, 15.8, 20], martinus: [6645.4, 5881.4, -1.462, 40, 18, 10.9, 18.1, 40.6],
  schloss: [6529.2, 5756.2, -1.178, 13.9, 11.4, 12.3, 19.2, 26.7], scharfeck: [6666.6, 5764.9, 0.12, 13.8, 10.5, 7.8, 14],
  oberestor5: [6680.7, 5766.1, 0.1, 15.5, 11.4, 7.7, 13.7], gemeindehaus: [6415.9, 5842.0, -0.652, 17, 18.3, 10.6, 17.6],
  kirchplatz8: [6664.6, 5819.0, 0.13, 12.9, 11.5, 8.6, 16.6], zehnt1: [6520.1, 5822.6, -0.25, 17.3, 10.4, 7.7, 14.6],
  zehnt2: [6505.8, 5837.8, -1.352, 9.5, 5.9, 6.9, 10.9], unterestor1: [6499.0, 5834.9, -1.362, 11.6, 8.7, 7.6, 14.3],
  zehnt4: [6553.2, 5840.8, 0.14, 14.4, 11.9, 9, 16.7], zehnt6: [6569.1, 5843.9, 0.2, 18.9, 12.6, 8.7, 16.6],
  mittlere8: [6565.5, 5816.3, -0.085, 20.8, 11.6, 7.1, 15.1], hintere20: [6620.9, 5882.4, 0.2, 13, 9.1, 7.3, 13.2],
  mittlere19: [6679.2, 5794.9, 0.16, 14.5, 10.8, 7.5, 14.7], mittlere21: [6696.0, 5796.3, 0.11, 12.3, 11, 5.8, 11.4],
  schlossgasse14: [6557.6, 5753.0, 0.19, 17.2, 11.9, 5.3, 12.6], schlossgasse22: [6523.1, 5769.1, -1, 11.5, 10, 6.2, 11.1],
  loewen: [6542.9, 5796.2, -0.1, 18.9, 11.5, 7.7, 15.1], anna: [6184.9, 5808.7, 0.25, 18.3, 15.3, 5.2, 10.1, 15.7],
  bahnhof: [6862.9, 4560.6, 0.16, 17.5, 9.8, 10.7, 13.8],
};
// Mühlheim an der Donau und Schloss Bronnen (MUEHLHEIM in muehlheim.js). Trauf- und Firsthöhe zählen hier vom höheren Boden am
// Haus (Straßenseite), nicht wie im Gebäudemodell vom tiefsten Punkt: Die Oberstadt steht am Hang.
const MUEHLHEIM_AT = {
  rathaus_m: [3406.8, 5330.8, 0.56, 20.6, 7.6, 7.6, 13.1, 20.2], tor_m: [3334.4, 5451.7, 0.37, 7.3, 7.7, 9.8, 15.3, 17.1],
  alttor_m: [3341.2, 5457.0, 0.36, 13.3, 21.1, 7.4, 12.6], berg14_m: [3354.1, 5456.5, 0.36, 15.2, 10.2, 13.6, 18],
  haupt3_m: [3325.0, 5445.7, 0.42, 15.2, 9.1, 7.7, 13.1], vorderes_m: [3355.0, 5283.3, -0.852, 20.4, 20.4, 10.2, 19.2],
  schloss2_m: [3360.8, 5266.2, -0.862, 13.1, 6.9, 5.6, 9.2], hinteres_m: [3417.8, 5181.7, -0.942, 34.4, 28.6, 11.4, 17.8, 21.7],
  remise_m: [3407.3, 5236.1, -1.102, 33.3, 15.5, 6.8, 16.3], magdalena_m: [3294.9, 5379.4, -0.532, 36.9, 19.3, 8.3, 19.4, 32.4],
  sebastian_m: [3501.9, 5261.3, 0.48, 12.5, 7.2, 4.7, 9.1, 15.9], gallus_m: [3627.1, 4049.3, -0.182, 19.9, 11, 6.2, 10.9, 16.7],
  velts_m: [3610.1, 4040.4, -0.182, 11.5, 5.3, 5.8, 9.2], mesner_m: [3610.5, 4073.7, 1.52, 11.2, 9.3, 5.4, 10.8],
  haupt31_m: [3391.7, 5303.8, -1.102, 14, 13.6, 9, 16.4], haupt29_m: [3379.4, 5323.7, -1.082, 9.3, 16.4, 6.8, 16],
  haupt27_m: [3375.6, 5332.1, -1.092, 9.4, 16.4, 6.4, 15.6], haupt19_m: [3360.6, 5359.3, -1.082, 10.8, 15.3, 9.4, 16.9],
  haupt17_m: [3355.2, 5369.7, -1.092, 13, 16.4, 8.8, 16.8], haupt14_m: [3401.5, 5342.6, -1.102, 10.3, 14.1, 7.2, 14],
  haupt18_m: [3414.1, 5317.5, -1.172, 13.7, 12.3, 7.6, 15.6], hirsch_m: [3376.9, 5394.5, -1.102, 24.2, 18.6, 8.3, 15.5],
  vogt_m: [3426.1, 5342.2, -1.322, 6.1, 6.6, 5.9, 9.3], haupt39_m: [3409.3, 5267.2, -1.142, 8, 14.2, 6.8, 12.7],
  haupt41_m: [3413.7, 5259.6, -1.132, 9.6, 13, 10.7, 13.3], haupt37_m: [3406.8, 5275.0, -1.122, 9.2, 12, 7.2, 12.8],
  kirch7_m: [3326.4, 5347.2, -1.002, 14.8, 12.2, 9.2, 13], kurze8_m: [3400.9, 5409.6, -1.142, 8.6, 9.8, 5.6, 9.9],
  schloss8_m: [3382.0, 5285.5, 0.47, 15.6, 7.7, 12.4, 14.8], bahnhof_m: [3062.1, 4880.9, -0.842, 17.8, 10.1, 10.7, 13.8],
  halden1_m: [3257.9, 5382.6, -0.782, 9, 8.8, 5.3, 9.6], halden3_m: [3262.5, 5376.9, -0.782, 5.7, 7.4, 4.6, 8.9],
  halden5_m: [3267.6, 5372.5, -0.782, 8.1, 8.8, 5.2, 10.1], halden7_m: [3272.9, 5367.1, -0.782, 6.9, 8.6, 6.4, 9.6],
  hotel_m: [3291.8, 5472.3, -0.881, 27.2, 11.8, 8.9, 13.6, 0, 0, [[3292, 5465], [3287, 5480]]], stetten_m: [2053.4, 5708, -0.57, 36, 16, 10, 18.5, 40.4, 0, [[2053, 5706]]],
  bronnen_m: [9231.0, 4760.2, 0.36, 11.2, 11, 9.4, 15, 16.2], bronnenhaus_m: [9185.6, 4745, 0.26, 11.6, 6.4, 5.4, 9.8, 0, 785.4], bronnenkap_m: [9208.8, 4767.5, 0.62, 5.6, 5.2, 3.6, 6.6, 9.4],
};
// Kloster und Ort Beuron, Jägerhaus, Ziegelhütte, Burg Wildenstein, Ruine Kallenberg (Modelle in beuron.js). Zusätzlich möglich:
// neunter Wert = feste Nullhöhe in m über NN (aneinandergebaute Flügel, Burgen; sie sind Denkmal und können keiner Piste weichen),
// zehnter Wert = Lage weiterer OSM-Häuser, die in diesem Modell stecken (auch leer: das Modell steht ohne OSM-Haus da)
const BEURON_AT = {
  kirche_b: [9297.5, 2378.9, 0.06, 62.1, 18.3, 15.9, 26.3, 42, 627, [[9287, 2389]]], gnaden_b: [9302.8, 2360.6, 0.06, 15.6, 18.9, 11.5, 18.6, 0, 627],
  mittel_b: [9309.3, 2424.7, -1.522, 71.7, 13, 13.6, 22.1, 0, 627], suedfl_b: [9285.9, 2469.4, 0.06, 73.4, 13, 14.2, 22, 26.5, 627],
  klerikat_b: [9254.7, 2497.4, -1.512, 46.8, 11, 8.25, 13.3, 0, 627], biblio_b: [9258.5, 2527.6, 0.06, 25.1, 12.9, 15.2, 21.9, 26.5, 627],
  refekt_b: [9336.3, 2436.4, 0.03, 42.3, 11, 15.5, 20, 0, 627], gaeste_b: [9355.5, 2453.2, 0.06, 28.5, 41.8, 13.6, 21.5, 26, 627],
  pforte_b: [9331.4, 2467, 0.06, 18.6, 9.8, 6.6, 6.9, 0, 627, [[9326, 2467]]], kunst_b: [9349.7, 2405.3, 1.08, 27.2, 9.6, 8.8, 12.5, 0, 627, [[9350, 2407]]],
  kunst2_b: [9353.9, 2422.7, -1.512, 14, 8.9, 8.4, 9.9, 0, 627, [[9353, 2426]]], gruft_b: [9253.7, 2362.4, -1.2, 3.7, 3.7, 3.2, 5.2, 0, 626.5, [[9253, 2363]]],
  laden_b: [9254.9, 2395.7, 0.07, 28.3, 10, 3.1, 4.2, 0, 627, [[9254, 2396]]], ostgang_b: [9317, 2510.9, -1.512, 66, 8.4, 9.4, 11.4, 0, 627, [[9318, 2506]]],
  schreiner_b: [9295.6, 2531.2, 0.058, 28.1, 10.5, 10, 14.2, 0, 627, [[9301, 2531]]], schneider_b: [9295, 2548.5, 1.35, 16.1, 13.3, 11.2, 17.7, 0, 627, [[9296, 2546]]],
  verlag_b: [9348.9, 2502.8, 1.53, 26.2, 11.4, 9.3, 16.4, 0, 627], verlag2_b: [9347.6, 2529.9, 1.53, 28.1, 12.2, 11.1, 17.8, 0, 627],
  arkaden_b: [9239.8, 2525.2, 0.06, 4, 146, 0.4, 1.2, 8, 624.8, [[9239, 2596]]], garten_b: [9286, 2499.5, 0.06, 44, 42, 0.6, 1, 3, 628.5, []],
  betrieb_b: [9316, 2580, -0.105, 63, 15.2, 6.4, 9.8, 12.1, 630.5, [[9319, 2577]]],
  wild_b: [11672, 1905, 0, 54, 62, 8, 18, 20.6, 805.5, [[11682, 1898], [11655, 1909], [11677, 1899], [11680, 1925], [11658, 1885]]], wildvor_b: [11672, 1963.3, -0.162, 99.1, 16.9, 8, 9.6, 13.6, 807, [[11671, 1965]]],
  wildhof_b: [11633.7, 2012.2, 1.26, 14.9, 8.3, 4.1, 8.7, 0, 808.6, [[11632, 2011]]], kallen_b: [7795.2, 7048.6, -0.282, 38.2, 24.2, 16, 16.2, 21, 764.2, [[7781, 7056]]],
  bruecke_o: [9073.5, 2164, 0.65, 46, 5.6, 3.6, 6.2, 0, 611.6, []], steg_o: [8812, 4737, -0.266, 34, 1.6, 0.4, 0.6, 1, 611.3, []],
};
// Wohn- und Gasthäuser des Orts, der Höfe und am Jägerhaus: feste Nullhöhe wie oben, sie können aber weichen wie jedes andere Haus
const BEURON_ORT_AT = {
  pelikan_o: [9399.3, 2451.3, 1.54, 43.4, 20, 8.5, 14.7, 0, 628.1], pelneb_o: [9402.1, 2425.1, 1.54, 13.9, 24.1, 2.6, 6.3, 0, 626.5], abort_o: [9388.8, 2407.7, -0.492, 6.2, 5, 3.6, 5.8, 0, 624.8],
  brau_o: [9361.8, 2378.8, 0.98, 26.8, 15, 3.4, 7.9, 0, 624.9], schule_o: [9324.4, 2285.3, -0.772, 22.1, 13.8, 7.3, 9.9, 0, 616.7], feuerw_o: [9389.1, 2271.1, 0.8, 16.8, 12.3, 4.8, 8.3, 0, 615.6],
  scheuer_o: [9395.2, 2329.8, 0.84, 47.4, 13.2, 3.6, 6.6, 8, 617.1], villa_o: [9376.9, 2578.7, 0.12, 13, 10.7, 8.4, 13.2, 14, 634.9], schaefer_o: [9489.6, 2541.3, 1.22, 15.9, 13.2, 9, 15.1, 0, 618.6],
  stern_o: [9420.6, 2541.9, 1.27, 37.8, 14.1, 5.4, 9.9, 0, 629.2], pilger_o: [9448.6, 2541.9, 1.27, 40.3, 21.8, 11.6, 18.4, 0, 627.1], pneben_o: [9428.4, 2581, 1.4, 31.2, 27.2, 3.4, 7, 8, 631.8],
  haertl_o: [9439.3, 2473, -0.672, 25.5, 17.5, 10.4, 15.6, 0, 625.3], wolter3_o: [9445.6, 2491.8, 0.83, 21.8, 12.4, 7.5, 11.5, 0, 624.3, []], wolter2_o: [9390.8, 2492, -0.012, 10.3, 13.1, 5.2, 10.6, 0, 629.4],
  gregor_o: [9503.7, 2572.4, 1.24, 30.2, 27.5, 12, 17.1, 0, 619.4], wolter11_o: [9521.5, 2616.3, -1.122, 14.5, 21.8, 6.4, 10.2, 0, 618.2], wolter12_o: [9470.5, 2582.1, -0.312, 9, 13.5, 1.7, 8.7, 0, 624.6],
  wolter13_o: [9551.7, 2620.6, 0.432, 22.4, 17, 7.3, 12.6, 14, 617.6], wolter14_o: [9475.9, 2603.4, 1.25, 16.6, 11.5, 3.2, 8.3, 0, 622.2], bahnhof_o: [9531.9, 2654.4, 0.45, 41.9, 14, 9.4, 12.5, 0, 619.6],
  bahnwc_o: [9506.2, 2642.7, 0.44, 14.6, 5.2, 3.2, 4.8, 0, 618.8], fk2_o: [9596.7, 2611.8, 0.26, 22.3, 12.2, 7.6, 12.8, 13.3, 615], fk4_o: [9595.3, 2591.4, -1.382, 14.1, 10.4, 6.7, 11.3, 0, 613.8],
  fk6_o: [9598.2, 2571.6, 0.11, 11.5, 9.7, 4.1, 10.8, 0, 613.4], donau3_o: [9617.7, 2649.2, -1.142, 10.5, 9.5, 6.5, 12.6, 0, 615.4], donau5_o: [9643.6, 2657.8, -1.132, 16.4, 12.1, 5.5, 8.8, 0, 614.8],
  donau13_o: [9643.2, 2609.5, 0.049, 18.6, 12, 3.9, 10, 0, 612.4], as6_o: [9538.5, 2534.5, 1.51, 11.3, 11.9, 3.9, 9.5, 0, 614], as10_o: [9602.9, 2542.3, 0.08, 13.7, 8.7, 3.4, 8.9, 0, 613.1],
  as12_o: [9634.7, 2547.9, -1.532, 9.3, 9.8, 7.4, 11.9, 0, 611.8], hubertus_o: [9386.9, 2675.5, -1.062, 17.1, 16.1, 5.6, 14.3, 0, 641.2], waldeck_o: [9333.8, 2652, -1.132, 22.4, 18.1, 9.4, 14.8, 0, 640.2],
  buchh6_o: [9303, 2711, 0.69, 11.9, 13.5, 5.2, 11.6, 0, 644.6], forst_o: [9036.9, 2083, 1.57, 11.9, 13.6, 4.8, 11.5, 0, 621.9],
  jaeger_o: [8893.1, 4701.4, 1.16, 42.1, 17.6, 3.9, 7, 0, 625, [[8882, 4690]]], jscheune_o: [8878.7, 4745, 1.16, 25.2, 16.5, 3.8, 6.5, 0, 618.5], jgarten_o: [8918.3, 4732.5, 1.36, 15, 11.1, 1.9, 3.5, 0, 623.4], trafo_o: [8859, 4659, 1.03, 3.1, 3.1, 7.9, 9.3, 0, 620.6],
  hof_o: [8086.4, 6750.8, -0.662, 34.8, 9.9, 5.6, 11.5, 0, 637], hofs_o: [8107, 6760, 0.892, 17, 8.2, 3.1, 6.4, 0, 637.5], hofh_o: [8096, 6782, -0.672, 7, 6, 2.3, 3.4, 0, 637.9],
  ziegel_o: [7082.8, 6747.2, 1.2, 24.7, 12.7, 3.7, 11.3, 0, 627.6], ziegel2_o: [7110.6, 6733, 1.24, 25.3, 20.2, 3.2, 9.1, 0, 625.8], zback_o: [7107.3, 6763.7, -0.052, 6.1, 4.7, 0.5, 3.2, 0, 627.9],
  zkapelle_o: [7118, 6764, -0.05, 2.6, 2.2, 2.5, 3.7, 0, 627.6, []], zschopf_o: [7105.5, 6713.5, 1.23, 5.2, 4.2, 2.5, 4.4, 0, 625.2, []], ziegel3_o: [7013.6, 6694, -0.402, 13.4, 10.5, 3.3, 8.2, 0, 630],
};
// Höfe und Plätze der nachgebauten Orte: [Farbe, x, z, x, z, …], ins Gelände gemalt (S3.osmLayer)
// Böschungen und Gärten bewohnter Orte [x, z, Radius]: steil, aber Wiese statt Fels (nur Zeichnung, siehe felsPt in fels.js)
// Wege aus OSM, die nicht gezeichnet werden ([x, z] der Mitte): Radspur neben der Bahnhofstraße, sonst läge dort ein Feldweg
const WEG_OHNE = { donautal: [[6667, 5606]] };
const FELS_OHNE = { donautal: [[9340, 2480, 200], [8885, 4725, 110], [8095, 6750, 130], [5745, 5305, 90]] };
const felsOhne = (x, z) => { for (const q of (CURMAP && FELS_OHNE[CURMAP.id]) || []) if ((x - q[0]) ** 2 + (z - q[1]) ** 2 < q[2] * q[2]) return true; return false; };
// Waldschneisen und Schutthalden nach Luftbild (nur Bäume tot, die Liste bleibt gleich): Schneise [halbe Breite, x, z, …], Halde [x, z, …]
const SCHNEISEN = { donautal: [[17, 7085, 6030, 7130, 6036, 7160, 6046, 7205, 6047, 7250, 6041, 7275, 6029, 7300, 6015, 7330, 6002, 7360, 5991, 7400, 5970, 7440, 5968], [9, 7120, 6012, 7200, 5994, 7270, 5979, 7330, 5972, 7380, 5960, 7440, 5962], [38, 6151, 6070, 6215, 5944]] }; // zuletzt der Sportplatz
const HALDEN = { donautal: [
  [7697, 6183, 7694, 6206, 7708, 6224, 7706, 6240, 7698, 6262, 7702, 6300, 7706, 6330, 7722, 6352, 7738, 6346, 7740, 6310, 7742, 6262, 7722, 6268, 7711, 6262, 7715, 6240, 7722, 6212, 7708, 6200],
  [7610, 6272, 7624, 6278, 7622, 6305, 7606, 6302], [7462, 6183, 7480, 6182, 7484, 6200, 7496, 6204, 7505, 6222, 7500, 6240, 7488, 6240, 7487, 6225, 7478, 6212, 7470, 6200], [7514, 6156, 7524, 6158, 7537, 6182, 7524, 6186, 7518, 6172],
] };
const PLAETZE = { donautal: [
  ['#b9b0a0', 9244, 2352, 9262, 2350, 9267, 2369, 9266, 2391, 9241, 2389, 9240, 2366], ['#c4bba6', 9322, 2473, 9363, 2476, 9366, 2486, 9343, 2490, 9338, 2516, 9336, 2562, 9319, 2566, 9322, 2500],
  ['#a9a59b', 9356, 2486, 9364, 2486, 9366, 2540, 9355, 2546], ['#c4bba6', 9300, 2540, 9318, 2547, 9322, 2572, 9306, 2571, 9304, 2556],
  // Jägerhaus: Kiesplatz zwischen Gasthaus und Scheune, Pflaster rund um die Scheune
  ['#cfc3a8', 8863, 4728, 8869, 4716, 8866, 4700, 8868, 4694, 8871, 4687, 8875, 4680, 8881, 4677, 8888, 4682, 8907, 4699, 8912, 4717, 8915, 4722, 8908, 4728, 8902, 4737, 8916, 4775, 8911, 4778, 8898, 4749, 8890, 4738],
  ['#b5b0a5', 8863, 4742, 8860, 4730, 8872, 4727, 8880, 4728, 8890, 4738, 8899, 4759, 8896, 4764, 8877, 4768, 8871, 4763],
  // Fridingen: Schulhof, Verkehrsübungsplatz, Werkhöfe, Parkplätze, Vorplatz der Festhalle
  ['#b8aca0', 6004, 6041, 5990, 6018, 6014, 6003, 6030, 6022], ['#8f8e8c', 5980, 6079, 6000, 6067, 6012, 6059, 6018, 6065, 6018, 6072, 6008, 6086, 5990, 6100],
  ['#a5a09a', 6640, 4655, 6664, 4640, 6724, 4745, 6760, 4720, 6772, 4752, 6720, 4800, 6700, 4780, 6648, 4700], ['#9d9b98', 6616, 4670, 6648, 4610, 6660, 4618, 6612, 4668], ['#9d9b98', 6680, 4560, 6748, 4570, 6744, 4604, 6678, 4596],
  ['#a7a4a0', 6286, 5790, 6318, 5779, 6335, 5790, 6320, 5806], ['#9b9996', 7380, 3900, 7404, 3895, 7446, 4085, 7430, 4090, 7404, 4020], ['#9b9996', 7424, 4205, 7490, 4205, 7478, 4320, 7424, 4270], ['#a3a19e', 5612, 6068, 5652, 6048, 5665, 6090, 5628, 6102],
  ['#c2b69a', 8080, 6764, 8099, 6750, 8106, 6741, 8112, 6736, 8118, 6741, 8108, 6750, 8085, 6769],
] };
// Fridingen außerhalb der Altstadt (anlagen.js); dazu: diese OSM-Häuser gehören dazu, [] = im OSM nicht vorhanden
const FRIDINGEN_ANL_AT = {
  schule_f: [5979.5, 6041.5, -0.589, 37.8, 35.6, 10, 10, 11, 0, [[5986, 6035], [5990, 6010]]], pav_f: [5996, 5988.5, -0.607, 26.3, 30, 8.3, 8.3, 9.4, 0, [[5992, 5987]]], pavb_f: [6054, 5961, 0, 34, 34, 6.7, 6.7, 7.6, 627, [[6060, 5958]]],
  sport_f: [6095.3, 5934.8, -0.96, 46.5, 34, 7.7, 7.7, 9.2, 625.2, [[6088, 5924], [6070, 5922]]], klub_f: [6098.3, 6031.6, -1.09, 28.5, 17.5, 3.1, 5.3, 6.2, 0, [[6099, 6027], [6103, 6011]]], bad_f: [5964.5, 6102, 0.833, 29.7, 13.5, 3.2, 3.2, 4, 0, [[5963, 6102]]],
  becken_f: [5932.7, 6108.9, -0.53, 38, 29, 0.35, 0.35, 3, 0, []], tennis_f: [6057, 6097.6, -0.908, 79, 37, 0.3, 0.3, 3.5, 0, []], tennisb_f: [6023, 6147, -0.908, 37, 37, 0.3, 0.3, 3.5, 0, []], spiel_f: [5995, 6187, -0.733, 34, 44, 0.3, 0.3, 4, 0, []], lauf_f: [5979, 6224, -0.738, 116, 7.4, 0.2, 0.2, 1, 0, []],
  // oberer Ifflinger Weg
  iw1_f: [5474.57, 5464.88, -0.572, 15.8, 12.2, 4.5, 6.1, 7.5, 718.4, [[5474, 5464], [5465, 5463]]], iw2_f: [5449.72, 5444.67, -0.66, 20.2, 9.2, 6.2, 6.8, 8, 719.9, [[5450, 5443], [5459, 5445], [5435, 5454]]], iw3_f: [5494.30, 5436.30, 0, 16, 13, 4.1, 4.6, 5.4, 717, [[5495, 5436]]], iw4_f: [5440.50, 5399.90, 0.62, 20.9, 7.6, 7.5, 7.85, 8.2, 720.9, [[5440.5, 5399.9]]],
  iw5_f: [5417.34, 5475.79, -0.207, 21.5, 19.5, 3.1, 4.75, 5.8, 721, [[5413, 5472], [5420, 5475]]], iw6_f: [5446.66, 5478.22, -0.2, 24.8, 20.3, 3.5, 5.4, 7.8, 719.1, [[5442, 5475], [5449, 5479]]], iw7_f: [5399.11, 5440.36, -0.5, 26, 14.6, 3.9, 5.6, 6.5, 724, [[5395, 5440], [5403, 5433]]],
  iw0_f: [5475.1, 5291.5, -0.1493, 27.9, 39.4, 16.5, 16.6, 17.5, 720.5, [[5475.1, 5291.5]]],
  iw8_f: [5412.00, 5301.44, -0.1, 19, 38, 9.5, 12.4, 13.2, 721.7, [[5411, 5305]]],
  iw9_f: [5783.7, 5495, 0, 24.4, 16.6, 2.8, 7.5, 8.4, 664.5, [[5784, 5490]]],
  fest_f: [6301.9, 5812, 0.447, 25.1, 20.8, 6.1, 9.7, 14.2, 0, [[6294, 5814]]], schuppen_f: [6277, 5829, 0.44, 20.5, 9.8, 4.6, 6.6, 7, 0, [[6275, 5828]]], steg_f: [6336, 5859.5, 0.33, 59, 4.4, 4.4, 6.1, 6.5, 0, [[6332, 5858]]], feuer_f: [6271, 5731, -0.408, 58, 40, 5.4, 7.2, 8, 0, [[6273, 5733], [6272, 5743]]],
  saege_f: [6698.5, 4690, 1.038, 113, 19, 4.6, 6.8, 7.4, 0, [[6712, 4710]]], saegeb_f: [6744, 4697, 1, 36, 24, 6, 7.2, 7.6, 0, [[6741, 4685], [6750, 4701], [6737, 4707]]], saegec_f: [6737, 4747, 0.96, 22, 16, 7, 7, 7.6, 0, [[6737, 4747]]],
  kraft_f: [6933.5, 4733.5, -0.648, 26.8, 24, 8.3, 14.9, 15.4, 0, [[6936, 4737]]], trafo_f: [6873, 4745, -0.73, 27.7, 20, 3.5, 3.5, 4.6, 0, [[6873, 4744]]],
  hama_f: [7422.5, 4116, -0.4, 47, 40, 21.6, 21.6, 25, 0, [[7424, 4106], [7421, 4126]]], hamb_f: [7404.5, 4066, -0.42, 48, 52, 6.6, 8.3, 9, 0, [[7399, 4052]]], hamc_f: [7470.5, 4143, 1.68, 104, 36, 8.6, 8.6, 10, 0, [[7455, 4195]]], hamd_f: [7448, 4238, 1.67, 51, 16, 7, 7, 8, 0, [[7448, 4238]]], hame_f: [7341, 3923, -0.405, 45, 40, 15.4, 20, 23, 0, [[7335, 3920]]],
  fabrik_f: [6577, 4592, 0.64, 95, 78, 7, 10, 11.6, 0, [[6575, 4568]]], buero_f: [5746, 6156, 1.31, 46, 44, 10.4, 12.6, 15.6, 0, [[5744, 6157]]],
  schrein_f: [5691, 6167, 1.166, 26, 22.8, 4.15, 6.6, 7.4, 0, [[5692, 6167], [5695, 6184]]], bang_f: [7021.6, 5041.5, -0.692, 27, 21.4, 6.4, 7.6, 8.2, 666.2, [[7024, 5041]]],
  barba_f: [5741.37, 5309.77, 1.044, 13.4, 19.8, 6, 6.95, 7.8, 714.15, [[5745, 5306], [5735, 5310]]], barbb_f: [5763.6, 5315.9, -0.527, 11.4, 8.1, 5.2, 6.2, 7.2, 712.1, [[5764, 5315], [5770.9, 5308.3]]], barbc_f: [5765.6, 5293.5, -0.526, 9.9, 8, 5.2, 6.3, 7.4, 713.8, [[5764, 5293]]], barbi_f: [5754.4, 5268.6, -0.53, 11.6, 11, 5.5, 9.4, 10.3, 714.3, [[5752, 5267], [5751.2, 5278.8]]], barbh_f: [5756, 5300.6, -0.55, 7.6, 8.8, 2.9, 3.7, 4.4, 713.5, [[5756, 5299]]], barbd_f: [5786.74, 5280.46, 1.036, 18.7, 8.8, 6.4, 7.75, 8.8, 713.3, [[5786, 5280]]],
  barbe_f: [5771.3, 5255.8, -0.525, 14.2, 7.9, 5.4, 7.5, 8.2, 714.8, [[5769, 5255], [5761, 5258]]], barbf_f: [5767.15, 5344.6, -0.25, 22.1, 11.1, 5.4, 7.75, 8.4, 710.4, [[5761, 5343], [5771, 5343]]], barbg_f: [5740.05, 5344.97, -1.125, 13, 15.8, 4.8, 5.3, 6.6, 710.8, [[5740, 5346]]],
  waerter_f: [8702, 3181.5, 0.49, 7.8, 6.2, 6.7, 9.6, 0, 640, [[8699, 3183]]], gans_f: [6937.6, 4247.5, 0.08, 5.4, 5.4, 11.6, 13, 0, 0, [[6956, 4247], [6937.5, 4247.8]]],
  hilf_f: [4397, 5491, 0.31, 28, 48, 8, 11, 24, 0, [[4402, 5472], [4411, 5478]]],
  kreuz_f: [6839.3, 5037.6, 0.085, 18.6, 15.6, 3.6, 8.8, 12, 0, [[6838, 5037]]], bergg_f: [5420.7, 7145.5, 0, 27.5, 39, 5.2, 10.6, 11.6, 0, [[5420, 7145]]], bergh_f: [5381.7, 7184.5, 1.571, 19, 16.4, 5.7, 11, 12, 0, [[5377, 7184]]],
  knopf_f: [7931.5, 4843.5, 0, 56, 58, 6, 8.9, 10.6, 770.2, [[7929, 4838], [7936.6, 4862.3]]],
  matth_f: [7604, 5968.6, 0, 9, 10, 2.5, 5.6, 9.8, 0, [[7603, 5967]]], tank_f: [6750.5, 5226.5, 1.949, 21, 14.5, 4.5, 6.8, 7.6, 0, [[6752, 5227], [6746, 5226], [6750, 5219]]], oel_f: [6662.6, 5881, 0.13, 5, 3.6, 2.75, 4.4, 5, 0, [[6662.6, 5881]]],
  tor_f: [7247.8, 5924.5, 1.013, 10, 5.4, 5.7, 7.9, 8.4, 728.1, []], licht_f: [7262, 5901.3, -0.2, 16.5, 3, 2.7, 3.1, 3.6, 741.2, [[7262, 5901.3]]], buehne_f: [7268, 5920, 0, 16, 8.6, 5.7, 7.9, 8.3, 732.9, []], hut_f: [7256.7, 5928.4, 0.93, 6, 3, 2.5, 4.2, 4.6, 0, [[7256.7, 5928.4]]],
  schlossh_f: [7627, 6162, 0, 18, 34, 2, 3, 3.2, 760.6, []],
};
const STADT_AT = { ...FRIDINGEN_AT, ...FRIDINGEN_ANL_AT, ...MUEHLHEIM_AT, ...BEURON_AT, ...BEURON_ORT_AT };
// dieselben Häuser auf der älteren Karte „fridingen“ (andere Kartenmitte, siehe tools/maps/regions.js)
const FRI_C = Math.cos(48.035 * Math.PI / 180) / Math.cos(48.015 * Math.PI / 180), friUm = ([a, b]) => [(a - 6400) * FRI_C - 0.02 * Math.cos(48.035 * Math.PI / 180) * 111320 + 4800, b - 6400 + 0.02 * 110574 + 4800];
{
  const paare = (P, ab) => { const o = P.slice(0, ab); for (let i = ab; i < P.length; i += 2) o.push(...friUm([P[i], P[i + 1]])); return o; };
  WEG_OHNE.fridingen = WEG_OHNE.donautal.map(friUm); FELS_OHNE.fridingen = FELS_OHNE.donautal.map(([x, z, r]) => [...friUm([x, z]), r]); PLAETZE.fridingen = PLAETZE.donautal.map((P) => paare(P, 1));
  SCHNEISEN.fridingen = SCHNEISEN.donautal.map((P) => paare(P, 1)); HALDEN.fridingen = HALDEN.donautal.map((P) => paare(P, 0));
}
const TOWN_MODELS = {
  donautal: STADT_AT,
  fridingen: Object.fromEntries(Object.entries(STADT_AT).map(([k, [x, z, ...r]]) => {
    const um = friUm;
    if (r[7]) { r = r.slice(); r[7] = r[7].map(um); }
    return [k, [...um([x, z]), ...r]];
  })),
};
// Weltmaße passend zum Spielstand setzen (vor dem Erzeugen des Geländes)
function setWorld(M) {
  CURMAP = M || null;
  if (M) {
    WORLD = M.world; CELL = WORLD / (HN - 1);
    const pad = Math.round(WORLD * 0.03); PLAY_MIN = pad; PLAY_MAX = WORLD - pad; PARCEL = (PLAY_MAX - PLAY_MIN) / PARCELS;
    BASE_ALT = M.town.y; VALLEY_Z = -1e9;
    Object.assign(VILLAGE, { x: M.town.x, z: M.town.z }); Object.assign(SPAWN, M.spawn || { x: M.town.x, z: M.town.z });
    Object.assign(LAKE, { x: -1e6, z: -1e6, r: 0 });
  } else {
    WORLD = 6400; CELL = WORLD / (HN - 1); PLAY_MIN = 700; PLAY_MAX = 5700; PARCEL = 1000; BASE_ALT = 1000; VALLEY_Z = 4780;
    Object.assign(VILLAGE, { x: 3200, z: 5480 }); Object.assign(SPAWN, { x: 3200, z: 5380 }); Object.assign(LAKE, { x: 2080, z: 5470, r: 165 });
  }
}
const MAN = 1.1;                // Figurenmaßstab (aus der Ferne wird zusätzlich vergrößert)

const DAYS_WINTER = 30, DAYS_SUMMER = 20;
const MIN_PER_SEC = 1.25;       // Spielminuten pro Sekunde bei Tempo 1
const DAY_START = 465, DAY_END = 1350;    // 7:30 – 22:30
const LIFT_OPEN = 510, LIFT_CLOSE = 990, NIGHT_CLOSE = 1260;
const APRES_LAST = 1140, APRES_END = 1230; // Après-Ski: Einlass bis 19 Uhr, Sperrstunde 20:30
// Pistenrettung (sim.js, updateRescue): Tempo hin/zurück in Metern pro Spielminute, Erstversorgung (work) bzw. Ausgraben
// nach einer Lawine (dig) in Spielminuten, cost je Einsatz. Das Akja-Team fährt erst mit dem Lift hinauf (RESC_LIFT Minuten
// plus Strecke / RESC_LIFT_M) und dann RESC_DROP Meter mit dem Akja hinunter zum Verletzten. Nach Liftschluss ist es
// ohnehin am Berg (Schlusskontrolle) und fährt ohne Lift direkt hin.
const RESC = {
  akja: { name: 'Akja-Team', sname: 'Bergwacht zu Fuß', icon: '🛷', speed: 30, back: 34, work: 6, dig: 20, cost: 0 },
  sled: { name: 'Motorschlitten', sname: 'Geländewagen', icon: '🏍️', sicon: '🚙', speed: 60, back: 55, work: 5, dig: 15, cost: 0 },
  heli: { name: 'Hubschrauber', sname: 'Hubschrauber', icon: '🚁', speed: 110, back: 110, work: 4, dig: 8, cost: 600 },
};
const RESC_LIFT = 6, RESC_LIFT_M = 60, RESC_DROP = 150;
const RESC_TAL = 50;       // so lange wartet ein Verletzter ohne (freie) Pistenrettung, bis die Talrettung ihn holt (Lawine: 60)
const RESC_HELI_M = 700;   // ab dieser Entfernung (und bei Lawinen und im Tiefschnee) fliegt der Hubschrauber
const INJURY = 0.0015;     // Anteil der gestürzten Gäste, die sich verletzen (je Gruppe × k, auf zu schwerer Piste doppelt)

// Seilbahnen und Lifte (Hersteller sind erfunden, die Bahntypen sind echte Systeme)
const MAKERS = { alpitec: 'Alpitec', gipfelwerk: 'Gipfelwerk', tauern: 'Tauern-Seiltechnik' };
const LIFT_GROUPS = [['schlepp', '🎿 Schlepp & Band'], ['sessel', '🚡 Sessel'], ['kabine', '🚠 Kabinen'], ['pendel', '🚞 Pendel & Bahn']];
const LIFT_COLORS = [0xd6453a, 0x2f7fd0, 0x2f9d6a, 0xf2b134, 0x3b3b4a, 0xf07c28, 0x9b59d0, 0xe8e8e8];
// Aussehen der Stationen kuppelbarer Bahnen (gebietsweit, G.liftStyle): Körper, Rahmen, Glas, Form der Stirnseite am Umlenkrad
const STATION_STYLES = [
  { name: 'Weiß', body: 0xf2f3f5, frame: 0xe4e7ea, glass: 0x2f5f9e, nose: false },
  { name: 'Silber', body: 0xc4c9ce, frame: 0xb0b6bc, glass: 0x3a3230, nose: true },
  { name: 'Anthrazit', body: 0x3a3d44, frame: 0x2e3137, glass: 0x1f2329, nose: false },
];
const L_OPTS = {
  hood: { name: 'Wetterschutzhaube', icon: '🫧', cost: 0.1, comfort: 0.15 },
  heat: { name: 'Sitzheizung', icon: '🔥', cost: 0.06, comfort: 0.1 },
};
const LIFTS = {
  teppich: { name: 'Förderband', maker: 'alpitec', group: 'schlepp', icon: '🧒', base: 8000, perM: 60, minLen: 30, maxLen: 160, seats: 1, spacing: 6, speed: 5,
    op: 150, opM: 0.4, wind: 999, ground: true, summer: false, carrier: 'belt', station: 'hut', pylon: 'none', pylonH: 0, cap: 600, comfort: 0.3, color: 0x2f9d6a,
    desc: 'Für Anfänger und Kinder auf dem Übungshang.' },
  teller: { name: 'Tellerlift', maker: 'gipfelwerk', group: 'schlepp', icon: '🥏', base: 10000, perM: 22, minLen: 80, maxLen: 700, seats: 1, spacing: 8, speed: 18,
    op: 220, opM: 0.3, wind: 80, ground: true, summer: false, carrier: 'plate', station: 'hut', pylon: 'tube', pylonH: 7, pylonSp: 70, cap: 700, comfort: 0.15, color: 0xf2b134,
    desc: 'Einsitziger Schlepplift mit Teller. Billig, ideal für kurze Hänge.' },
  schlepp: { name: 'Bügelschlepplift', maker: 'gipfelwerk', group: 'schlepp', icon: '🎿', base: 15000, perM: 32, minLen: 120, maxLen: 1200, seats: 2, spacing: 14, speed: 22,
    op: 400, opM: 0.4, wind: 75, ground: true, summer: false, carrier: 'tbar', station: 'hut', pylon: 'tube', pylonH: 9, pylonSp: 80, cap: 1000, comfort: 0.15, color: 0xe0a030,
    desc: 'Klassischer Doppelbügel. Robust bei Wind, aber anstrengend.' },
  sessel2: { name: 'Fixe 2er-Sesselbahn', maker: 'tauern', group: 'sessel', icon: '🪑', base: 35000, perM: 55, minLen: 200, maxLen: 1600, seats: 2, spacing: 12, speed: 16,
    op: 700, opM: 0.7, wind: 60, summer: true, carrier: 'chair', station: 'fix', pylon: 'tube', pylonH: 11, pylonSp: 110, cap: 1200, comfort: 0.3, color: 0x2f9d6a,
    desc: 'Nostalgischer Doppelsessel mit fester Klemme. Günstig, aber langsam und kalt.' },
  sessel4: { name: 'Fixe 4er-Sesselbahn', maker: 'tauern', group: 'sessel', icon: '🚡', base: 50000, perM: 70, minLen: 200, maxLen: 1800, seats: 4, spacing: 16, speed: 18,
    op: 900, opM: 0.8, wind: 60, summer: true, carrier: 'chair', station: 'fix', pylon: 'tube', pylonH: 12, pylonSp: 115, cap: 2000, comfort: 0.4, color: 0x2f7fd0,
    desc: 'Vierersessel mit fester Klemme. Solide Förderleistung, gemütliches Tempo.' },
  sessel6: { name: 'Kuppelbare 6er-Sesselbahn', maker: 'gipfelwerk', group: 'sessel', icon: '🚡', base: 120000, perM: 110, minLen: 300, maxLen: 2600, seats: 6, spacing: 22, speed: 36,
    op: 1300, opM: 1.0, wind: 70, summer: true, carrier: 'chair', station: 'modern', pylon: 'tube', pylonH: 14, pylonSp: 130, cap: 3000, comfort: 0.7, detach: true, opts: ['hood', 'heat'], color: 0xd6453a,
    desc: 'Kuppelbar: In der Station langsam, auf der Strecke schnell. Optional mit Haube und Sitzheizung.' },
  sessel8: { name: 'Kuppelbare 8er-Sesselbahn', maker: 'alpitec', group: 'sessel', icon: '🚡', base: 170000, perM: 140, minLen: 300, maxLen: 2800, seats: 8, spacing: 26, speed: 38,
    op: 1600, opM: 1.1, wind: 70, summer: true, carrier: 'chair', station: 'modern', pylon: 'tube', pylonH: 15, pylonSp: 135, cap: 3600, comfort: 0.8, detach: true, opts: ['hood', 'heat'], color: 0x3b3b4a,
    desc: 'Die Königsklasse der Sesselbahnen. Höchste Förderleistung, optional mit Haube und Sitzheizung.' },
  gondel: { name: '10er-Kabinenbahn', maker: 'alpitec', group: 'kabine', icon: '🚠', base: 170000, perM: 160, minLen: 400, maxLen: 4000, seats: 10, spacing: 36, speed: 42,
    op: 1800, opM: 1.3, wind: 85, summer: true, carrier: 'gondola', station: 'modern', pylon: 'tube', pylonH: 18, pylonSp: 190, cap: 3200, comfort: 0.9, color: 0xd6453a,
    desc: 'Einseilumlaufbahn mit 10er-Kabinen. Warm, bequem und auch im Sommer gefragt.' },
  kombi: { name: 'Kombibahn', maker: 'alpitec', group: 'kabine', icon: '🚡', base: 210000, perM: 170, minLen: 400, maxLen: 3200, seats: 6, spacing: 24, speed: 38,
    op: 2000, opM: 1.3, wind: 70, summer: true, carrier: 'kombi', station: 'modern', pylon: 'tube', pylonH: 16, pylonSp: 160, cap: 3200, comfort: 0.8, detach: true, opts: ['hood', 'heat'], color: 0x2f7fd0,
    desc: 'Sessel und Kabinen gemischt auf einem Seil – Skifahrer nehmen den Sessel, Fußgänger die Kabine.' },
  funitel: { name: 'Funitel', maker: 'tauern', group: 'kabine', icon: '🚠', base: 320000, perM: 240, minLen: 600, maxLen: 4200, seats: 24, spacing: 70, speed: 44,
    op: 2600, opM: 1.6, wind: 110, summer: true, carrier: 'funitel', station: 'large', pylon: 'tube', pylonH: 20, pylonSp: 230, cables: 2, cap: 3200, comfort: 0.9, minStars: 3, color: 0xf07c28,
    desc: 'Große Kabinen an zwei Seilen – extrem windstabil. Ab 3 Sternen.' },
  dreis: { name: '3S-Bahn', maker: 'alpitec', group: 'kabine', icon: '🚠', base: 520000, perM: 330, minLen: 800, maxLen: 6000, seats: 32, spacing: 110, speed: 50,
    op: 3600, opM: 2.0, wind: 120, summer: true, carrier: 'tri', station: 'large', pylon: 'lattice', pylonH: 48, pylonSp: 750, cables: 3, maxSlope: 1.6, cap: 4000, comfort: 1, minStars: 3.5, color: 0x3b3b4a,
    desc: 'Dreiseilumlaufbahn: riesige Spannweiten, kaum Stützen, fährt fast bei jedem Wetter. Ab 3,5 Sternen.' },
  pendel: { name: 'Pendelbahn', maker: 'tauern', group: 'pendel', icon: '🚞', base: 380000, perM: 260, minLen: 600, maxLen: 4500, seats: 70, spacing: 0, speed: 60, shuttle: true, dwell: 18,
    op: 2400, opM: 1.4, wind: 95, summer: true, carrier: 'tram', station: 'tram', pylon: 'lattice', pylonH: 45, pylonSp: 900, cables: 3, maxSlope: 2.2, cap: 1100, comfort: 0.95, minStars: 3, color: 0xd6453a,
    desc: 'Zwei große Kabinen pendeln hin und her – perfekt für steile Gipfel. Ab 3 Sternen.' },
  standseil: { name: 'Standseilbahn', maker: 'gipfelwerk', group: 'pendel', icon: '🚞', base: 300000, perM: 420, minLen: 300, maxLen: 3000, seats: 55, spacing: 0, speed: 32, shuttle: true, dwell: 15,
    op: 2000, opM: 1.2, wind: 999, summer: true, rail: true, ground: true, carrier: 'train', station: 'rail', pylon: 'none', pylonH: 0, maxSlope: 0.9, cap: 1500, comfort: 0.85, color: 0xf2b134,
    desc: 'Zug auf Schienen am Hang – völlig unabhängig vom Wind. Ideal als Zubringer.' },
};
const LIFT_ALIAS = { sessel: 'sessel6' };
// Sessel und Kabinen nur leicht vergrößert (passend zu den Figuren)
const CARRIER_SCALE = 1.1;
// Seilhöhe in den Stationen (Umlaufrad) – Sessel und Kabinen hängen so, dass man ebenerdig einsteigt
const STATION_H = { hut: 4.5, fix: 5.2, modern: 5.6, large: 7.4, tram: 9.5, rail: 0 };
// So tief hängen Bügel, Sessel und Kabinen unter dem Seil (Meter, mit CARRIER_SCALE, gemessen an makeCarrier).
// Das Seil hält diesen Abstand plus Luft über Gelände und Dächern (liftClear in world.js).
const CARRIER_HANG = { plate: 3.7, tbar: 4.1, chair: 6.2, gondola: 5.4, kombi: 6.2, funitel: 7.2, tri: 7.2, tram: 9.2 };
// Höhe der Gebäudemodelle je Ausbaustufe in Metern (mit Modellmaßstab ms, gemessen an makeBuilding), damit Liftseile
// darüber hinwegführen. Bei neuen oder höheren Modellen nachmessen. Häuser: makeHouse(v) ohne Maßstab, Kirche: makeChurch.
const BUILD_H = {
  alm: [11, 11], huette: [15, 15, 15], restaurant: [16, 16, 18.5], kiosk: [5.5, 5.5, 5.5], schirmbar: [12, 14.5, 19.5], gaudialm: [14, 14],
  parkplatz: [4, 6.5, 13.5, 21.5], hotel: [21.5, 26, 30.5], resort: [31, 35.5, 40], verleih: [10, 10, 10], skischule: [10, 10, 10],
  funpark: [5, 5, 6], zeitmessung: [6], rettung: [10, 10, 10], kanone: [9.5, 10, 11], teich: [6, 6, 7.5], sprengmast: [10, 10],
  pistenraupe: [9.5, 9.5, 9.5], flutlicht: [19, 20, 20], spielplatz: [7, 12, 12], aussicht: [10, 10, 18.5], bikeshop: [10, 10, 10],
  therme: [8.1, 8.1, 8.1], zipline: [9.6, 9.6, 11], gleitschirm: [8.1, 8.1],
};
const HOUSE_H = [9, 9, 10.6, 9, 13.1, 13.1], CHURCH_H = 30.6;
// halber Abstand zwischen Berg- und Talseil
function liftTrack(type) {
  const d = LIFTS[type];
  return { belt: 0, plate: 2.4, tbar: 2.8, chair: 1.4 + d.seats * 0.36 * CARRIER_SCALE, gondola: 3.4, kombi: 1.4 + d.seats * 0.36 * CARRIER_SCALE, funitel: 5.2, tri: 5.8, tram: 6.5, train: 2.9 }[d.carrier];
}

function liftCost(def, len, opts) {
  let f = 1;
  for (const o of opts || []) if (L_OPTS[o]) f += L_OPTS[o].cost;
  return Math.round((def.base + def.perM * len) * f);
}
function liftComfort(l) {
  const d = LIFTS[l.type];
  let c = d.comfort;
  for (const o of (l.opts && l.opts.extras) || []) c += L_OPTS[o] ? L_OPTS[o].comfort : 0;
  return Math.min(1, c);
}

// Baustil der Orte echter Karten (Anteile 0–1 der kleinen Häuser): fach = Fachwerk-Obergeschoss, schindel =
// Schindelfassade, rot = rote Ziegeldächer, grau = Schiefer oder Blech, holz = Holzhäuser, Holzgeschosse und Brettergiebel
// gegenüber den Alpen (ohne Angabe 1; sonst verputzt); der Rest trägt ockerbraune Dachschindeln.
// weiss = Anteil weiß verputzter Häuser, kern = Altstädte [x, z, Radius]: nur dort Fachwerk (ohne Angabe überall).
// Welches Haus was bekommt, folgt aus seinem gespeicherten Zufallswert (makeTownBlocks), nichts davon wird gespeichert.
const TOWN_STYLE = {
  def: { fach: 0, schindel: 0.18, rot: 0.12, grau: 0.3 },        // Tirol, Vorarlberg
  donautal: { fach: 0.3, schindel: 0.04, rot: 0.62, grau: 0.08, holz: 0.2, weiss: 0.6, kern: [[6600, 5790, 190], [3350, 5370, 190], [9330, 2440, 160]] }, // Schwäbische Alb
  fridingen: { fach: 0.3, schindel: 0.04, rot: 0.62, grau: 0.08, holz: 0.2, weiss: 0.6, kern: [[3512, 6401, 190], [6241, 3051, 160]] },
  feldberg: { fach: 0.08, schindel: 0.4, rot: 0.3, grau: 0.25 },  // Schwarzwald
  montafon: { fach: 0, schindel: 0.3, rot: 0.1, grau: 0.3 },
  sellaronda: { fach: 0, schindel: 0.1, rot: 0.1, grau: 0.45 },
};

// Dachfarbe je Klasse aus dem amtlichen Luftbild (M.dach, tools/maps/build.js --dach): [Muster, Farbe]; bei roten Ziegeln ist die
// Farbe eine Tönung (null = unverändert). Flache Dächer und Blech tragen MT.PLATZ in der Farbe aus DACH_FLACH.
const DACH = [null, ['ROOF_R', null], ['ROOF_R', null], ['ROOF_R', 0xb097ad], ['ROOF_R', 0x9ac3de], ['ROOF_R', 0xd4ffff], ['ROOF_G', null], ['PLATZ', 0x5c5957], ['PLATZ', 0x7f7d79], ['PLATZ', 0x454f5c], ['ROOF_R', 0x9ac3de]];
const DACH_FLACH = [0x7c7a77, 0xb06a4c, 0x9a5545, 0x7a4038, 0x6d5a4e, 0xa08e7e, 0x4a4b4e, 0x74726f, 0xb9bab7, 0x6f87a0, 0x7f8c5e];

// Sommerrodelbahn: Aufzug und Abfahrt in m je Sekunde, Abstand der Schlitten in Spielminuten, Aufzugsgleis side m neben
// der Bahn, Schienenhöhe rail über dem Weg; Fahrpreis fare € (Bahnen über per Meter Länge entsprechend mehr), höchstens
// queue Gruppen stehen an
const RODEL = { up: 26, down: [30, 38], gap: 2.5, side: 3.2, rail: 0.9, fare: 12, per: 700, queue: 12 };
// Wege: Pisten (Winter), Wanderwege, Bike-Trails und Rodelbahn (Sommer)
const PATHS = {
  piste: { name: 'Piste', icon: '⛷️', perM2: 0.28, width: [16, 70], defW: 32, season: 'winter',
    desc: 'Punkte nacheinander antippen, von der Bergstation hinunter ins Tal. Die Steilheit bestimmt die Farbe.' },
  trail: { name: 'Bike-Trail', icon: '🚵', perM2: 0.9, width: [4, 10], defW: 6, season: 'summer', from: [2, 'summer'], ch: 3,
    desc: 'Mountainbike-Strecke für den Sommer. Punkte bergab antippen.' },
  tour: { name: 'Skitourenroute', icon: '🥾', perM: 6, base: 1500, width: [3, 3], defW: 3, season: 'winter', attraction: true,
    desc: 'Aufstiegsspur für Tourengeher: Punkte vom Tal bergauf bis zu einer Piste antippen. Tourengeher zahlen 12 € und fahren über Pisten oder Tiefschnee ab.' },
  loipe: { name: 'Loipe', icon: '🎿', perM: 9, base: 4000, width: [4, 8], defW: 5, season: 'winter', attraction: true, flat: true,
    desc: 'Langlaufspur – braucht kein Gefälle. Punkte nacheinander antippen; endet sie nahe am Start, wird sie eine Runde. Langläufer zahlen 8 € und parken am ersten Punkt.' },
  rodel: { name: 'Sommerrodelbahn', icon: '🛷', perM: 260, base: 40000, width: [4, 4], defW: 4, season: 'summer', attraction: true,
    desc: 'Rodelbahn auf Schienen. Familien lieben sie! Punkte bergab antippen (max. 1,2 km).' },
  wander: { name: 'Wanderweg', icon: '🚶', perM: 4, base: 1000, width: [3, 5], defW: 3, season: 'summer', attraction: true,
    desc: 'Schmaler Bergweg für Wanderer – von einer Bergstation, Piste oder einem anderen Wanderweg hinunter ins Tal oder zu einem Lift. Flache Stücke und Anstiege zwischendurch sind erlaubt. Biker dürfen nicht drauf.' },
  schlitten: { name: 'Rodelbahn', icon: '🛷', perM: 12, base: 6000, width: [4, 8], defW: 5, season: 'winter', attraction: true, from: [3, 'winter'], ch: 2,
    desc: 'Naturrodelbahn für den Winter. Punkte bergab antippen (höchstens 3 km). Rodler zahlen 6 €, parken unten, ziehen den Schlitten zu Fuß hinauf und sausen hinunter – Lifte brauchen sie nicht.' },
};
// Freischaltung nach Saisons: from = [Jahr, Saison] – ab dann steht der Eintrag im Baumenü zur Verfügung (freies Bauen: sofort).
// ch = Kapitel, dessen Abschluss den Eintrag schon früher freischaltet (der Kalender bleibt der späteste Zeitpunkt)
function unlockLocked(G, def) {
  if (!def.from || G.mode === 'sandbox') return false;
  if (def.ch && chapterDone(G, def.ch)) return false; // Kapitel abgeholt: vorzeitig frei
  const [y, s] = def.from;
  return G.year < y || (G.year === y && s === 'summer' && G.season === 'winter');
}
const unlockLabel = (def) => (def.from[1] === 'summer' ? 'Sommer ' : 'Winter ') + def.from[0];
// Was mit dem Beginn der laufenden Saison neu dazugekommen ist
function unlockedNow(G) {
  const out = [];
  for (const d of [...Object.values(BUILDINGS), ...Object.values(PATHS)]) if (d.from && d.from[0] === G.year && d.from[1] === G.season && !(d.ch && chapterDone(G, d.ch))) out.push(d);
  return out;
}

// repeat: kleine Anlagen, die man meist mehrfach hintereinander aufstellt – das Werkzeug bleibt nach dem Bau aktiv
const BUILDINGS = {
  huette:     { name: 'Skihütte', cat: 'gastro', w: 14, d: 12, cost: 22000, maint: 150, cap: 8, spend: 14, stay: [20, 45], desc: 'Gemütliche Hütte mit Kaiserschmarrn. Gäste essen und wärmen sich auf.' },
  restaurant: { name: 'Bergrestaurant', cat: 'gastro', w: 26, d: 20, cost: 75000, maint: 420, cap: 22, spend: 23, stay: [30, 60], desc: 'Großes Restaurant mit Sonnenterrasse.' },
  kiosk:      { name: 'Kiosk', cat: 'gastro', w: 6, d: 6, cost: 7000, maint: 50, cap: 3, spend: 6, stay: [5, 12], desc: 'Kleiner Stand für Tee und Würstchen.' },
  schirmbar:  { name: 'Schirmbar', cat: 'gastro', w: 16, d: 16, cost: 32000, maint: 220, cap: 16, spend: 19, stay: [40, 90], apres: true, desc: 'Après-Ski! Ab dem Nachmittag wird gefeiert. Im Sommer: Sonnenterrasse.' },
  // Alm: nur im Sommer bewirtschaftet (closed = Jahreszeit, in der sie zu ist, siehe bShut). Kühe weiden rundum
  // (S3.drawCows, cows je Stufe), Wanderer kehren gern ein und kaufen Bergkäse (cheese € je Gruppe, sim.js leaveBuilding)
  alm:        { name: 'Alm', cat: 'gastro', w: 18, d: 14, cost: 36000, maint: 130, cap: 10, spend: 15, stay: [25, 50], closed: 'winter', cheese: 9, attract: 1, cows: 6,
    desc: 'Bewirtschaftete Alm mit Kühen auf der Weide: Wanderer und Biker kehren auf eine Brotzeit ein und kaufen Bergkäse. Lockt im Sommer zusätzliche Gäste an, im Winter ist sie zu.' },
  gaudialm:   { name: 'Gaudi-Alm', cat: 'gastro', w: 34, d: 26, cost: 340000, maint: 1500, cap: 80, spend: 30, stay: [60, 150], apres: true, valley: true, from: [3, 'winter'], ch: 4, desc: 'Die große Après-Ski-Alm an der Talstation: Bühne mit Live-Musik, Außenbar und Terrasse. Ab dem Nachmittag wird gefeiert – wer Lust auf Après-Ski hat, kommt nach dem Skifahren zu Fuß herüber. Nur im Tal.' },
  parkplatz:  { name: 'Parkplatz', cat: 'service', w: 40, d: 30, cost: 18000, maint: 60, valley: true, guests: 180, desc: 'Platz für 180 weitere Tagesgäste. Nur im Tal.' },
  hotel:      { name: 'Hotel', cat: 'service', w: 30, d: 22, cost: 190000, maint: 950, beds: 90, night: 95, desc: '90 Betten. Übernachtungsgäste bringen Geld und kommen jeden Tag.' },
  resort:     { name: 'Resorthotel', cat: 'service', w: 58, d: 22, cost: 620000, maint: 2700, beds: 280, night: 115, from: [5, 'winter'], ch: 6, desc: 'Ein langes Ferienhotel mit 280 Betten – so viele wie drei Hotels, braucht aber einen großen, ebenen Bauplatz.' },
  therme:     { name: 'Therme', cat: 'service', w: 52, d: 38, cost: 480000, maint: 800, valley: true, from: [3, 'winter'], ch: 4, spa: true, cap: 60, spend: 32, stay: [90, 180], damp: 0.3, bath: 110,
    desc: 'Warmes Wasser bei jedem Wetter: An Regen- und Sturmtagen bleiben weniger Gäste weg, Badegäste zahlen Eintritt, und wer friert, wärmt sich nach dem Skitag auf. Nur im Tal.' },
  verleih:    { name: 'Skiverleih', cat: 'service', w: 16, d: 12, cost: 28000, maint: 160, valley: true, desc: 'Leihausrüstung für 25 €. Es kommen mehr Anfänger (im Sommer: Bike-Verleih).' },
  skischule:  { name: 'Skischule', cat: 'service', w: 14, d: 12, cost: 24000, maint: 220, valley: true, desc: 'Kurse für 40 €. Anfänger lernen schneller und sind zufriedener.' },
  funpark:    { name: 'Funpark', cat: 'service', w: 30, d: 40, cost: 45000, maint: 160, onPiste: true, season: 'winter', desc: 'Schanzen und Rails auf der Piste. Lockt junge Profis an.' },
  zeitmessung:{ name: 'Zeitmessanlage', cat: 'service', w: 12, d: 300, course: true, cost: 18000, maint: 60, onPiste: true, needPiste: true, season: 'winter', from: [2, 'winter'], ch: 1, desc: '300 m lange Rennstrecke mit Starthaus oben, Toren und Zielbogen unten – braucht ein gerades Pistenstück. Gäste messen sich gern – macht das Gebiet ein wenig attraktiver.' },
  rettung:    { name: 'Pistenrettung', cat: 'technik', w: 14, d: 12, cost: 38000, maint: 260, teams: 2, unit: 'akja', desc: 'Rückt bei Unfällen aus: Pistenretter fahren mit dem Lift hinauf und holen Verletzte mit dem Akja von der Piste. Nach Neuschnee sprengen sie Lawinen ab. Ausbau: Motorschlitten, dann Hubschrauber.' },
  kanone:     { name: 'Schneekanone', cat: 'technik', repeat: true, w: 4, d: 4, cost: 9000, maint: 25, radius: 70, onPiste: true, desc: 'Beschneit nachts bei Frost die Pisten im Umkreis (150 €/Nacht, 400 m³ Wasser).' },
  teich:      { name: 'Speicherteich', cat: 'technik', w: 46, d: 34, cost: 85000, maint: 160, water: 12000, desc: 'Speichert Wasser für die Schneekanonen. Ohne Teich reicht der Bach nur für wenige Kanonen pro Nacht.' },
  sprengmast: { name: 'Lawinensprengmast', cat: 'technik', repeat: true, w: 4, d: 4, cost: 32000, maint: 45, desc: 'Löst nach Neuschnee per Fernzündung Lawinen kontrolliert aus. Pisten und Freeride-Hänge bleiben offen.' },
  pistenraupe:{ name: 'Pistenraupen-Garage', cat: 'technik', w: 18, d: 14, cost: 65000, maint: 320, groom: 6000, desc: 'Zwei Pistenraupen präparieren jede Nacht bis zu 6 km Piste.' },
  flutlicht:  { name: 'Flutlicht', cat: 'technik', repeat: true, w: 4, d: 4, cost: 6000, maint: 18, radius: 85, onPiste: true, desc: 'Beleuchtet Pisten für Nachtskilauf bis 21 Uhr.' },
  spielplatz: { name: 'Abenteuerspielplatz', cat: 'sommer', w: 22, d: 18, cost: 26000, maint: 90, season: 'summer', desc: 'Familien bleiben länger und sind zufriedener (nur im Sommer).' },
  aussicht:   { name: 'Aussichtsplattform', cat: 'sommer', w: 10, d: 10, cost: 35000, maint: 60, desc: 'Je höher gelegen, desto mehr Begeisterung. Im Sommer ein Magnet.' },
  bikeshop:   { name: 'Bike-Station', cat: 'sommer', w: 14, d: 12, cost: 30000, maint: 140, valley: true, season: 'summer', desc: 'Bikeverleih und Werkstatt. Mehr Mountainbiker kommen.' },
  // Zip-Line: Gebäude mit zweitem Endpunkt (b.ex, b.ez = Landeplattform), gebaut mit dem Zwei-Punkt-Werkzeug (planZip)
  zipline:    { name: 'Zip-Line', cat: 'sommer', w: 10, d: 10, cost: 45000, perM: 90, maint: 220, season: 'summer', from: [2, 'summer'], ch: 3, zip: true, attract: 1.3, fee: 16, share: 0.3, ropes: 1, minLen: 250, maxLen: 1600,
    desc: 'Am Stahlseil vom Berg ins Tal sausen. Erst die Startplattform oben antippen, dann die Landung unten. Wanderer, die oben vorbeikommen, zahlen 16 € pro Fahrt.' },
  gleitschirm:{ name: 'Gleitschirm-Startplatz', cat: 'sommer', w: 16, d: 20, cost: 60000, maint: 180, season: 'summer', from: [4, 'winter'], ch: 5, fly: true, attract: 1.2, fee: 45, share: 0.12, pilots: 3,
    desc: 'Startrampe mit Windsack hoch über dem Tal. Bei gutem Wetter kreisen Gleitschirme über dem Gebiet – ein Hingucker, der im Sommer Gäste anlockt. Braucht einen freien Hang und mindestens 250 m Höhe über dem Tal.' },
};
// Modellmaßstab: Gebäude in realistischer Größe (Grundfläche wächst mit)
const BSCALE = { alm: 1.35, huette: 1.5, restaurant: 1.4, kiosk: 1.25, schirmbar: 1.3, hotel: 1.5, resort: 1.5, verleih: 1.35, skischule: 1.35, rettung: 1.35, bikeshop: 1.35, pistenraupe: 1.25, aussicht: 1.2, spielplatz: 1.15 };
for (const k in BSCALE) { const d = BUILDINGS[k]; d.ms = BSCALE[k]; d.w = Math.round(d.w * d.ms); d.d = Math.round(d.d * d.ms); }
// Ausbaustufen (Stufe 1 = Grundwerte aus BUILDINGS)
const BLEVELS = {
  alm:        [{ name: 'Sennalm mit Käserei', up: 30000, cap: 16, spend: 18, cheese: 13, maint: 200, attract: 1.4, cows: 9 }],
  huette:     [{ name: 'Almhütte mit Terrasse', up: 30000, cap: 14, spend: 17, maint: 230 }, { name: 'Gourmethütte', up: 65000, cap: 20, spend: 25, maint: 380 }],
  restaurant: [{ name: 'Panoramarestaurant', up: 90000, cap: 32, spend: 26, maint: 560 }, { name: 'Gipfelrestaurant mit Sonnendeck', up: 160000, cap: 46, spend: 31, maint: 820 }],
  kiosk:      [{ name: 'Imbiss mit Sitzplätzen', up: 9000, cap: 6, spend: 8, maint: 70 }, { name: 'Schneebar', up: 18000, cap: 9, spend: 11, maint: 110 }],
  schirmbar:  [{ name: 'Après-Ski-Alm', up: 45000, cap: 26, spend: 22, maint: 320 }, { name: 'Partystadl', up: 90000, cap: 40, spend: 26, maint: 500 }],
  gaudialm:   [{ name: 'Gaudi-Alm mit Partyzelt', up: 180000, cap: 120, spend: 33, maint: 2100 }],
  parkplatz:  [{ name: 'Großparkplatz', up: 25000, guests: 330, maint: 90 }, { name: 'Parkhaus', up: 120000, guests: 600, maint: 260 }, { name: 'Großparkhaus', up: 480000, guests: 2000, maint: 900 }],
  hotel:      [{ name: '4-Sterne-Hotel', up: 160000, beds: 130, night: 125, maint: 1400 }, { name: '5-Sterne-Wellnesshotel', up: 300000, beds: 170, night: 190, maint: 2200, rep: 0.01 }],
  resort:     [{ name: 'Resort mit Spa', up: 420000, beds: 360, night: 150, maint: 3900 }, { name: 'Grand Resort', up: 750000, beds: 440, night: 215, maint: 5600, rep: 0.015 }],
  verleih:    [{ name: 'Sportshop', up: 30000, rent: 0.42, maint: 220 }, { name: 'Testcenter', up: 60000, rent: 0.55, maint: 320 }],
  skischule:  [{ name: 'Kinderland', up: 25000, lesson: 0.65, maint: 300 }, { name: 'Skiakademie', up: 55000, lesson: 0.8, maint: 420 }],
  rettung:    [{ name: 'Bergrettung mit Motorschlitten', up: 40000, maint: 360, teams: 3, unit: 'sled' }, { name: 'Heliport', up: 140000, maint: 700, teams: 3, unit: 'sled', heli: true }],
  teich:      [{ name: 'Großer Speicherteich', up: 70000, water: 22000, maint: 230 }, { name: 'Speicherteich mit Pumpstation', up: 120000, water: 32000, refill: 2, maint: 320 }],
  sprengmast: [{ name: 'Sprengmast-Netz', up: 26000, maint: 60, net: true }],
  kanone:     [{ name: 'Propellerkanone', up: 7000, radius: 90, power: 1.4, maint: 35 }, { name: 'Vollautomatische Anlage', up: 14000, radius: 110, power: 1.8, maint: 50, warm: true }],
  pistenraupe:[{ name: 'Garage mit Windenraupe', up: 70000, groom: 10000, maint: 450 }, { name: 'Pistenzentrum', up: 140000, groom: 16000, maint: 650 }],
  flutlicht:  [{ name: 'LED-Flutlicht', up: 5000, radius: 110, maint: 20 }, { name: 'Stadion-Flutlicht', up: 9000, radius: 140, maint: 28 }],
  funpark:    [{ name: 'Snowpark', up: 40000, maint: 220, attract: 1.6 }, { name: 'Weltcup-Halfpipe', up: 90000, maint: 320, attract: 2.4 }],
  spielplatz: [{ name: 'Erlebnisspielplatz', up: 25000, maint: 130, attract: 1.5 }, { name: 'Wasserspielpark', up: 50000, maint: 200, attract: 2.1 }],
  aussicht:   [{ name: 'Skywalk', up: 50000, maint: 90, attract: 1.5 }, { name: 'Hängebrücke & Gipfelplattform', up: 110000, maint: 140, attract: 2.2 }],
  bikeshop:   [{ name: 'Bike-Center', up: 30000, maint: 200 }, { name: 'E-Bike-Station', up: 55000, maint: 280 }],
  therme:     [{ name: 'Therme mit Saunawelt', up: 260000, cap: 90, spend: 36, damp: 0.4, bath: 160, maint: 1300 }, { name: 'Alpen-Spa mit Außenbecken', up: 420000, cap: 130, spend: 42, damp: 0.5, bath: 220, maint: 1900, rep: 0.01 }],
  zipline:    [{ name: 'Doppel-Zip-Line', up: 40000, ropes: 2, fee: 18, attract: 1.7, maint: 320 }, { name: 'Flying Fox XXL', up: 90000, ropes: 2, fee: 24, attract: 2.3, share: 0.4, maint: 450 }],
  gleitschirm:[{ name: 'Tandem-Flugschule', up: 55000, maint: 320, attract: 1.8, fee: 60, share: 0.2, pilots: 5 }],
};
// ---------- Wirtschaft im späten Spiel (Werte per tools/economy-sim.js eingestellt) ----------
// Liftpersonal pro Betriebstag (Kasse, Ein- und Ausstieg, Technik) – große Bahnen brauchen viel mehr Leute
const LIFT_STAFF = { teppich: 50, teller: 100, schlepp: 150, sessel2: 400, sessel4: 600, sessel6: 1300, sessel8: 1600, gondel: 2400, kombi: 2600, funitel: 3200, dreis: 3800, pendel: 2800, standseil: 2800 };
// Fairer Ticketpreis: Pistenkilometer und Attraktionen zählen anfangs voll (PER € je km bzw. Punkt bis zum Betrag LIN),
// danach immer weniger und zusammen nie mehr als MAX €. Vorher ohne Grenze: Gebiete mit 100 km kamen auf 250–300 € je Karte.
const FAIR_KM = { per: 1.6, lin: 24, max: 56 }, FAIR_ATTR = { per: 2, lin: 10, max: 20 };
const fairPart = (F, n) => { const v = n * F.per, r = F.max - F.lin; return v <= F.lin ? v : F.lin + r * (1 - Math.exp((F.lin - v) / r)); };
const fairKm = (km) => fairPart(FAIR_KM, km), fairAttr = (n) => fairPart(FAIR_ATTR, n);
// Wareneinsatz: Anteil vom Umsatz für Essen und Getränke, Zimmer, Leihgeräte und das Personal dort
const GOODS = { gastro: 0.45, hotel: 0.5, service: 0.35 };
// Gewinnsteuer am Saisonende auf den Gewinn nach Investitionen: [bis Betrag, Satz]
const TAX = [[250000, 0], [1000000, 0.25], [Infinity, 0.4]];
function seasonTax(base) { let t = 0, lo = 0; for (const [hi, r] of TAX) { if (base > lo) t += (Math.min(base, hi) - lo) * r; lo = hi; } return Math.round(t); }
// Grundstücke: jeder weitere Kauf macht das nächste teurer (Faktor je Kauf, höchstens LAND_MAX-fach)
const LAND_GROWTH = 1.35, LAND_MAX = 15;
// Verschleiß: nach WEAR_FREE Saisons steigen Betriebskosten und Störungen, bis eine Generalrevision gemacht wird
const WEAR_FREE = 6, WEAR_STEP = 0.1, WEAR_MAX = 0.8, REVISION = 0.25;
const wearAge = (o) => Math.max(0, (o.age || 0) - WEAR_FREE);
const wearFactor = (o) => 1 + Math.min(WEAR_MAX, wearAge(o) * WEAR_STEP);
function wearState(o) { const a = o.age || 0; return a < 3 ? ['neuwertig', 'ok'] : a <= WEAR_FREE ? ['gut', 'ok'] : a <= WEAR_FREE + 4 ? ['abgenutzt', 'warn'] : ['marode', 'bad']; }

// Bauzeit in Spieltagen
const BDAYS = { alm: 2, huette: 2, restaurant: 4, kiosk: 1, schirmbar: 2, gaudialm: 10, parkplatz: 1, hotel: 6, resort: 12, verleih: 2, skischule: 2, funpark: 2, zeitmessung: 1, rettung: 2, kanone: 1, teich: 5, sprengmast: 2, pistenraupe: 3, flutlicht: 1, spielplatz: 2, aussicht: 3, bikeshop: 2, therme: 12, zipline: 4, gleitschirm: 2 };
const LDAYS = { teppich: 1, teller: 2, schlepp: 3, sessel2: 4, sessel4: 5, sessel6: 7, sessel8: 8, gondel: 9, kombi: 10, funitel: 12, dreis: 15, pendel: 14, standseil: 13 };
// Zeitmessanlage: Länge der Rennstrecke (m); sie liegt auf einem geraden Pistenstück, die Mittellinie der Piste
// darf höchstens COURSE_BEND m (bzw. ein Viertel der Pistenbreite) von der Geraden zwischen Start und Ziel abweichen
const COURSE_LEN = 300, COURSE_BEND = 6;
// Zip-Line (world.js planZip, sim.js airPos): Seil zwischen den Turmspitzen (top: Höhe über Start- bzw. Landeplattform),
// in der Mitte sag × Länge Durchhang; Fahrgäste hängen hang m darunter. Bauregeln: Gefälle minG … maxG, Seil mindestens
// clear m über dem Gelände, roof m über Dächern, lift m Höhenabstand zu Liftseilen; wo es tiefer als trees m hängt, fallen
// die Bäume. Landung im Tal oder höchstens land m von einem Wegpunkt. Zwei Seile im Abstand ropeGap. Je Seil startet
// rate Fahrgast pro Spielminute (eine Gruppe braucht k / rate Minuten); wer länger als wait Minuten warten müsste, geht.
const ZIP = { top: [8, 4.5], sag: 0.035, hang: 2.2, minG: 0.06, maxG: 0.35, clear: 8, roof: 4, lift: 10, trees: 20, land: 60, ropeGap: 3, rate: 0.5, wait: 15 };
// Gleitschirm-Startplatz: mindestens minH m über dem Tal, Hang ab slope; freier Abflug: ahead m voraus mindestens drop m
// tiefer, kein Liftseil näher als lift m; Landewiese höchstens glide × Höhenunterschied entfernt. Tandemflüge: pax der
// Gruppe fliegen mit, ein Tandempilot (pilots je Stufe) braucht turn Spielminuten je Flug samt Aufstieg.
const FLY = { minH: 250, slope: 0.2, ahead: 150, drop: 25, lift: 40, glide: 8, pax: 0.3, turn: 90 };
// Zustand „in der Luft“: so viele Sekunden dauert eine Zip-Fahrt bzw. ein Flug bei Tempo 1
const AIR_T = { zip: 8, fly: 45 };
const EXPRESS = 0.5; // Aufpreis für Expressbau (halbe Bauzeit)
const _bdefCache = new Map();
// Betrieb hat gerade zu (Alm im Winter): keine Gäste, keine Sitzplätze, kein Ziel für Hungrige
function bShut(G, b) { return BUILDINGS[b.type].closed === G.season; }
function bDef(b) {
  const lv = b.level || 1;
  const key = b.type + lv;
  let d = _bdefCache.get(key);
  if (!d) { d = { ...BUILDINGS[b.type] }; for (let i = 0; i < lv - 1; i++) Object.assign(d, BLEVELS[b.type][i]); d.level = lv; _bdefCache.set(key, d); }
  return d;
}
function bName(b) { const lv = b.level || 1; return lv > 1 ? BLEVELS[b.type][lv - 2].name : BUILDINGS[b.type].name; }
const maxLevel = (type) => 1 + (BLEVELS[type] ? BLEVELS[type].length : 0);

// Beschneiung: Wasser je Kanone und Nacht, freie Entnahme aus dem Bach
const WATER_GUN = 400, WATER_STREAM = 1600;

// Dorf: Infrastruktur, die die Gemeinde mit deinem Geld ausbaut
const VILLAGE_PROJECTS = {
  bus:  { name: 'Skibus-Linie', icon: '🚌', cost: 25000, daily: 300, days: 3, arrive: 220, desc: 'Busse bringen Gäste aus dem Umland – auch ohne Parkplatz. Kostet 300 € pro Tag.' },
  road: { name: 'Straßenausbau', icon: '🛣️', cost: 150000, days: 10, arrive: 320, desc: 'Breitere Zufahrt mit Kreisverkehr: weniger Stau, mehr Tagesgäste.' },
  mkt:  { name: 'Tourismusverband', icon: '📣', cost: 60000, days: 2, growth: 1.6, desc: 'Werbung für den Ort: Das Dorf wächst schneller, es entstehen mehr Ferienwohnungen.' },
  rail: { name: 'Bahnanschluss', icon: '🚆', cost: 450000, days: 20, arrive: 650, minStars: 3, desc: 'Ein Bahnhof im Dorf. Viele Gäste reisen klimafreundlich mit dem Zug an (+ Ruf).' },
};
// weitere Ausbaustufen für Skibus und Straße (teuer); Stufe 1 ist das Projekt oben
const VILLAGE_UPGRADES = {
  bus: [
    { name: 'Skibus im Viertelstundentakt', icon: '🚌', cost: 250000, days: 5, arrive: 400, daily: 600, desc: 'Mehr Busse auf mehr Linien bringen noch mehr Tagesgäste aus dem Umland. Kostet zusätzlich 600 € pro Tag.' },
    { name: 'Regionales Skibus-Netz', icon: '🚌', cost: 700000, days: 10, arrive: 800, daily: 1500, desc: 'Busse aus der ganzen Region im Takt – viele Gäste kommen ganz ohne Auto. Kostet zusätzlich 1.500 € pro Tag.' },
  ],
  road: [
    { name: 'Umfahrung mit Parkleitsystem', icon: '🛣️', cost: 900000, days: 15, arrive: 700, desc: 'Der Verkehr fließt am Ort vorbei, ein Leitsystem lotst die Autos zu freien Plätzen.' },
    { name: 'Schnellstraße mit Tunnel', icon: '🛣️', cost: 2500000, days: 30, arrive: 1500, desc: 'Eine schnelle Anbindung mit Tunnel – auch an Spitzentagen kaum Stau.' },
  ],
};
const VILLAGE_MAX = 60;     // maximale Zahl neuer Ferienhäuser
const VILLAGE_BEDS = 8;     // Gästebetten je Ferienhaus

const BCATS = [
  ['gastro', '🍲 Gastro'], ['service', '🏨 Service'], ['technik', '❄️ Technik'], ['sommer', '☀️ Sommer'], ['dorf', '🏘️ Dorf'],
];

const TREE_COST = 30, TREE_CUT = 25, TREE_CLEAR = 45;
// Wohnhaus einer echten Karte, das einer Station oder einem Gebäude weicht: Ablöse plus Abriss, nach Grundfläche
const HOUSE_BUY = 8000, HOUSE_BUY_M2 = 60, HOUSE_BUY_MAX = 60000; // typisches Haus (150 m²) rund 17.000 €
const GALLERY_COST = 60000; // Galerie über Hauptstraße oder Bahn, je Querung einer Piste oder eines Wegs (echte Karten)
// Brücke über einen Fluss (echte Karten): Grundpreis plus je m² Fahrbahn, höchstens BRIDGE_MAX m lang
const BRIDGE_BASE = 8000, BRIDGE_PER_M2 = 40, BRIDGE_MAX = 80;

const WEATHER = {
  sonne:   { name: 'Sonnig', icon: '☀️', guests: 1.2 },
  wolken:  { name: 'Bewölkt', icon: '⛅', guests: 1.0 },
  schnee:  { name: 'Schneefall', icon: '🌨️', guests: 0.85 },
  sturm:   { name: 'Sturm', icon: '🌬️', guests: 0.45 },
  nebel:   { name: 'Nebel', icon: '🌫️', guests: 0.75 },
  foehn:   { name: 'Föhn', icon: '🌡️', guests: 0.95 },
  regen:   { name: 'Regen', icon: '🌧️', guests: 0.5 },
  gewitter:{ name: 'Gewitter', icon: '⛈️', guests: 0.35 },
};

const DIFF = [null,
  { name: 'Blau', long: 'leicht', col: '#2f74e0', hex: 0x2f74e0 },
  { name: 'Rot', long: 'mittel', col: '#e03a32', hex: 0xe03a32 },
  { name: 'Schwarz', long: 'schwer', col: '#1d1d24', hex: 0x1d1d24 },
];

// show: Zeitfenster (Spielminuten), in dem das Event im Gebiet zu sehen ist (Schau in show.js, Ort aus eventSpot)
const EVENTS = {
  rennen:   { name: 'Skirennen', icon: '🏁', season: 'winter', cost: 9000, boost: 0.4, rep: 0.03, cooldown: 6, show: [630, 750], need: 'Eine rote oder schwarze Piste mit mind. 600 m.',
    check: (G) => G.paths.some((p) => p.type === 'piste' && p.diff >= 2 && p.len >= 600) },
  fackel:   { name: 'Fackelabfahrt & Feuerwerk', icon: '🎆', season: 'winter', cost: 4000, boost: 0.15, night: 2, rep: 0.02, cooldown: 5, show: [1140, 1215], need: 'Nachtskilauf (Flutlicht-Lift und beleuchtete Piste).',
    check: (G) => G.nightLifts > 0 },
  party:    { name: 'Après-Ski-Party', icon: '🎶', season: 'winter', cost: 5000, boost: 0.2, apres: 2, rep: 0.01, cooldown: 4, show: [900, 1050], need: 'Eine Schirmbar oder die Gaudi-Alm.',
    check: (G) => G.buildings.some((b) => BUILDINGS[b.type].apres) },
  konzert:  { name: 'Berg-Konzert', icon: '🎤', cost: 40000, boost: 0.8, rep: 0.05, cooldown: 12, show: [780, 930], need: 'Ein Bergrestaurant – die Bühne steht daneben.',
    check: (G) => G.buildings.some((b) => b.type === 'restaurant' && !b.build) },
  bergfest: { name: 'Bergfest mit Blasmusik', icon: '🎺', season: 'summer', cost: 6000, boost: 0.35, rep: 0.03, cooldown: 5, show: [660, 810], need: 'Eine Hütte oder ein Restaurant.',
    check: (G) => G.buildings.some((b) => b.type === 'huette' || b.type === 'restaurant') },
  bikerace: { name: 'Bike-Rennen', icon: '🚵', season: 'summer', cost: 7000, boost: 0.35, rep: 0.03, cooldown: 6, show: [630, 750], need: 'Ein Bike-Trail mit mind. 800 m.',
    check: (G) => G.paths.some((p) => p.type === 'trail' && p.len >= 800) },
};
// Stars des Berg-Konzerts (erfunden): song = Musikstück in public/audio/ (fehlt es, läuft die übliche Hüttenmusik)
const STARS = [
  { name: 'Hansi Hüttenkracher', what: 'Volks-Rock’n’Roll', song: 'konzert-hansi', ci: 0 },
  { name: 'DJ Lawine', what: 'Party-Beats', song: 'konzert-dj', ci: 4 },
  { name: 'Resi Alpenglühn', what: 'Alpen-Pop', song: 'konzert-resi', ci: 5 },
];
const EVENT_TEASER = {
  rennen: 'Die ersten Läufer stehen am Start, die Tore sind gesteckt und am Zielhang warten die Fans.',
  fackel: 'Die Skilehrer fahren mit Fackeln als Lichterkette die Piste hinunter, danach gibt es Feuerwerk.',
  party: 'Der DJ legt los, vor der Bar wird getanzt und es regnet Konfetti.',
  konzert: 'Die Bühne am Bergrestaurant steht, die Fans drängen sich davor – gleich geht es los.',
  bergfest: 'Die Blaskapelle spielt im Pavillon auf, um den Maibaum wird getanzt.',
  bikerace: 'Die Fahrer stürzen sich einzeln in den Trail, im Ziel warten die Zuschauer.',
};
function eventTitle(ev) { const E = EVENTS[ev.id]; return E.name + (ev.id === 'konzert' && STARS[ev.star] ? ' mit ' + STARS[ev.star].name : ''); }

const PISTE_NAMES = ['Gamsabfahrt', 'Edelweiß', 'Sonnenhang', 'Murmeltier', 'Adlerflug', 'Fuchsrinne', 'Kaiserweg',
  'Steinbock', 'Lärchenhang', 'Gipfelstürmer', 'Hasenpfad', 'Schneehase', 'Bärenfalle', 'Teufelsrinne', 'Panorama',
  'Talabfahrt', 'Almrausch', 'Enzian', 'Kristall', 'Wilde Hilde', 'Zirbenweg', 'Firnhang', 'Jägerpfad', 'Hexenkessel',
  'Gletscherblick', 'Sonnenwiese', 'Rehsprung', 'Kuhalm', 'Wolkenweg', 'Silberfuchs'];
const TRAIL_NAMES = ['Wurzelpfad', 'Flowline', 'Steinmandl', 'Almtrail', 'Murmeltier-Trail', 'Kurvenwunder', 'Hirschsprung', 'Schotterzauber'];
const LIFT_NAMES = ['Sonnenjet', 'Gipfelbahn', 'Almexpress', 'Edelweißlift', 'Adlerbahn', 'Murmeltierlift', 'Panoramabahn',
  'Kristallbahn', 'Gamsjet', 'Talbahn', 'Zirbenlift', 'Steinbockbahn', 'Firnexpress', 'Bergblick', 'Wolkenflitzer', 'Höhenrausch'];
const HUT_NAMES = ['Almhütte', 'Gamsstüberl', 'Zirbenhütte', 'Enzianalm', 'Schneerose', 'Bergkristall', 'Murmelstube',
  'Kaiseralm', 'Hüttenzauber', 'Sonnenalm', 'Wolkenstube', 'Latschenalm', 'Brotzeitstadl'];
const FIRST = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hannes', 'Ida', 'Jonas', 'Klara', 'Leon', 'Mia', 'Noah',
  'Olga', 'Paul', 'Quirin', 'Rosa', 'Sepp', 'Tilda', 'Uwe', 'Vroni', 'Willi', 'Xaver', 'Yvonne', 'Zoe', 'Lukas', 'Lena', 'Max', 'Sophie',
  'Moritz', 'Luisa', 'Toni', 'Resi', 'Franzi', 'Kathi'];

const SKIER_COLORS = [0xe2543f, 0x2f74e0, 0xf2b134, 0x2f9d6a, 0x9b59d0, 0xff7aa8, 0x18a0b8, 0xf07c28, 0x3b3b4a, 0xc0392b, 0xffffff, 0x6fcf4a];

const COMPLAINTS = {
  hard:   { icon: '😰', text: 'Pisten zu schwer', tip: 'Baue leichte (blaue) Pisten: Punkte flach oder quer zum Hang setzen.' },
  hunger: { icon: '🍽️', text: 'Hunger', tip: 'Baue Hütten oder Kioske direkt an die Pisten.' },
  queue:  { icon: '⏳', text: 'Lange Wartezeiten', tip: 'Baue weitere oder stärkere Lifte.' },
  bumpy:  { icon: '〰️', text: 'Buckelpisten', tip: 'Eine Pistenraupen-Garage präpariert nachts die Pisten.' },
  snow:   { icon: '🟫', text: 'Zu wenig Schnee', tip: 'Stelle Schneekanonen neben die Pisten.' },
  price:  { icon: '💸', text: 'Zu teuer', tip: 'Senke den Preis unter Finanzen.' },
  stuck:  { icon: '🆘', text: 'Kein Weg ins Tal', tip: 'Jede Piste muss zu einem Lift oder ins Tal führen.' },
  cold:   { icon: '🥶', text: 'Kälte', tip: 'Hütten zum Aufwärmen helfen.' },
  boring: { icon: '🥱', text: 'Zu wenig Abwechslung', tip: 'Mehr Pisten und Wege in verschiedenen Farben bauen.' },
  crowd:  { icon: '👥', text: 'Überfüllte Pisten', tip: 'Mehr Pisten bauen, um die Gäste zu verteilen.' },
  free:   { icon: '🏔️', text: 'Freeride-Hänge gesperrt', tip: 'Ein Lawinensprengmast hält die Hänge nach Neuschnee offen.' },
  apres:  { icon: '🎶', text: 'Kein Après-Ski', tip: 'Baue eine Schirmbar oder die Gaudi-Alm im Tal – am besten am Ende der Talabfahrt.' },
  help:   { icon: '🚑', text: 'Verletzte warten lange auf Hilfe', tip: 'Baue eine Pistenrettung nahe den Pisten – mit Motorschlitten oder Hubschrauber ist sie schneller da.' },
};
function topComplaints(T, n = 2) {
  const c = T.cmp || {};
  const total = Math.max(1, T.guests);
  return Object.keys(c).map((k) => [k, c[k] / total]).filter(([, v]) => v > 0.08).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

// Ziele: der Reihe nach in sieben Kapiteln (ch). Erreicht ist nicht abgeholt – die Prämie gibt es im Aufgabenbrett.
// check(G) oder prog(G) → [Stand, Ziel] (ohne check gilt das Ziel als erreicht, wenn der Stand das Ziel erreicht),
// tip = „So geht's“, go = wohin „Zeigen“ führt ({ cat, bcat, lcat } Bauleiste, { tab } Menü-Reiter, { sub } Aufgabenbrett),
// season = nur in dieser Saison erreichbar (für das Fokus-Ziel), fmt 'money'/'km'/'stars' für die Anzeige des Stands
const GOALS = [
  // Kapitel 1: Aller Anfang
  { id: 'lift1', ch: 1, text: 'Baue einen Lift, der im Tal startet', reward: 8000, check: (G) => G.lifts.some((l) => inValley(G, l.a.x, l.a.z)),
    tip: 'Unter Lifte → Sessel: Talstation in den grünen Talboden, Bergstation den Hang hinauf.', go: { cat: 'lift', lcat: 'sessel' } },
  { id: 'piste2', ch: 1, text: 'Lege 2 Pisten an', reward: 8000, prog: (G) => [G.paths.filter((p) => p.type === 'piste').length, 2],
    tip: 'Unter Wege → Piste: Punkte von der Bergstation bergab bis ins Tal oder zu einem Lift setzen.', go: { cat: 'path' } },
  { id: 'huette', ch: 1, text: 'Eröffne eine Hütte oder ein Restaurant', reward: 6000, check: (G) => G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro'),
    tip: 'Unter Gebäude → Gastro. Direkt neben eine Piste setzen, sonst kommt kein Gast vorbei.', go: { cat: 'build', bcat: 'gastro' } },
  { id: 'g200', ch: 1, text: '200 Gäste an einem Tag', reward: 12000, prog: (G) => [G.record, 200],
    tip: 'Mehr Lifte und Pisten, ein Parkplatz im Tal und zufriedene Gäste bringen mehr Besucher.', go: { tab: 'overview' } },
  { id: 'plus', ch: 1, text: 'Schließe einen Tag mit Gewinn ab', reward: 6000, check: (G) => { const h = G.history[G.history.length - 1]; return !!h && h.income > h.costs; },
    tip: 'Die Einnahmen müssen die Tageskosten übersteigen. Prüfe unter Finanzen den Ticketpreis und schließe Lifte, die kaum jemand nutzt.', go: { tab: 'finance' } },
  // Kapitel 2: Ein richtiges Skigebiet
  { id: 'farben', ch: 2, text: 'Je eine blaue, rote und schwarze Piste', reward: 15000, prog: (G) => [[1, 2, 3].filter((d) => G.paths.some((p) => p.type === 'piste' && p.diff === d)).length, 3],
    tip: 'Die Steilheit bestimmt die Farbe: flach oder quer zum Hang wird blau, direkt hinunter rot oder schwarz.', go: { cat: 'path' } },
  { id: 'land', ch: 2, text: 'Kaufe ein weiteres Grundstück', reward: 10000, check: (G) => G.owned.filter(Boolean).length > G.startOwned,
    tip: 'Unter Land ein Grundstück antippen, das an dein Gebiet grenzt.', go: { cat: 'land' } },
  { id: 'kanone', ch: 2, text: 'Stelle 5 Schneekanonen auf', reward: 10000, season: 'winter', prog: (G) => [G.buildings.filter((b) => b.type === 'kanone').length, 5],
    tip: 'Schneekanonen stehen unter Gebäude → Technik. Stelle sie direkt neben die Piste.', go: { cat: 'build', bcat: 'technik' } },
  { id: 'event', ch: 2, text: 'Veranstalte ein Event', reward: 8000, check: (G) => G.eventsHeld > 0,
    tip: 'Im Menü unter Events ein Event für morgen planen – es lockt zusätzliche Gäste an.', go: { tab: 'events' } },
  { id: 'raupe', ch: 2, text: 'Baue eine Pistenraupen-Garage', reward: 12000, check: (G) => G.buildings.some((b) => b.type === 'pistenraupe'),
    tip: 'Unter Gebäude → Technik. Präpariert jede Nacht die Pisten – keine Buckelpisten mehr.', go: { cat: 'build', bcat: 'technik' } },
  // Kapitel 3: Bergsommer
  { id: 'sommer', ch: 3, text: 'Starte in die erste Sommersaison', reward: 15000, season: 'summer', check: (G) => G.season === 'summer',
    tip: 'Spiele den Winter zu Ende – danach beginnt der Bergsommer.' },
  { id: 'wander', ch: 3, text: 'Lege einen Wanderweg an', reward: 6000, check: (G) => G.paths.some((p) => p.type === 'wander'),
    tip: 'Unter Wege → Wanderweg: von einer Bergstation hinunter ins Tal oder zu einem Lift.', go: { cat: 'path' } },
  { id: 'sattr', ch: 3, text: 'Baue einen Spielplatz, eine Aussichtsplattform oder eine Sommerrodelbahn', reward: 10000,
    check: (G) => G.buildings.some((b) => b.type === 'spielplatz' || b.type === 'aussicht') || G.paths.some((p) => p.type === 'rodel'),
    tip: 'Unter Gebäude → Sommer stehen Spielplatz und Aussichtsplattform, die Sommerrodelbahn unter Wege.', go: { cat: 'build', bcat: 'sommer' } },
  { id: 'slift2', ch: 3, text: '2 Lifte, die auch im Sommer fahren', reward: 10000, prog: (G) => [G.lifts.filter((l) => !l.feeder && LIFTS[l.type].summer).length, 2],
    tip: 'Sessel-, Kabinen- und Pendelbahnen fahren auch im Sommer, Schlepplifte und Förderbänder nicht.', go: { cat: 'lift', lcat: 'sessel' } },
  { id: 's300', ch: 3, text: '300 Gäste an einem Sommertag', reward: 15000, season: 'summer',
    prog: (G) => [G.history.reduce((m, h) => (h.s === 'summer' ? Math.max(m, h.guests) : m), 0), 300],
    tip: 'Wanderwege, Bike-Trails, die Sommerrodelbahn und Aussichtsplattformen locken Sommergäste.', go: { tab: 'overview' } },
  // Kapitel 4: Komfort und Gaudi
  { id: 'gondel', ch: 4, text: 'Baue eine Kabinenbahn', reward: 20000, check: (G) => G.lifts.some((l) => LIFTS[l.type].group === 'kabine'),
    tip: 'Unter Lifte → Kabinen. Bequem, schnell und auch im Sommer in Betrieb.', go: { cat: 'lift', lcat: 'kabine' } },
  { id: 'nacht', ch: 4, text: 'Biete Nachtskilauf an', reward: 15000, season: 'winter', check: (G) => G.nightLifts > 0,
    tip: 'Stelle Flutlicht (Gebäude → Technik) an eine Piste, die zu einem Lift führt.', go: { cat: 'build', bcat: 'technik' } },
  { id: 'hotel', ch: 4, text: 'Baue ein Hotel', reward: 30000, check: (G) => G.buildings.some((b) => BUILDINGS[b.type].beds),
    tip: 'Unter Gebäude → Service. Übernachtungsgäste kommen jeden Tag und bringen Geld.', go: { cat: 'build', bcat: 'service' } },
  { id: 'g1000', ch: 4, text: '1.000 Gäste an einem Tag', reward: 50000, prog: (G) => [G.record, 1000],
    tip: 'Mehr Pistenkilometer, Parkplätze, Hotels, Skibus und Events bringen mehr Gäste.', go: { tab: 'overview' } },
  { id: 'stern4', ch: 4, text: 'Erreiche 4 Sterne', reward: 25000, fmt: 'stars', prog: (G) => [Math.round(G.reputation * 50) / 10, 4],
    tip: 'Zufriedene Gäste: kurze Wartezeiten, genug Hütten, gepflegte Pisten. Woran es hapert, steht in der Übersicht.', go: { tab: 'overview' } },
  // Kapitel 5: Mehr als Pisten
  { id: 'teich', ch: 5, text: 'Baue einen Speicherteich', reward: 15000, check: (G) => G.buildings.some((b) => b.type === 'teich'),
    tip: 'Unter Gebäude → Technik. Ohne Teich reicht das Wasser nur für wenige Schneekanonen.', go: { cat: 'build', bcat: 'technik' } },
  { id: 'tour', ch: 5, text: 'Lege eine Skitourenroute an', reward: 10000, check: (G) => G.paths.some((p) => p.type === 'tour'),
    tip: 'Unter Wege → Skitourenroute: vom Tal bergauf bis zu einer Piste.', go: { cat: 'path' } },
  { id: 'dorf', ch: 5, text: 'Das Dorf wächst auf 15 Ferienhäuser', reward: 40000, prog: (G) => [G.village ? G.village.houses : 0, 15],
    tip: 'Das Dorf wächst am Saisonende mit deinen Gästen. Der Tourismusverband (Dorf) lässt es schneller wachsen.', go: { tab: 'village' } },
  { id: 'km20', ch: 5, text: '20 km Pisten', reward: 40000, fmt: 'km', prog: (G) => [Math.floor(taskKm(G, ['piste']) * 10) / 10, 20],
    tip: 'Lange Abfahrten von hohen Bergstationen bringen schnell Kilometer.', go: { cat: 'path' } },
  { id: 'rettung', ch: 5, text: 'Baue eine Pistenrettung', reward: 12000, check: (G) => G.buildings.some((b) => b.type === 'rettung'),
    tip: 'Unter Gebäude → Technik. Die Pistenretter holen Verletzte – nah an den Pisten sind sie schneller da.', go: { cat: 'build', bcat: 'technik' } },
  // Kapitel 6: Ganz nach oben
  { id: 'gipfel', ch: 6, text: 'Baue eine Pendel- oder 3S-Bahn', reward: 60000, check: (G) => G.lifts.some((l) => l.type === 'pendel' || l.type === 'dreis'),
    tip: 'Unter Lifte → Pendel & Bahn. Die großen Bahnen gibt es ab 3 bzw. 3,5 Sternen.', go: { cat: 'lift', lcat: 'pendel' } },
  { id: 'bahn', ch: 6, text: 'Hol den Bahnanschluss ins Dorf', reward: 80000, check: (G) => G.village && G.village.done.includes('rail'),
    tip: 'Ein Dorfprojekt ab 3 Sternen – nur wo eine Bahnlinie in der Nähe ist.', go: { tab: 'village' } },
  { id: 'g3000', ch: 6, text: '3.000 Gäste an einem Tag', reward: 100000, prog: (G) => [G.record, 3000],
    tip: 'Große Bahnen, viele Hotels und Anreise per Bus und Bahn – und ein Event an einem Ferientag.', go: { tab: 'overview' } },
  { id: 'mio', ch: 6, text: '1 Million € auf dem Konto', reward: 0, fmt: 'money', prog: (G) => [Math.max(0, Math.round(G.money)), 1e6],
    tip: 'Sparen lohnt sich – denk an die Gewinnsteuer am Saisonende. Was du baust, mindert sie.', go: { tab: 'finance' } },
  { id: 'siegel1', ch: 6, text: 'Erhalte ein Gütesiegel', reward: 50000, prog: (G) => [(G.seals || []).length, 1],
    tip: 'Gütesiegel werden am Saisonende vergeben. Unter Umfeld siehst du, was jedem Siegel noch fehlt.', go: { sub: 'umfeld' } },
  // Kapitel 7: Legende der Alpen
  { id: 'siegel4', ch: 7, text: 'Sammle 4 Gütesiegel', reward: 100000, prog: (G) => [(G.seals || []).length, 4],
    tip: 'Unter Umfeld stehen alle Siegel mit dem, was noch fehlt.', go: { sub: 'umfeld' } },
  { id: 'verbund', ch: 7, text: 'Schließe den Skiverbund mit dem Nachbargebiet', reward: 100000, check: (G) => !!(G.rival && G.rival.link),
    tip: 'Braucht eine Kabinen- oder Pendelbahn zum Rand deines Gebiets und 3,5 Sterne. Mehr unter Umfeld.', go: { sub: 'umfeld' } },
  { id: 'rang', ch: 7, text: 'Erreiche den Rang „Weltklasse“', reward: 60000, prog: (G) => [G.prestige || 0, PRESTIGE_RANKS[3][0]],
    tip: 'Prestige gibt es für Medaillen, Kapitel, Saisonaufträge und Gütesiegel.', go: { sub: 'medaillen' } },
  { id: 'stern45', ch: 7, text: 'Beende eine Saison mit 4,5 Sternen', reward: 60000, check: (G) => G.seasonLog.some((s) => s.rating >= 0.9),
    tip: 'Halte die Gäste die ganze Saison über zufrieden – am letzten Tag zählt die Bewertung.', go: { tab: 'overview' } },
  { id: 'gold5', ch: 7, text: 'Hole 5 Medaillen in Gold', reward: 60000, prog: (G) => [Object.keys(MEDALS).filter((id) => (G.medals[id] || 0) >= 3).length, 5],
    tip: 'Unter Medaillen siehst du, wie weit es bis Gold ist.', go: { sub: 'medaillen' } },
];
const goalProg = (G, g) => (g.prog ? g.prog(G) : null);
const goalOk = (G, g) => { if (g.check) return !!g.check(G); const [cur, goal] = g.prog(G); return cur >= goal; };

// Kapitel: der rote Faden der Karriere. Betriebsleiter Schorsch leitet ein (intro) und gratuliert (outro).
// Ein abgeholtes Kapitel bringt eine Medaille (G.medals.k1 …), money und CHAPTER_PRESTIGE und schaltet Bauten mit ch frei.
const CHAPTERS = [
  { n: 1, name: 'Aller Anfang', icon: '🚡', money: 10000,
    intro: 'Servus, ich bin der Schorsch, dein Betriebsleiter. Ein Hang, ein Dorf und eine Idee – bringen wir die ersten Gäste auf den Berg.',
    outro: 'Sauber! Der Anfang ist gemacht, im Dorf redet man schon über uns.' },
  { n: 2, name: 'Ein richtiges Skigebiet', icon: '⛷️', money: 20000,
    intro: 'Die Leut fragen nach mehr Auswahl – und nach gescheitem Schnee. Zeit, aus dem Übungshang ein richtiges Skigebiet zu machen.',
    outro: 'Blau, Rot, Schwarz, Kunstschnee und frisch präpariert – jetzt sind wir ein richtiges Skigebiet!' },
  { n: 3, name: 'Bergsommer', icon: '☀️', money: 25000,
    intro: 'Wenn der Schnee weg ist, ist der Berg noch lange nicht zu. Wanderer und Familien wollen auch hinauf – lass die Lifte im Sommer laufen.',
    outro: 'Was für ein Sommer! Der Berg lebt jetzt das ganze Jahr.' },
  { n: 4, name: 'Komfort und Gaudi', icon: '🚠', money: 40000,
    intro: 'Die Gäste werden anspruchsvoller: warme Kabinen, Flutlicht am Abend und ein Bett im Ort. Und feiern wollen sie auch.',
    outro: 'Vier Sterne und ein volles Haus – so stellen sich die Leut Skiurlaub vor.' },
  { n: 5, name: 'Mehr als Pisten', icon: '🏔️', money: 60000,
    intro: 'Ein großes Gebiet braucht mehr als Pisten: Wasser für die Kanonen, Platz für Tourengeher, ein wachsendes Dorf – und jemand, der hilft, wenn was passiert.',
    outro: 'Schneesicher, sicher und ein Dorf, das mit uns wächst. Respekt!' },
  { n: 6, name: 'Ganz nach oben', icon: '🚞', money: 100000,
    intro: 'Jetzt geht es um die großen Namen: eine Bahn bis zum Gipfel, ein Bahnhof im Dorf und das erste Gütesiegel.',
    outro: 'Vom Tal bis zum Gipfel – unser Gebiet spielt jetzt in der ersten Liga.' },
  { n: 7, name: 'Legende der Alpen', icon: '🏆', money: 0,
    intro: 'Eins fehlt noch: dass man in den ganzen Alpen von uns redet. Siegel, Verbund, Weltklasse – pack ma’s!',
    outro: 'Ich hab’s immer gewusst: Du bist eine Legende der Alpen. Es war mir eine Ehre, Chef!' },
];
const CHAPTER_PRESTIGE = 10;
const chapterDone = (G, n) => !!(G.medals && G.medals['k' + n]); // Kapitel abgeholt
const chapterGoals = (n) => GOALS.filter((g) => g.ch === n);
// erstes Kapitel, das noch nicht abgeholt ist (null = alle geschafft)
const chapterNow = (G) => CHAPTERS.find((c) => !chapterDone(G, c.n)) || null;
// das Ziel für die HUD-Pille: erstes offenes Ziel in Kapitelreihenfolge, das in dieser Saison erreichbar ist
const goalFocus = (G) => GOALS.find((g) => !G.goalsDone.includes(g.id) && (!g.season || g.season === G.season)) || null;
// Bauten und Wege, die ein Kapitel vorzeitig freischaltet (Feld ch an den Einträgen mit from)
const chapterUnlocks = (n) => [...Object.values(BUILDINGS), ...Object.values(PATHS)].filter((d) => d.ch === n);

// Medaillen in Bronze, Silber und Gold: val liefert den aktuellen Wert, steps die Schwellen (oder (G) => Schwellen)
const MEDAL_TIERS = ['Bronze', 'Silber', 'Gold'], MEDAL_ICONS = ['🥉', '🥈', '🥇'];
const MEDAL_PRESTIGE = [2, 4, 8];
// höchster Punkt des bebaubaren Gebiets über dem Tal (für die Höhen-Medaille; je Spiel einmal gerechnet, nicht gespeichert)
function mapRelief(G) {
  if (G._relief) return G._relief;
  const H = G.H0 || G.H; let m = BASE_ALT;
  if (H) for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) if (inPlay(i * CELL, j * CELL)) m = Math.max(m, H[hIdx(i, j)]);
  return (G._relief = Math.max(150, m - BASE_ALT));
}
const MEDALS = {
  gaeste:  { name: 'Publikumsmagnet', icon: '👥', unit: 'Gäste an einem Tag', steps: [500, 2000, 5000], val: (G) => G.record },
  km:      { name: 'Pistenbauer', icon: '⛷️', unit: 'km Pisten', fmt: 'km', steps: [5, 20, 40], val: (G) => Math.floor(taskKm(G, ['piste']) * 10) / 10 },
  // Gebiete mit wenig Höhenunterschied (Feldberg, Donautal): Schwellen als Anteil des möglichen Höhenunterschieds
  hoehe:   { name: 'Gipfelstürmer', icon: '🏔️', unit: 'm Bergstation über dem Tal', steps: (G) => { const R = mapRelief(G); return [400, 800, 1200].map((s, i) => Math.min(s, Math.round(R * [0.35, 0.6, 0.85][i] / 10) * 10)); },
    val: (G) => Math.round(G.lifts.reduce((m, l) => (l.build || l.feeder || !l.g ? m : Math.max(m, l.g.ay - BASE_ALT, l.g.by - BASE_ALT)), 0)) },
  sterne:  { name: 'Gästeliebling', icon: '⭐', unit: 'Saisons mit 4 Sternen', steps: [1, 3, 6], val: (G) => G.seasonLog.filter((s) => s.rating >= 0.8).length },
  sommer:  { name: 'Ganzjahresbetrieb', icon: '☀️', unit: 'Gäste in einem Sommer', steps: [5000, 20000, 50000], val: (G) => G.seasonLog.reduce((m, s) => (s.season === 'summer' ? Math.max(m, s.guests) : m), 0) },
  events:  { name: 'Gastgeber', icon: '🎪', unit: 'Events', steps: [1, 8, 20], val: (G) => G.eventsHeld || 0 },
  dorf:    { name: 'Dorfentwickler', icon: '🏘️', unit: 'Ferienhäuser', steps: [15, 30, 50], val: (G) => (G.village ? G.village.houses : 0) },
  konto:   { name: 'Geschäftssinn', icon: '💶', unit: 'auf dem Konto', fmt: 'money', steps: [1e6, 5e6, 20e6], val: (G) => Math.max(0, Math.round(G.money)) },
  siegel:  { name: 'Ausgezeichnet', icon: '🎖️', unit: 'Gütesiegel', steps: [1, 4, 8], val: (G) => (G.seals || []).length },
  auftrag: { name: 'Verlässlich', icon: '📋', unit: 'erfüllte Saisonaufträge', steps: [3, 10, 25], val: (G) => G.stats.tasks },
  rettung: { name: 'Schutzengel', icon: '🚑', unit: 'gerettete Gäste', steps: [10, 50, 200], val: (G) => G.stats.rescues },
  wunsch:  { name: 'Offenes Ohr', icon: '💬', unit: 'erfüllte Gästewünsche', steps: [2, 8, 20], val: (G) => G.stats.wishes },
  fahrt:   { name: 'Selbst ist der Chef', icon: '🏁', unit: 'eigene Abfahrten bis ins Ziel', steps: [1, 10, 30], val: (G) => G.stats.rides },
};
const newStats = (o) => ({ tasks: 0, rescues: 0, wishes: 0, rides: 0, ...(o || {}) });
const medalSteps = (G, id) => { const s = MEDALS[id].steps; return typeof s === 'function' ? s(G) : s; };
const medalTier = (G, id) => { const v = MEDALS[id].val(G); return medalSteps(G, id).filter((s) => v >= s).length; };
// alle Medaillen: Stufen der Leistungs-Medaillen plus abgeholte Kapitel
const medalCount = (G) => Object.keys(MEDALS).reduce((s, id) => s + ((G.medals && G.medals[id]) || 0), 0) + CHAPTERS.filter((c) => chapterDone(G, c.n)).length;

// Gästewunsch: dieselbe Beschwerde an den letzten 2 Tagen → WISH_OK Tage hintereinander ohne sie in den nächsten WISH_DAYS Tagen
const WISH_PAUSE = 5, WISH_DAYS = 8, WISH_OK = 3, WISH_REWARD = 5000, WISH_REP = 0.005;
const WISH_SKIP = ['price', 'cold']; // lässt sich mit dem Preisregler beliebig auslösen bzw. nicht beheben

// ---------- Spätes Spiel (Karriere ab Jahr LATE_YEAR): Saisonaufträge, Prestige, Gütesiegel, Klima, Konkurrenz, Trends ----------
const LATE_YEAR = 3;
// Klimawandel: ab Jahr WARM_FROM wird jeder Winter WARM_STEP °C wärmer (höchstens WARM_MAX), je Grad fällt WARM_SNOW weniger Neuschnee
const WARM_FROM = 4, WARM_STEP = 0.2, WARM_MAX = 3, WARM_SNOW = 0.08;
const warmSnow = (G) => 1 - (G.warm || 0) * WARM_SNOW;
// Prestige: Punkte aus Medaillen, Kapiteln, Saisonaufträgen und Gütesiegeln; der Rang bringt etwas mehr Nachfrage
const PRESTIGE_RANKS = [[0, 'Geheimtipp'], [80, 'Regional bekannt'], [200, 'Alpen-Klassiker'], [400, 'Weltklasse'], [700, 'Legende der Alpen']];
function prestigeRank(p) { let i = 0; while (i + 1 < PRESTIGE_RANKS.length && p >= PRESTIGE_RANKS[i + 1][0]) i++; return { i, name: PRESTIGE_RANKS[i][1], from: PRESTIGE_RANKS[i][0], next: PRESTIGE_RANKS[i + 1] ? PRESTIGE_RANKS[i + 1][0] : null }; }
const SEAL_PRESTIGE = 25, SEAL_DEMAND = 0.03, TASKS_ALL = 10; // Punkte je Siegel, Nachfrage je Siegel, Zusatzpunkte für alle drei Aufträge
const bLevelN = (G, type, lv) => G.buildings.filter((b) => b.type === type && !b.build && (b.level || 1) >= lv).length;
// Gütesiegel: werden am Saisonende geprüft und bleiben für immer. parts = Teilbedingungen (ok(G) oder prog(G) → [Stand, Ziel]);
// check (alle Teile erfüllt) und need (Fließtext) werden daraus abgeleitet
const SEALS = {
  familie: { name: 'Familienskigebiet', icon: '👨‍👩‍👧', parts: [
    { text: 'Förderband', ok: (G) => G.lifts.some((l) => l.type === 'teppich' && !l.build) },
    { text: 'Kinderland (Skischule Stufe 2)', ok: (G) => bLevelN(G, 'skischule', 2) > 0 },
    { text: '3 blaue Pisten', prog: (G) => [G.paths.filter((p) => p.type === 'piste' && p.diff === 1).length, 3] },
    { text: 'Rodelbahn oder Spielplatz', ok: (G) => G.paths.some((p) => p.type === 'schlitten' || p.type === 'rodel') || bLevelN(G, 'spielplatz', 1) > 0 },
  ] },
  freeride: { name: 'Freeride-Mekka', icon: '🏔️', parts: [
    { text: '3 Freeride-Hänge', prog: (G) => [G.nav && G.nav.free ? G.nav.free.size : 0, 3] },
    { text: 'Lawinensprengmast', ok: (G) => bLevelN(G, 'sprengmast', 1) > 0 },
    { text: 'Skitourenroute', ok: (G) => G.paths.some((p) => p.type === 'tour') },
    { text: 'Heliport (Pistenrettung Stufe 3)', ok: (G) => bLevelN(G, 'rettung', 3) > 0 },
  ] },
  genuss: { name: 'Genussregion', icon: '🍷', parts: [
    { text: '3 Gastro-Betriebe auf höchster Stufe', prog: (G) => [G.buildings.filter((b) => !b.build && BUILDINGS[b.type].cat === 'gastro' && (b.level || 1) >= maxLevel(b.type)).length, 3] },
    { text: '5-Sterne-Wellnesshotel oder Grand Resort', ok: (G) => bLevelN(G, 'hotel', 3) + bLevelN(G, 'resort', 3) > 0 },
  ] },
  sport: { name: 'Rennsport-Zentrum', icon: '🏁', parts: [
    { text: 'Zeitmessanlage', ok: (G) => bLevelN(G, 'zeitmessung', 1) > 0 },
    { text: 'Snowpark (Funpark Stufe 2)', ok: (G) => bLevelN(G, 'funpark', 2) > 0 },
    { text: 'Schwarze Piste ab 800 m', ok: (G) => G.paths.some((p) => p.type === 'piste' && p.diff === 3 && p.len >= 800) },
    { text: '5 veranstaltete Events', prog: (G) => [G.eventsHeld || 0, 5] },
  ] },
  anreise: { name: 'Sanfte Anreise', icon: '🚆', parts: [
    { text: 'Bahnanschluss', ok: (G) => !!G.village && G.village.done.includes('rail') },
    { text: 'Regionales Skibus-Netz (Skibus Stufe 3)', ok: (G) => !!G.village && G.village.done.includes('bus') && ((G.village.lv && G.village.lv.bus) || 0) >= 2 },
  ] },
  schnee: { name: 'Schneesicher', icon: '❄️', parts: [
    { text: '15 Schneekanonen', prog: (G) => [bLevelN(G, 'kanone', 1), 15] },
    { text: 'Großer Speicherteich (Stufe 2)', ok: (G) => bLevelN(G, 'teich', 2) > 0 },
    { text: 'Pistenzentrum (Pistenraupen Stufe 3)', ok: (G) => bLevelN(G, 'pistenraupe', 3) > 0 },
  ] },
  ganzjahr: { name: 'Ganzjahresziel', icon: '🌄', parts: [
    { text: 'Ein Sommer mit mindestens 90 % der Gäste des Winters davor (bei mindestens 25.000 Wintergästen)',
      ok: (G) => { const L = G.seasonLog, s = L[L.length - 1], w = L[L.length - 2]; return !!(s && w && s.season === 'summer' && w.season === 'winter' && w.guests >= 25000 && s.guests >= w.guests * 0.9); } },
  ] },
  spitze: { name: 'Spitzengebiet', icon: '🌟', parts: [
    { text: 'Zwei Saisons hintereinander mit mindestens 4,5 Sternen beenden', ok: (G) => { const L = G.seasonLog; return L.length >= 2 && L[L.length - 1].rating >= 0.9 && L[L.length - 2].rating >= 0.9; } },
  ] },
};
const sealPartOk = (G, q) => { if (q.ok) return !!q.ok(G); const [cur, goal] = q.prog(G); return cur >= goal; };
for (const id in SEALS) {
  const S = SEALS[id];
  S.check = (G) => S.parts.every((q) => sealPartOk(G, q));
  S.need = S.parts.length > 1 ? S.parts.slice(0, -1).map((q) => q.text).join(', ') + ' und ' + S.parts[S.parts.length - 1].text + '.' : S.parts[0].text + '.';
}
// Gästetrends: wechseln alle TREND_YEARS Jahre; m = Faktoren in computeDemand
const TREND_YEARS = 2;
const TRENDS = {
  tour:     { name: 'Skitouren-Boom', icon: '🥾', desc: 'Skitourenrouten locken im Winter viel mehr Gäste an.', m: { tour: 2.5 } },
  langlauf: { name: 'Langlauf-Welle', icon: '🎿', desc: 'Auf deine Loipen kommen deutlich mehr Langläufer.', m: { xc: 1.7 } },
  rodel:    { name: 'Rodel-Fieber', icon: '🛷', desc: 'Rodelbahnen sind gefragt – im Winter und im Sommer.', m: { sled: 1.7, rodel: 1.6 } },
  freeride: { name: 'Powder-Hype', icon: '🏔️', desc: 'Freeride-Hänge ziehen im Winter fast doppelt so stark.', m: { free: 1.9 } },
  park:     { name: 'Freestyle-Szene', icon: '🤸', desc: 'Funparks und Zeitmessanlagen sind doppelt so beliebt.', m: { park: 2 } },
  bike:     { name: 'E-Bike-Welle', icon: '🚵', desc: 'Bike-Trails und Bike-Stationen bringen im Sommer viel mehr Gäste.', m: { bike: 1.5 } },
  wander:   { name: 'Wander-Lust', icon: '🥾', desc: 'Wanderwege und Aussichtsplattformen sind im Sommer besonders gefragt.', m: { wander: 1.6 } },
  familie:  { name: 'Familienurlaub', icon: '👨‍👩‍👧', desc: 'Spielplätze, Skischulen und Förderbänder locken mehr Familien an.', m: { family: 2 } },
  nacht:    { name: 'Nachtschwärmer', icon: '🌙', desc: 'Nachtskilauf ist angesagt: deutlich mehr Gäste am Abend.', m: { night: 1.6 } },
};
// Konkurrenz: Namen des Nachbargebiets, Wachstum der Pistenkilometer je Jahr, Obergrenze
const RIVAL_NAMES = ['Kaiserjoch', 'Silbertal', 'Hochfirst', 'Almkogel', 'Zirbenkar', 'Gamsleiten', 'Sonnwendjoch', 'Weißhorn'];
const RIVAL_KM0 = 12, RIVAL_GROW = [3, 5], RIVAL_MAX = 70;
const rivalFair = (R, winter) => (winter ? 42 + fairKm(R.km) : 30 + fairKm(R.km) * 0.56);
const rivalPrice = (R, winter) => Math.round(rivalFair(R, winter) * R.pf);
// Skiverbund mit dem Nachbargebiet: Vertrag (cost) plus tägliche Abgabe; braucht eine Kabinen- oder Pendelbahn, deren Bergstation
// höchstens edge m vom Rand des bebaubaren Gebiets und mindestens rise m über dem Tal liegt. Danach bringt das Nachbargebiet Gäste statt sie abzuziehen.
const VERBUND = { cost: 1800000, daily: 2000, minStars: 3.5, edge: 350, rise: 300 };
const edgeDist = (x, z) => Math.min(x - PLAY_MIN, PLAY_MAX - x, z - PLAY_MIN, PLAY_MAX - z);
const verbundLifts = (G) => G.lifts.filter((l) => !l.build && l.g && (LIFTS[l.type].group === 'kabine' || LIFTS[l.type].group === 'pendel') && edgeDist(l.b.x, l.b.z) <= VERBUND.edge && l.g.by - BASE_ALT >= VERBUND.rise);
const verbundOn = (G) => !!(G.rival && G.rival.link) && verbundLifts(G).length > 0;
const verbundBonus = (R) => clamp(R.km / 180, 0.08, 0.35);
// Saisonaufträge: jede Saison drei aus diesem Vorrat (ab Jahr TASK_YEAR, im ersten Auftragsjahr mit TASK_EARLY der Geldprämie).
// init legt Zielwerte fest, prog liefert [Stand, Ziel]; max = „höchstens“; end = zählt erst der Stand am Saisonende (keine Meldung vorher)
const TASK_YEAR = 2, TASK_EARLY = 0.5;
const taskReward = (G, D) => Math.round(D.reward * (G.year < LATE_YEAR ? TASK_EARLY : 1));
const seasonName = (s) => (s === 'summer' ? 'Sommer' : 'Winter');
const lastSeasonLog = (G, season) => { for (let i = G.seasonLog.length - 1; i >= 0; i--) if (G.seasonLog[i].season === season) return G.seasonLog[i]; return null; };
const taskKm = (G, types) => G.paths.reduce((s, p) => s + (types.includes(p.type) ? p.len : 0), 0) / 1000;
const taskCmp = (id, n, what) => ({ icon: COMPLAINTS[id].icon, reward: 40000, prestige: 8, max: true,
  can: (G) => G.season === 'winter' || id !== 'snow',
  init: () => ({ n }), text: (t) => 'An höchstens ' + t.n + ' Tagen Beschwerden über ' + what,
  prog: (G, h, t) => [h.filter((e) => (e.cmp || []).includes(id)).length, t.n] });
const TASKS = {
  sat: { icon: '😊', reward: 50000, prestige: 10,
    init: (G) => ({ th: clamp(Math.round(G.reputation * 100) + 2, 70, 90), n: G.season === 'winter' ? 12 : 8 }),
    text: (t) => 'Zufriedenheit von mindestens ' + t.th + ' % an ' + t.n + ' Tagen',
    prog: (G, h, t) => [h.filter((e) => e.sat !== null && e.sat >= t.th).length, t.n] },
  guests: { icon: '👥', reward: 60000, prestige: 10,
    can: (G) => !!lastSeasonLog(G, G.season),
    init: (G) => ({ n: Math.ceil(lastSeasonLog(G, G.season).guests * 1.08 / 100) * 100 }),
    text: (t, G) => 'Mindestens ' + fmtNum(t.n) + ' Gäste in diesem ' + seasonName(G.season) + ' (8 % mehr als zuletzt)',
    prog: (G, h, t) => [h.reduce((s, e) => s + e.guests, 0), t.n] },
  record: { icon: '📈', reward: 50000, prestige: 8,
    can: (G) => G.season === 'winter' && G.record > 0,
    init: (G) => ({ n: Math.ceil(G.record * 1.05 / 10) * 10 }),
    text: (t) => 'Neuer Tagesrekord: mindestens ' + fmtNum(t.n) + ' Gäste an einem Tag',
    prog: (G, h, t) => [h.reduce((m, e) => Math.max(m, e.guests), 0), t.n] },
  events: { icon: '🎪', reward: 30000, prestige: 6,
    init: (G) => ({ base: G.eventsHeld, n: 2 }), text: (t) => 'Veranstalte ' + t.n + ' Events',
    prog: (G, h, t) => [G.eventsHeld - t.base, t.n] },
  build: { icon: '🏗️', reward: 40000, prestige: 8, dec: 1,
    init: (G) => ({ types: G.season === 'winter' ? ['piste'] : ['trail', 'wander'], base: taskKm(G, G.season === 'winter' ? ['piste'] : ['trail', 'wander']), n: 1.5 }),
    text: (t) => 'Baue ' + String(t.n).replace('.', ',') + ' km neue ' + (t.types[0] === 'piste' ? 'Pisten' : 'Bike-Trails oder Wanderwege'),
    prog: (G, h, t) => [Math.round((taskKm(G, t.types) - t.base) * 10) / 10, t.n] },
  profit: { icon: '💶', reward: 60000, prestige: 10, money: true,
    can: (G) => { const l = lastSeasonLog(G, G.season); return !!l && l.income - l.costs > 50000; },
    init: (G) => { const l = lastSeasonLog(G, G.season); return { n: Math.ceil((l.income - l.costs) * 1.1 / 10000) * 10000 }; },
    text: (t) => 'Betriebsergebnis der Saison von mindestens ' + fmtMoney(t.n),
    prog: (G, h, t) => [h.reduce((s, e) => s + e.income - e.costs, 0), t.n] },
  stars: { icon: '⭐', reward: 50000, prestige: 12, dec: 1, end: true,
    init: (G) => ({ n: Math.min(4.8, Math.round((G.reputation * 5 + 0.2) * 10) / 10) }),
    text: (t) => 'Beende die Saison mit mindestens ' + String(t.n).replace('.', ',') + ' Sternen',
    prog: (G, h, t) => [Math.round(G.reputation * 50) / 10, t.n] },
  wear: { icon: '🔧', reward: 40000, prestige: 8, max: true, end: true,
    can: (G) => [...G.lifts, ...G.buildings].some((o) => (o.age || 0) > WEAR_FREE),
    init: () => ({ n: 0 }), text: () => 'Am Saisonende ist keine Anlage „abgenutzt“ oder „marode“ (Generalrevision)',
    prog: (G) => [[...G.lifts, ...G.buildings].filter((o) => !o.build && (o.age || 0) > WEAR_FREE).length, 0] },
  rival: { icon: '🥊', reward: 60000, prestige: 12, end: true,
    can: (G) => !!G.rival, init: () => ({ n: 100 }),
    text: (t, G) => 'Sei am Saisonende attraktiver als ' + (G.rival ? G.rival.name : 'das Nachbargebiet'),
    prog: (G, h, t) => [Math.round(((G.forecast && G.forecast.rivalS) || 0) * 100), t.n] },
  queue: taskCmp('queue', 3, 'Wartezeiten'),
  snow: taskCmp('snow', 2, 'zu wenig Schnee'),
  hunger: taskCmp('hunger', 2, 'Hunger'),
  crowd: taskCmp('crowd', 2, 'überfüllte Pisten'),
};
function taskState(G, t, h) {
  const D = TASKS[t.id];
  h = h || G.history.filter((e) => e.s === G.season && e.y === G.year);
  const [cur, goal] = D.prog(G, h, t);
  return { D, cur, goal, ok: D.max ? cur <= goal : cur >= goal, text: D.text(t, G) };
}

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
// Kalenderjahr des ersten Winters: heute, oder was die Karte vorgibt (Skiarena Donautal: Winter 2040)
function baseYear() { return (typeof CURMAP !== 'undefined' && CURMAP && CURMAP.climate && CURMAP.climate.year) || 2026; }
function seasonDate(G, day = G.day) {
  if (G.season === 'summer') return new Date(baseYear() + G.year, 5, 1 + day * 6);
  return new Date(baseYear() + G.year - 1, 11, 1 + day * 4);
}
function fmtDate(d, year) { return d.getDate() + '. ' + MONTHS[d.getMonth()] + (year ? ' ' + d.getFullYear() : ''); }
function holidayFactor(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 1.6;
  if (m === 1) return 1.3;
  if (m === 2 && t >= 22) return 1.15;
  if (m === 7) return 1.4;
  if (m === 6 && t >= 20) return 1.25;
  return 1;
}
function holidayName(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 'Weihnachtsferien';
  if (m === 1) return 'Faschingsferien';
  if (m === 2 && t >= 22) return 'Osterferien';
  if (m === 7 || (m === 6 && t >= 20)) return 'Sommerferien';
  return '';
}
// 1. Advent eines Jahres: der vierte Sonntag vor Heiligabend (liegt zwischen 27. November und 3. Dezember)
function firstAdvent(year) {
  const d4 = 24 - new Date(year, 11, 24).getDay(); // 4. Advent: der Sonntag am oder vor dem 24.
  return new Date(year, 11, d4 - 21);
}
// Weihnachtszeit vom 1. Advent bis Dreikönig (6. Januar): 0 = nein, sonst die Zahl der brennenden Adventskerzen (1–4).
// In dieser Zeit sind die Orte geschmückt (xmas.js). Im Spiel springt der Winter in 4-Tages-Schritten ab dem 1. Dezember.
function xmasTime(d) {
  const m = d.getMonth(), t = d.getDate();
  if (m === 0) return t <= 6 ? 4 : 0;
  if (m < 10) return 0;
  const a = firstAdvent(d.getFullYear()), day = new Date(d.getFullYear(), m, t);
  return day < a ? 0 : Math.min(4, 1 + Math.floor(Math.round((day - a) / 864e5) / 7));
}
const seasonDays = (G) => (G.season === 'summer' ? DAYS_SUMMER : DAYS_WINTER);

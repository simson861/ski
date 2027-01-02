'use strict';
// Neuigkeiten (Changelog) und Hall of Fame für den Startbildschirm

// Neueste Version zuerst. Kurze Punkte in Spielersprache – bei jeder Version oben ergänzen.
const CHANGELOG = [
  { v: '3.40.0', items: [
    '🚌 Gegenverkehr: Wenn du fährst oder zu Fuß gehst, sind jetzt Autos und Linienbusse unterwegs. Sie fahren rechts, biegen ab, lassen einander vor, halten an Haltestellen und bremsen für dich. Wer lange im Weg steht, wird angehupt',
    '🚶 In den Orten laufen Leute herum: Männer, Frauen, Ältere und Kinder, allein oder zu zweit, im Sommer im T-Shirt, im Winter mit Mütze und Schal. Sie machen Platz, bleiben zum Reden stehen und schauen dir nach',
    '🚗 Zu Fuß kannst du auch in die Autos auf der Straße einsteigen',
    '🔖 Autos und Busse tragen Kennzeichen mit TUT- und erfundenen Nummern',
    '🌙 Nachts fahren sie mit Licht, und es ist weniger los',
  ] },
  { v: '3.39.1', items: [
    '⛰️ Die Pistenraupe kommt jetzt auch die steilsten Pisten hoch, ohne zu rutschen',
    '❄️ Hinter der Pistenraupe bleiben immer die Rillen vom Glättbrett. Mit F oder dem Knopf senkst du nur noch das Schild',
    '🔊 Neuer Klang: ein großer Dieselmotor, der am Hang hörbar arbeitet, dazu rasselnde Ketten und die Fräse im Schnee',
  ] },
  { v: '3.39.0', items: [
    '🚗 Einsteigen und losfahren: Zu Fuß kannst du in jedes geparkte Auto steigen (E oder „Einsteigen“), auch in die Urlauberautos auf der Straße. Aus der Nähe reicht ein Tipp auf den Wagen',
    '🛞 Kompaktwagen, Kombi, SUV und Van fahren sich verschieden, mit Innenraum, Lenkrad und Licht. Im Schnee wird es rutschig. Aussteigen kannst du überall, der Wagen bleibt dort stehen',
    '🚜 Pistenraupe fahren: Im Winter steht vor jeder Pistenraupen-Garage eine Raupe bereit. Sie dreht auf der Stelle, klettert steile Hänge hinauf und hält dort von selbst',
    '❄️ Mit F oder „Präparieren“ senkst du Schild und Fräse: Vor dem Schild türmt sich der Schnee, dahinter liegt frisch gerillte Piste. Auch die Raupen, die nachts arbeiten, sehen von Nahem viel genauer aus',
    '🛣️ Gerade Straßenränder in den Orten: An geraden Strecken zacken die Bordsteine nicht mehr hin und her',
  ] },
  { v: '3.38.0', items: [
    '🚶 Absteigen und loslaufen: Mit E oder dem Knopf „Absteigen“ steigst du vom Skidoo oder Quad und gehst zu Fuß weiter, mit Umschalt rennst du, mit der Leertaste springst du. Am Fahrzeug steigst du wieder auf',
    '🪑 An der Ruine Maria Hilf stehen jetzt normale Bänke statt der seltsamen Balken',
    '🪞 Die Rückspiegel des Quads sind wieder schlichtes Spiegelglas, ohne das aufgemalte Straßenbild',
  ] },
  { v: '3.37.0', items: [
    '🛞 Fahren mit Skidoo und Quad läuft am PC im Ort flüssiger: Was hinter Häusern und Hecken ohnehin nicht zu sehen ist, wird nicht mehr gezeichnet. Am Bild ändert sich nichts',
  ] },
  { v: '3.36.1', items: [
    '🏔️ Neue Spiele starten jetzt immer in einem echten Skigebiet: Der erfundene Fantasieberg steht nicht mehr zur Auswahl. Deine Spielstände darauf kannst du weiterspielen',
    '🛣️ Straßen und Wege am Hang sind im Donautal jetzt ins Gelände eingelassen, statt auf einem Damm zu liegen',
    '🏡 Hofflächen und Beete der Häuser in Fridingen ragen nicht mehr in die Fahrbahn',
  ] },
  { v: '3.36.0', items: [
    '🛣️ Gerade Straßen verlaufen jetzt wirklich gerade: Knicke und Zickzack sind auf allen echten Karten geglättet, Kurven laufen in sauberen Bögen',
    '〰️ Im Donautal und in Fridingen sind die Buckel und Wellen auf Straßen und Feldwegen fast überall verschwunden. Das merkst du vor allem beim Fahren mit Skidoo und Quad',
    '➖ Die Mittellinie springt in den Orten nicht mehr zur Seite',
  ] },
  { v: '3.35.0', items: [
    '🛷 Das Skidoo klettert jetzt auch steile Hänge hinauf. Bisher blieb es auf steilen Straßen und im Tiefschnee einfach stehen',
    '🏍️ Auch das Quad kommt auf Wiesen und im Wald besser den Berg hinauf',
    '🌲 Auf Waldwegen ist Platz: Keine Äste von Fichten und Lärchen hängen mehr in den Weg',
    '🛣️ Landstraßen am Hang kippen nicht mehr zur Seite: Sie liegen eben auf einer Böschung, und die Randlinien laufen in sauberen Bögen',
    '🔦 Die Scheinwerfer von Skidoo und Quad leuchten nachts weiter und treffen jetzt auch Häuser, Hecken, Bäume und Autos',
    '🪞 In den Rückspiegeln des Quads sieht man Himmel, Wald und Straße statt einer grauen Fläche',
    '🕳️ Schachtdeckel sind kleiner und seltener',
    '🚪 Haustüren, Garagen- und Scheunentore haben jetzt Rahmen mit Tiefe wie die Fenster. An Scheunentoren sieht man Flügel, Bänder, Streben und Riegel',
    '🏠 Beim Fahren bekommen zuerst die Häuser vor einem ihre Details',
  ] },
  { v: '3.34.0', items: [
    '🌳 Auf Straßen und Feldwegen stehen keine Bäume mehr, auch keine Hecken, Büsche und Vorgartenmauern',
    '🏍️ Das Quad fährt rund ein Viertel langsamer und zieht ruhiger an',
    '🏘️ In Mühlheim und den anderen Orten bleibt man nicht mehr an unsichtbaren Ecken hängen: Häuser stoßen nur noch dort an, wo ihre Wände stehen, und durch das Stadttor kann man hindurchfahren',
    '🚗 Geparkte Autos stehen am Rand und lassen die Fahrbahn frei',
    '🛡️ Wer mit Skidoo oder Quad irgendwo dagegen fährt, bleibt stehen oder gleitet ab, statt gleich umzukippen. Stoßstangen, Autos, Bänke und Haltestellen sind nur noch so groß, wie man sie sieht',
    '🌉 Alle Brücken liegen jetzt auf Höhe der Straße, zum Beispiel die Donaubrücke in Fridingen. Die Holzstege haben Rampen, und in Beuron führt eine Brücke über den Bahneinschnitt',
    '🪖 Die Person auf Skidoo und Quad ist neu: Helm mit Brille und Schirm, Jacke, Handschuhe und Stiefel. Sie lehnt sich in die Kurve und lenkt mit beiden Armen',
  ] },
  { v: '3.33.0', items: [
    '🚀 Das Spiel startet schneller, vor allem beim allerersten Mal. Auch Karten echter Gebiete laden schneller',
    '🏘️ Rund um die Kamera stehen Häuser, Gärten, Bäume und Straßen etwa doppelt so schnell da, auch in der Pause – und das Bild ruckelt dabei weniger',
    '🔨 Die Bauleiste öffnet sich sofort. Bisher stand das Spiel still, wenn man die Lifte zum ersten Mal aufgeklappt hat',
    '🛷 Auch der erste Wechsel in die Fahrersicht von Skidoo und Quad hält das Spiel nicht mehr an',
    '🗺️ Die Karte von Fridingen lädt wieder. Seit 3.25.0 blieb sie beim Laden hängen',
    '🪨 Die Schatten von Felsblöcken flackern nicht mehr',
  ] },
  { v: '3.32.1', items: [
    '📝 Neuigkeiten zu 3.32.0 berichtigt: Ein Hinweis auf schnelleres Laden im Winter stimmte so nicht',
  ] },
  { v: '3.32.0', items: [
    '🛷 Neben jeder Pistenraupen-Garage steht jetzt ein Skidoo (im Winter) oder ein Quad (im Sommer): anklicken, aufsteigen und durch Ort, Wald und Berge fahren',
    '🎥 Zwei Ansichten beim Fahren: aus der Sicht des Fahrers oder schräg von hinten – umschalten mit dem Knopf oben oder der Taste V, umsehen durch Ziehen mit Maus oder Finger',
    '🏍️ Jeder Untergrund fährt sich anders: Asphalt greift, Wiese rutscht, Tiefschnee bremst, auf Eis wird der Bremsweg lang. Wer zu schnell in die Kurve geht, kippt um; im tiefen Fluss säuft der Motor ab',
    '🔦 Mit Licht in der Nacht, Spuren im Schnee, Staubfahne, Motorklang und einer Anzeige, die Tempo, Drehzahl und Strecke zeigt',
  ] },
  { v: '3.31.0', items: [
    '🏞️ Für Admins: „Landschaft prüfen“ auf der Startseite zeigt jede Karte ohne Skigebiet, im Sommer und im Winter, zu jeder Uhrzeit',
    '🌲 Ferne Bäume werden nicht mehr schwarz, wenn man sie von hinten sieht – Wälder wirken dadurch gleichmäßiger',
    '🏠 Balkone haben auch aus der Ferne und auf „Niedrig“ geschlossene Seiten statt schwarzer Dreiecke',
  ] },
  { v: '3.30.0', items: [
    '🚪 Haustüren in Fridingen sitzen auf der richtigen Höhe: Wo auf dem Foto nur ein paar Stufen sind, steht keine hohe Treppe mehr',
    '🏠 Mehrere Häuser haben jetzt den Giebel zur Straße, den sie auch in echt haben',
    '🪟 Viele Giebelfenster, Türen und Garagentore, die bisher fehlten, sind jetzt da',
    '🧱 Hauswände haben Struktur: körniger Putz mit Wetterflecken und Regenspuren, abgesetzte Sockel, dazu Lüftungsgitter, Wandleuchten und Blitzableiter',
    '🪟 Rollläden in Fridingen haben Lamellen und Führungsschienen statt einer glatten Platte',
    '🌳 Auf „Niedrig“ werden Baumkronen im Gegenlicht nicht mehr schwarz',
  ] },
  { v: '3.29.0', items: [
    '🪟 Fenster eines Stockwerks sitzen in Fridingen jetzt auf einer Höhe und stehen übereinander',
    '🏠 Fast 200 Häuser sind noch einmal mit Straßenbildern verglichen und berichtigt: Fenster, Rollläden, Türen, Garagentore, Balkone und Gauben',
    '🌿 Hecken stehen nicht mehr kreuz und quer im Garten, sondern an der Grundstücksgrenze',
    '🌳 Bäume in den Orten und Gärten haben eine dichte, runde Krone und sind im Winter kahl, mit Ästen und Zweigen',
    '🌸 Neue Büsche in den Gärten: überhängende, flache und schlanke, manche blühen; Laubsträucher verlieren im Winter ihr Laub',
  ] },
  { v: '3.28.0', items: [
    '🛣️ Die Straßen in Fridingen, Mühlheim und Beuron sehen aus der Nähe echt aus: Risse, geflickte Gräben, vergossene Nähte, Ölflecken, Staub und Laub am Rand',
    '🧱 Außerhalb der Ortskerne haben die Straßen richtige Bordsteine, vor Einfahrten abgesenkt',
    '⚙️ Neu auf der Fahrbahn: Schachtdeckel, Wasserkappen und Straßenabläufe, dazu Mittellinien auf den Hauptstraßen und Wartelinien an den Einmündungen',
    '🚗 Auch die Landstraßen aller echten Karten zeigen jetzt Risse, Flicken und abgefahrene Spuren',
  ] },
  { v: '3.27.0', items: [
    '🏡 Das Wohngebiet Dickenloch in Fridingen ist nachgebaut: Rund 200 Häuser am Hang haben nach Straßenbildern ihre echten Farben, Fenster, Balkone, Türen und Garagen',
    '🪴 Davor liegen echte Vorgärten: Pflaster, Mauern, Böschungen, Hecken, Blumenbeete, Obstbäume, Thujen und Blaufichten, dazu Treppen, Zäune, Brennholz, Mülltonnen, Autos und ein Wohnmobil',
    '🏢 Neu: das große weiße Terrassenhaus am Hang mit fünf Stufen, grauen Brüstungen, bepflanzten Terrassen und der Treppe unter Glas',
    '🏘️ Auch der Rest von Fridingen ist Haus für Haus durchgesehen: Über 900 weitere Häuser haben nach Straßenbildern berichtigte Fassaden und eigene Vorgärten mit Pflaster, Mauern, Zäunen, Sträuchern und Bäumen',
    '🔍 Rund 750 Häuser sind danach noch einmal neben dem Foto geprüft und nachgebessert: Fenster, Gauben, Türen, Balkone, Dachfarben und Läden sitzen jetzt genauer',
    '🌿 Büsche und kleine Bäume in den Vorgärten haben richtiges Laub mit Blattbüscheln statt glatter Kugeln',
    '🌳 Hecken sehen endlich wie Hecken aus: dicht, rund und buschig mit kleinen Blättern statt wie Aufsteller aus Pappe. Im Winter liegt oben eine Schneehaube',
  ] },
  { v: '3.26.0', items: [
    '🏘️ Jetzt ist fast ganz Fridingen dran: Über 1.100 Häuser zeigen nach Straßenbildern ihre echten Farben, Fenster, Haustüren samt Treppe, Garagentore, Läden und Balkone, viele davon auf mehreren Seiten',
    '🏡 Zwei ganze Wohnstraßen in Fridingen, Unterm Risifelsen und die Bangeltstraße, sind Haus für Haus nachgebaut: Giebel, Balkone, Vordächer, Garagen und Kamine wie in echt, davor Vorgärten mit Pflaster, Bruchsteinmauern, Treppen und Zäunen, Hecken, Sträucher, Obstbäume und Gräser',
    '🚗 Richtige Autos: Kompaktwagen, Kombis, SUVs und Vans mit gewölbtem Blech, spiegelnden Scheiben, Alufelgen, Scheinwerfern, Türfugen und Außenspiegeln parken vor den Häusern und fahren auf den Straßen',
    '🪴 Leben vor der Haustür: Büsche, Hecken und Pflanzkübel an den Hauswänden, Mülltonnen in Blau, Gelb und Braun, Geländer an Treppen und Balkonen',
    '🪟 Fenster sehen jetzt aus wie Glas: Himmel, Boden und die Häuser gegenüber spiegeln sich darin, schräge Lichtstreifen ziehen beim Vorbeischauen über die Scheiben, und die Zimmer dahinter liegen im Dunkeln',
    '🚪 Fassaden mit mehr Details: Haustüren mit Zarge, Griff, Glas und Briefkasten, Garagentore mit Lamellen, offene Garagen und Carports, Schaufenster und Glasgiebel, durch die man ins Haus sieht, Ziegelvordächer, Dachrinnen und Sparrenköpfe',
    '🎨 Viele Fassaden in Fridingen noch einmal mit den Fotos verglichen und berichtigt: Wandfarben, Tore, Fachwerk, Holzverkleidungen, Giebel und Balkone',
    '🏠 Dächer näher am Original: echte Dachfarben, fehlende Gauben ergänzt, und viele Traufen sitzen jetzt auf der richtigen Höhe',
    '📷 Rund 80 Häuser in Fridingen entlang der Durchgangsstraße, der Donau und am südlichen Ortsrand tragen jetzt ihre echte Fassade: Farben, Fenster, Tore, Läden und Balkone nach 360-Grad-Straßenfotos',
    '🌤️ Hauswände im Schatten sind im Sommer heller und nicht mehr gelblich, weil die besonnte Straße sie mit anleuchtet',
    '🏗️ Neu nach Fotos: das Holzhaus mit Glasgiebel und Balkon, das weiße Gebäude mit der Glasfront am Ortsrand, die Kläranlage mit ihren bewachsenen Türmen, der Steuerstand am Sägewerk, dazu Tankstellendach und der alte Stadel an der Ziegelhütte',
    '🏭 Große Gebäude mit viel mehr Details: Hallen mit Paneelen, Rolltoren, Glaseingang und Fensterbändern, Kiesdächer mit Lichtkuppeln und Lüftern, Regenrinnen und Fallrohre, Wohnblocks mit Balkonen. Auch Schule, Fabrik, Bürohaus und Feuerwehr in Fridingen haben jetzt richtige Fenster, Vordächer und Dachaufbauten',
    '🧱 Behoben: Bei vielen Häusern im Donautal fehlte ein Stück Wand, sodass man hindurchsehen konnte. Auch schiefe Dachspitzen und im Hang versunkene Dächer sind repariert',
    '🏠 Balkone mit Stabgeländer, durch das man hindurchsieht, und Rollläden, die mal ganz, mal halb unten sind',
    '🧹 Aufgeräumt: Einige Häuser im Donautal standen doppelt ineinander, das ist behoben',
  ] },
  { v: '3.25.0', items: [
    '🏘️ Mühlheim nach Straßenbildern: Die Kreuzung unter dem Oberen Tor und die Wohnstraße in der Unterstadt sehen jetzt aus wie beim Durchfahren. Über 50 Häuser haben ihre echten Farben, Dächer, Fenster, Balkone, Rollläden und Garagen',
    '🪨 Vor den Gärten stehen die richtigen Zäune: Steinkörbe, Holzlatten, Granitpalisaden, Findlinge, Sandsteinmauern und geschnittene Hecken, dazu die Tellerlampen auf ihren roten Masten',
    '🛣️ Straßen wie in echt: Die Fahrbahnen in allen Orten im Donautal liegen jetzt genau auf dem echten Straßengrundstück, mit Granitrinnen, Gehwegen auf beiden Seiten, Kanaldeckeln und in der Unterstadt auch hell gepflasterten Einmündungen und weißen Markierungen',
    '🎿 Beim Selbstfahren und im Fotomodus ist der Boden jetzt auch bei flachem Blick scharf. Bisher war er in den Orten verwaschen',
    '🚗 Geparkte Autos haben aus der Nähe runde Formen, Scheiben, Felgen, Spiegel und Kennzeichen',
    '🧱 An der Landesstraße in Mühlheim ragen keine Erdzacken mehr in die Fahrbahn, und die Häuser im Donautal sehen in jedem Spiel gleich aus',
    '🌷 Fridingen: Geländer mit Blumenkästen an der Bahnhofstraße, Straßenbäume, geparkte Autos, der große Wegweiser im roten Rahmen und die Holzlaube am Fachwerkhaus',
  ] },
  { v: '3.24.0', items: [
    '🏘️ Die Bahnhofstraße und die Donaustraße in Fridingen sehen jetzt aus wie beim Durchfahren: über 60 Häuser haben nach Straßenbildern ihre echten Farben, Fenster, Läden, Scheunentore, Garagen und Eingänge bekommen',
    '🏠 Das Eckhaus an der Kreuzung steht in seiner richtigen Form da: zwei Flügel mit Giebeln, lange Dachgauben, Balkone an der Ecke und rote Vordächer',
    '🌊 Auch die Häuserzeile am Oberen Damm entlang der Donau ist nachgebaut',
  ] },
  { v: '3.23.0', items: [
    '🪟 Fenster mit echter Tiefe: Laibung, Rahmen, Flügel und Sprossen, dahinter Vorhänge und Zimmer, im Glas spiegeln sich Himmel und Umgebung. Abends brennt nicht mehr überall Licht, sondern nur dort, wo jemand zu Hause ist',
    '❄️ Schnee liegt jetzt dick auf Dachkanten, Gauben, Vordächern, Kaminen, Fensterbänken und Balkongeländern und wölbt sich über die Traufe',
    '🎨 Kein Haus gleicht dem anderen: viele Putzfarben statt lauter Weiß, dazu Holzgiebel, Schindeln und Sockel',
    '🏡 Mehr Balkone mit Handlauf und Stützen, mehr Fensterläden, auch mit Lamellen. Die Läden sieht man nun schon aus der Ferne',
    '📷 Fridingen, Mühlheim und Beuron mit Fotos verglichen und nachgebessert: das Kraftwerk mit seinen hohen Fenstern und dem Giebel, das Pilgerheim mit den Backsteinbögen, das Fachwerkpaar an der Mühlheimer Hauptstraße, dazu Farben, Tore und Dächer vieler Häuser in der Altstadt',
    '⛪ Neu gebaut: die Kirche in Stetten mit ihrem spitzen Turm, das rosa Hotel am Oberen Tor in Mühlheim und das Bahnwärterhaus im Donautal',
    '🗼 Berichtigt: Auf dem Gansnest steht jetzt der echte Steinturm statt eines Holzturms',
    '🧱 Mauern aus Bruchstein und Tuff sind feiner, alte Ziegeldächer dunkler und verwitterter',
  ] },
  { v: '3.22.0', items: [
    '🏘️ Der Ifflinger Weg in Fridingen ist nach Luftaufnahmen neu gebaut: das Terrassenhaus am Hang mit seinen gestuften Wohnungen und acht weitere Häuser in ihrer echten Form, dazu Fassaden, Balkone und Garagen der ganzen Straße',
    '🏐 Die Sporthalle in Fridingen hat jetzt ihre richtige Form: helles Dach mit Lichtbändern und Solarfeld, dunkle Dachkante, Eingangsvorbau und daneben die vieleckige kleine Halle',
    '🎉 Auch die alte Festhalle stimmt: Giebel mit den hohen Fenstern, Anbauten und der dunkle Turm',
  ] },
  { v: '3.21.0', items: [
    '⚽ Der Sportplatz an der Donau in Fridingen ist da: Hauptplatz und Trainingsplatz mit allen Linien, Tore, Flutlicht, Ballfangnetz, Bande, Sitzblöcke und Unterstände, daneben das Sportheim in seiner echten Form',
    '🏡 Der Barbaraweg in Fridingen ist nach Luftaufnahmen neu gebaut: das Holzhaus mit Glasfront, Naturbecken, Holzdeck und Garage unter Kiesdach, dazu neun Häuser und Garagen ringsum',
    '🌲 Neu nachgebaut: das Haus am Waldrand im Bangelt und die Schreinerei mit den Solarreihen auf dem Dach',
    '🏀 Das rote Spielfeld an der Schule hat jetzt Wurfkreise, Basketballkörbe und seinen Geräteschuppen aus Holz',
  ] },
  { v: '3.20.0', items: [
    '🏔️ Der Berggasthof am Knopfmacherfelsen steht jetzt in seiner echten Form oben an der Kante: mit Terrassen, Glasfronten, gemauertem Kamin, Pergolen und Spielplatz',
    '⛪ Neu gebaut: die Mattheiser Kapelle mit Rautenfachwerk, Sonnenuhr und grünem Türmchen und die offene Ölbergkapelle neben der Kirche in Fridingen',
    '🎭 Die Naturbühne hat ihren richtigen Platz am Hang: gebogene Sitzreihen, Torhaus, Spielfläche auf Bruchsteinmauern und das lange Haus für Licht und Ton',
    '🏰 Auf den Höhen liegen die Reste zweier Burgen: die Mauern des Alten Schlosses und die überwachsenen Wälle von Altfridingen',
    '💧 An der Donauversickerung steht der Pavillon mit Gründach, runder Lattenwand und Schautafeln, am nördlichen Ortseingang die Tankstelle',
    '🏡 Die Wohnhäuser rund um die Altstadt sehen echter aus: Haustüren und Garagen zeigen zur Straße, Terrassen und breite Fenster zum Garten, dazu Rollläden und Markisen',
    '🚲 Asphaltierte Feldwege rund um Fridingen sind jetzt auch im Spiel asphaltiert',
  ] },
  { v: '3.19.0', items: [
    '🏘️ Die Altstadt von Fridingen Haus für Haus: Rund 60 Gebäude haben jetzt ihre echten Fassaden mit Fachwerk, Fensterläden, Toren, Balkonen und den richtigen Farben',
    '📐 Der Boden in Fridingen und Mühlheim stimmt jetzt auf den Meter, nach der amtlichen Laservermessung: Gassen, Hänge und Ufer liegen so hoch wie in Wirklichkeit',
    '🌊 Neu an der Donau: das Wehr mit Steg, Rechenreinigern und Fischtreppe, die Schwelle bei der Ziegelhütte und die eisernen Bahnbrücken',
    '🏊 Im Freibad gibt es jetzt die grüne Wendelrutsche, das Planschbecken mit den gelben Schirmen und den Sandspielplatz',
    '⛪ Dazu die Kreuzkirche, die Häuser auf dem Bergsteig mit ihrer kleinen Kapelle, die Lourdesgrotte und der hölzerne Aussichtsturm auf dem Gansnest',
    '✝️ Wegkreuze, Bildstöcke, Bänke, Wegweiser, Bushaltestellen, Hochsitze, Strommasten und Straßenlaternen stehen dort, wo es sie wirklich gibt. Nachts leuchten die Laternen',
  ] },
  { v: '3.18.0', items: [
    '🌳 Rund um Fridingen, Mühlheim und Beuron stehen zwischen den Häusern jetzt die echten Gärten: Bäume, Hecken, Büsche und Rasen genau dort, wo sie auf dem Luftbild zu sehen sind',
    '🧱 In der Altstadt von Fridingen liegt das rote Kopfsteinpflaster mit den hellen Streifen, den beiden Rosetten und dem Muster auf dem Kirchplatz',
    '🛣️ Straßen, Gehwege, Einfahrten, Höfe und Parkplätze haben ihre wirkliche Form. Dazu kommen Mittellinien, geparkte Autos und echte Brücken über die Donau und die Bära',
    '🏞️ Die Donau hat ihren richtigen Verlauf, bewachsene Ufer und ein natürlicheres Grün. Im Winter sind die Straßen geräumt und die Höfe festgefahren',
    '🌲 Laubbäume haben überall vollere, dichtere Kronen',
  ] },
  { v: '3.17.0', items: [
    '🏘️ Fast alle Häuser rund um Fridingen, Mühlheim und Beuron haben jetzt ihre echte Form: Grundriss, Anbauten und Dächer stammen aus der amtlichen Vermessung und dem Luftbild, mitsamt Gauben, Kaminen und den Solaranlagen, die wirklich dort liegen',
    '🏠 Rund 1000 Garagen, Schuppen und Neubauten sind dazugekommen, die bisher auf der Karte fehlten',
    '🎨 Dächer und viele Hauswände haben die Farben von den Luftaufnahmen. In den Altstädten von Fridingen und Mühlheim liegen jetzt auf den nachgebauten Häusern die richtigen roten und gealterten Ziegel',
    '🧱 Berichtigt: Der Putz mancher Häuser zeigte aus der Nähe waagrechte Streifen',
  ] },
  { v: '3.16.0', items: [
    '⛪ Beuron zum Wiedererkennen: Das ganze Kloster mit Kirche, Gnadenkapelle, Türmen und Innenhöfen und der Ort drumherum sind nach echten Fotos nachgebaut, dazu die alte Holzbrücke, das Jägerhaus und die Ziegelhütte',
    '🏰 Burg Wildenstein thront mit Vorburg, Torbrücke und Hauptburg auf ihrem Felsen, und auch die Burgruine Kallenberg steht jetzt da. Schloss Bronnen hat sein geknicktes Dach und das Fachwerkhaus an der Felskante bekommen',
    '🏘️ Fridingen ist nach Luftaufnahmen weitergebaut: Schulzentrum, Sporthalle, Freibad, Sportplätze, Festhalle, Holzbrücke, Feuerwehr, Sägewerk, Kraftwerk, Hammerwerk und die Ruine Maria Hilf',
    '🎨 In Fridingen, Mühlheim und Beuron haben alle Häuser jetzt ihre echte Dachfarbe aus dem Luftbild, viele flache Dächer sind auch flach',
    '⛷️ Am Antoni-Lift ist die echte Skischneise frei von Wald, und am Stiegelesfels liegen die hellen Schutthalden',
  ] },
  { v: '3.15.0', items: [
    '🪨 Echte Felsen im Donautal: Stiegelesfels, Laibfelsen, Knopfmacherfelsen, Schloss Bronnen und alle anderen Felsen zwischen Mühlheim und Beuron haben jetzt ihre wirkliche Form, nach der amtlichen Laservermessung des Landes. In der Skiarena Donautal und auf der Karte Fridingen',
    '🏰 Mühlheim zum Wiedererkennen: 34 Häuser sind nach echten Fotos nachgebaut, darunter das Rathaus mit seinem Fachwerk, Vorderes und Hinteres Schloss, das Obere Tor, die Stadtkirche und die alte Friedhofskirche St. Gallus. Dazu kommt Schloss Bronnen auf seinem Felsen',
    '📐 Auch die übrigen Häuser in und um Mühlheim haben jetzt ihre echte Höhe und Dachrichtung',
    '🧗 Quer über eine Felswand lässt sich im Donautal keine Piste mehr bauen. Bestehende Pisten bleiben, dort weicht der Fels zurück',
  ] },
  { v: '3.14.0', items: [
    '🏘️ Fridingen zum Wiedererkennen: 21 Häuser in der Skiarena Donautal sind nach echten Fotos nachgebaut, darunter das Ifflinger Schloss mit Treppengiebeln, das Rathaus, die Kirchen St. Martinus und St. Anna, das Scharf Eck, der Löwen, der Bahnhof und die Fachwerkhäuser der Altstadt',
    '📐 Alle anderen Häuser in Fridingen haben jetzt ihre echte Höhe, und ihre Dächer zeigen in die richtige Richtung. Statt Blockhäusern wie in den Alpen stehen im Donautal vor allem verputzte Häuser und Fachwerk',
  ] },
  { v: '3.13.0', items: [
    '🍲 Neue Ansicht „Gastronomie“ (Ansicht → Gastronomie): Alle Pisten und Wege sind danach gefärbt, wie weit es zum nächsten freien Tisch ist. Grün ist nah, gelb ein weiter Weg, bei Violett ist die Hütte in der Nähe mittags voll, bei Rot fehlt eine',
    '🪧 An jeder Hütte steht dort, wie voll sie mittags war und wie viele Gäste sie abweisen musste. 🍽️ zeigt, auf welchen Strecken Gäste Riesenhunger bekamen',
    '🏗️ Beim Platzieren einer Hütte geht die Ansicht von selbst an. Während du die Hütte verschiebst, färben sich die Strecken sofort um, und der Bauhinweis sagt, wie viele Kilometer sie neu versorgt und welche volle Hütte sie entlastet',
    '📋 Die Gastro-Übersicht sagt dir zuerst, was am meisten hilft: welche Hütte du ausbauen solltest und wo eine fehlt, jeweils mit 📍 auf der Karte. Bisher zählte sie nur alle Tische zusammen, auch wenn die am falschen Hang standen',
    '📏 Berichtigt: Gäste kehren ein, wenn ihre Strecke höchstens etwa 150 m an der Hütte vorbeiführt. In den Texten standen 50 m',
  ] },
  { v: '3.12.0', items: [
    '🏔️ Schönere Berge: Fels zeigt Pfeiler, Risse und Bänder, auf denen Schnee liegt, und in die Hänge haben sich Rinnen und Grate gegraben. Ferne Gipfel verblassen im blauen Dunst',
    '☁️ Echte Wolken am Himmel: Sie haben Tiefe, werden von der Sonne beleuchtet und ziehen mit dem Wind. Ab Grafikstufe „Mittel“, auch am Handy',
    '🌲 Aus der Nähe haben Bäume Zweige und Laub, und der Schnee liegt auf den Ästen',
    '🌅 Neues Licht: wärmere Farben, weichere Schatten und klare Mondnächte. Lack, Glas und Blech spiegeln den Himmel, im Wasser spiegeln sich die Berge',
    '🎬 Filmeffekte am Computer: Lichtstrahlen im Morgendunst, Schatten in Ecken und unter Bäumen, leuchtende Fenster und Lampen, Bewegungsunschärfe beim Selbstfahren. Ab Grafikstufe „Hoch“ (Lichtschein schon ab „Mittel“), abschaltbar im Menü unter „Grafikqualität“',
  ] },
  { v: '3.11.0', items: [
    '❄️ Ganze Piste beschneien oder beleuchten: Im Infoblatt einer Piste und im Reiter „Pisten“ stellst du mit einem Knopf alle fehlenden Schneekanonen oder Flutlichter auf. Vorher siehst du, wie viele es werden, was sie kosten und was sie im Betrieb brauchen',
    '🏚️ Häuser weichen auch Pisten: Steht auf einer echten Karte ein Wohnhaus im Weg, kaufst du es mit ab und lässt es abreißen, wie schon bei Liften und Gebäuden. Der Bauhinweis nennt den Preis. Kirchen und besondere Gebäude bleiben stehen',
    '⛰️ Geht eine Piste irgendwo bergauf, sagt dir der Bauhinweis jetzt immer, zwischen welchen Punkten das ist. Ist ein Lift zu lang, zu steil oder zu flach, steht dort, was hilft',
    '💰 Schorsch warnt im Tutorial, wenn nach deinem ersten Lift das Geld für Piste und Hütte nicht mehr reicht',
    '🏦 Kredit in größeren Schritten: 50.000, 100.000, 200.000 oder 400.000 € auf einmal leihen oder tilgen',
    '📉 Neue Grafikstufe „Minimal“ für schwache Handys und riesige Gebiete. Auf „Auto“ wählt das Spiel sie nur, wenn „Niedrig“ dauerhaft ruckelt',
    '🛠️ Verliert ein Handy oder Tablet immer wieder die Grafik, speichert das Spiel, lädt sich einmal neu und läuft danach sparsamer, statt ständig zu flackern',
    '🎄 In der Dämmerung blieb das Bild neben einem beleuchteten Weihnachtsmarkt hängen – behoben',
    '☁️ „Zwei Spielstände“ erscheint nicht mehr, wenn nur die Verbindung beim Speichern abgerissen ist. Hat wirklich ein anderes Gerät gespeichert, fragt das Spiel weiterhin nach',
  ] },
  { v: '3.10.0', items: [
    '📱 Ruhigere Grafik auf „Auto“: Das Spiel schaltet nicht mehr ständig zwischen „Niedrig“ und „Mittel“ hin und her. Einzelne Hänger beim Bauen zählen nicht mehr, und nach dem Herunterschalten wird höchstens einmal je Sitzung wieder die höhere Stufe versucht',
    '🔋 Im Stromsparmodus zeigen iPhones nur 30 Bilder pro Sekunde. Das hält das Spiel nicht mehr für Ruckeln, die Grafik bleibt so schön wie sonst',
    '💾 Dein Gerät merkt sich, welche Stufe flüssig läuft, und startet beim nächsten Mal gleich damit. Neu versuchen: im Menü unter „Grafikqualität“ auf „Auto“ tippen',
  ] },
  { v: '3.9.0', items: [
    '🎟️ Faire Ticketpreise: In großen Gebieten wächst der faire Preis nicht mehr endlos mit jedem Pistenkilometer. Die ersten 15 km zählen voll, danach immer weniger; statt 250 € und mehr sind im Winter je nach Ausstattung gut 100 bis 140 € fair. In kleinen Gebieten ändert sich fast nichts. So bleibt Geld auch in späteren Jahren etwas wert',
    '💾 Laufende Spiele: Ist deine Karte jetzt zu teuer, senkt das Spiel sie einmal je Jahreszeit auf einen passenden Preis und sagt dir Bescheid. Dein Kontostand bleibt, wie er ist',
    '🥊 Auch das Nachbargebiet verlangt keine Fantasiepreise mehr',
  ] },
  { v: '3.8.0', items: [
    '👋 Starthilfe im freien Bauen: Schorsch zeigt dir in drei kurzen Schritten, wie du den ersten Lift und die erste Piste baust. Wer das schon kann, tippt auf „Überspringen“',
    '⛷️ Klappt die erste Piste im freien Bauen nicht, weil sie bergauf geht oder zu flach ist, sagt dir der Bauhinweis, wo du am besten anfängst',
    '💬 Meldungen verdecken das Tutorial nicht mehr, sie erscheinen jetzt darunter',
  ] },
  { v: '3.7.0', items: [
    '🎄 Weihnachtszeit: Vom 1. Advent bis Dreikönig (6. Januar) steht in jedem Ort der Karte – Stadt, Dorf und Weiler – ein großer Weihnachtsbaum mit Lichterkette, Kugeln, Stern und Geschenken, in den Dörfern und Städten hinter einem geschmückten Zaun. Drumherum je nach Ortsgröße: Krippe mit Stern von Bethlehem, Glühweinstand, Feuerkorb, Schneemann, Leuchtrentier mit Schlitten, Nussknacker, Tännchen im Kübel sowie Masten mit Herrnhuter Sternen und Lichterketten bis hinauf in den Baum. Am Adventskranz brennt jede Woche eine Kerze mehr. Die Lichter leuchten und funkeln am Tag wie in der Nacht; nachts liegt ihr warmer Schein auf dem Schnee. Auf dem Startbildschirm gilt das echte Datum',
    '🏚️ Bauen, wo schon ein Haus steht: Steht auf einer echten Karte ein Wohnhaus genau dort, wo deine Liftstation, Hütte oder Alm hin soll, kaufst du es beim Bau mit ab und lässt es abreißen. Der Bauhinweis sagt, wie viele Häuser weichen und was das kostet (ein normales Haus rund 17.000 €). Kirchen und besondere Gebäude bleiben stehen',
    '⛷️ Selbst fahren: Unter den Ski staubt der Schnee – in Kurven an der Außenkante, beim Pflug nach vorn, im Tiefschnee neben der Piste kräftig. Dazu hörst du die Ski: leises Gleiten, das mit dem Tempo heller wird, Zischen beim Kanten und Kratzen beim Bremsen',
    '🚡 Selbst fahren: Wer direkt an einer Talstation hängen bleibt (Nachbarstation, Haus, Schneekanone im Weg), steigt trotzdem in den Lift ein. Ist der Lift zu, sagt dir das eine Meldung',
    '⏳ Beim Öffnen des Spiels steht sofort die Ladeanzeige mit Schorsch und wechselnden Sprüchen statt einer leeren Seite',
  ] },
  { v: '3.6.0', items: [
    '🐄 Neu: die Alm (Gebäude → Gastro). Im Sommer grasen Kühe rund um die Hütte, Wanderer und Biker kehren auf eine Brotzeit ein und nehmen Bergkäse mit. Eine Alm lockt im Sommer zusätzliche Gäste an, im Winter ist sie geschlossen. Ausbau: Sennalm mit Schaukäserei und mehr Kühen',
    '📱 Mehr Karte beim Bauen auf dem Handy: Solange du einen Lift, eine Piste oder ein Gebäude setzt, macht die Bauleiste unten dem Bauhinweis Platz (✕ holt sie zurück), und oben steht nur noch das Geld. Der Hinweis zeigt eingeklappt nur das Wichtigste; Höhenprofil, Kennzahlen, Optionen und Tipps klappst du mit ▴ auf. Die Auswahl der Lifte und Gebäude ist etwas kompakter',
    '🥾 Wanderwege dürfen zwischendurch bergauf gehen: Gegenanstiege sind erlaubt, solange sie nicht zu steil sind. Der Bauhinweis zeigt die Höhenmeter bergauf',
    '📍 Weiterspielen beginnt dort, wo du zuletzt gebaut hast, mit derselben Blickrichtung',
    '⛷️ Selbst fahren: In der Ich-Sicht siehst du zwischen den Händen die Spitzen deiner Ski, in Pistengaudi-Blau mit Berglogo. Sie drehen mit in die Kurve, beim Bremsen gehen sie in den Pflug',
  ] },
  { v: '3.5.0', items: [
    '🪨 Kalkfelsen: Die Felsen im Donautal ragen jetzt hell aus dem Wald – warmes Hellgrau mit dunklen Regenstreifen, hellen Abbruchstellen und Moos auf den Absätzen. Die Wände stehen in Pfeilern mit schmalen Rinnen dazwischen; in den Rinnen, auf den Absätzen und an der Oberkante wachsen kleine Fichten, Laubbäume und Gebüsch. Auch in den Dolomiten sind die Felsen heller und streifiger',
    '🌗 Felswände im Schatten sind nicht mehr fast schwarzblau: Sie bekommen Licht vom besonnten Gelände ringsum, im Winter vom Schnee',
  ] },
  { v: '3.4.0', items: [
    '🌲 Dichter Wald: Wo Wald ist, steht er jetzt geschlossen – Krone an Krone, mit dunklem Waldboden darunter. Die Waldränder sind ausgefranst, an Bächen und Flüssen wachsen Ufergehölze, am Waldsaum Büsche. Das Kronendach zeigt Gruppen in helleren und dunkleren Grüntönen',
    '❄️ Schnee nach Gelände: Mulden, Rinnen und die windabgewandte Seite hinter Graten halten mehr Schnee, Kuppen, Grate und steile Flanken apern zuerst aus. Wo die Schneedecke dünn wird, reißt sie fleckig auf; unter Fichten liegt weniger Schnee. Aus der Ferne zeichnet der Wind feine Streifen in den Schnee',
    '🌾 Wiesen und Felder: Die Wiesen im Tal sind in Schläge geteilt – frisch gemäht mit Mähstreifen, nachgewachsen, hohes Gras, Weide – mit Rainen dazwischen. In den echten Gebieten liegen Äcker und Streuobstwiesen dort, wo sie wirklich sind, die Ufer sind satter grün',
    '🛣️ Wege und Straßen: Feldwege aus der echten Karte durchziehen die Flur. Aus der Nähe haben Straßen Asphalt mit Flicken, Rand- und Mittellinien, Feldwege zwei Fahrspuren mit Grasnarbe. Im Winter sind die Hauptstraßen geräumt und nass, auf „Hoch“ und „Ultra“ mit Schneewällen am Rand; Nebenstraßen und Feldwege tragen festgefahrenen Schnee',
  ] },
  { v: '3.3.0', items: [
    '⏱️ Weniger Ruckler beim Bauen: Gebäude, Liftstationen und Fahrzeuge werden jetzt schon auf dem Startbildschirm und beim Laden vorbereitet. Bisher entstand jedes Modell erst in dem Moment, in dem du es zum ersten Mal ausgewählt oder gebaut hast – das Bild blieb dann kurz stehen',
    '📊 Beim Laden zeigt ein Balken, wie weit die Vorbereitung ist. Er steht höchstens ein paar Sekunden; was dann noch fehlt, entsteht in Spielpausen',
  ] },
  { v: '3.2.1', items: [
    '⛷️ Wer mit Ski am Hang steht, steht jetzt auch mit den Ski auf dem Schnee: Am Steilhang steckten sie bisher im Boden und waren nicht zu sehen',
    '🏔️ Die Schneebank an steilen Querhängen darf doppelt so hoch werden: Pisten quer zum Hang liegen damit flacher',
    '🛷 Wer an der Sommerrodelbahn ansteht, trägt keine Ski mehr',
    '🏔️ Gelände an Hütten und Restaurants auf großen Karten (z. B. Arlberg): Keine hellen Platten mehr über Pisten und Häusern, keine gezackten Kanten und keine hohen Wände hinter den Gebäuden. Die Böschung ums Haus baut nur noch das Gelände nach, das das Gebäude selbst abgetragen hat',
  ] },
  { v: '3.2.0', items: [
    '🏘️ Abwechslung im Tal: Die Häuser der Orte tragen rote Ziegel, ockerbraune Schindeln oder grauen Schiefer, haben Fachwerk, Schindelfassaden oder Holz-Obergeschosse – im Donautal viel Fachwerk und rote Dächer, im Montafon und am Feldberg Schindeln',
    '🌺 Aus der Nähe: gesägte Balkonbretter in vier Arten, Geranien an Balkonen und Fenstern, bunte Haustüren, Hausbänke, Lebensbäume am Eck, Erker, gemalte Fensterumrahmungen und gestreifte Markisen an den großen Häusern, Solarfelder auf manchen Dächern',
    '🛷 Sommerrodelbahn zum Zuschauen: Die Gäste stehen an der Talstation an, lassen sich im Schlitten hinaufziehen und sausen die Bahn hinunter. Dazu neue Schienen auf Stützen, eine Talstation mit Halle, Kasse und Wartegang und eine Bergstation mit Antrieb',
    '🍻 Leben an den Hütten: Je voller Hütte, Restaurant, Kiosk, Schirmbar und Gaudi-Alm sind, desto mehr Gäste sitzen auf der Terrasse und stehen an Theke und Stehtischen. Bei Schnee und Regen bleiben die meisten drin',
    '✝️ Gipfelkreuze: Auf den Gipfeln, die in echt ein Kreuz tragen, steht jetzt eins – mit Namen und Höhe, wenn du nah dran bist. Wo nichts bekannt ist, bekommen die vier höchsten Gipfel ein Kreuz',
    '🚡 Niedrigere Stützen vor den Stationen: Bahnen mit hohen Masten (3S, Pendelbahn, Kabinenbahn) steigen flacher aus der Station, der erste Mast ist nicht mehr unnötig hoch',
    '📋 Lifte und Pisten sind im Menü nach Namen sortiert. Hat ein Lift oder eine Piste ein Problem, steht das Symbol gleich rechts neben dem Namen: 🔧 Störung, ⏳ lange Wartezeit, 🔥 voll ausgelastet, 🛠️ abgenutzt, 💨 Sturm, 🚨 Lawine, 🪨 zu wenig Schnee, 🚜 kaum präpariert',
    '🏠 Der Knopf „Hauptmenü“ sitzt jetzt oben im Menü und ist in jedem Reiter erreichbar',
    '🛖 Fridingen: Die Skihütte am Antoni-Lift versinkt nicht mehr im Boden, wenn daneben eine Station oder ein Gebäude gebaut wird',
    '🪵 Ruhigere Oberflächen: Holzböden, Blockwände, Bretter, Schindeldächer, Balkone und Beton flimmern beim Bewegen nicht mehr und zeigen keine Ringe oder Punktmuster. Feine Fugen werden aus der Entfernung weich, wie bei einem echten Foto',
    '❄️ Der Schnee wirkt aus mittlerer Entfernung nicht mehr wie ein Raster, besonders bei tiefer Sonne. Aus der Nähe sieht man dafür feine Windrippel',
  ] },
  { v: '3.1.0', items: [
    '⚡ Flüssiger beim Blick übers Gebiet: In flachen Ansichten und in der Übersicht zeichnet das Spiel auf „Hoch“ ein Fünftel bis über die Hälfte schneller, im Sommer am meisten. Weit entfernte Hänge werden gröber gezeichnet, wo man den Unterschied nicht sieht',
    '🌳 Mischwald: In tieferen Lagen wachsen jetzt Laubbäume – im Donautal Buchenwald, in den Alpentälern Mischwald. Im Winter stehen sie kahl',
    '🌲 Wald aus der Ferne: scharfe Waldränder, und der Wald hat die Farbe seiner Bäume',
    '⛰️ Fels zeigt auch aus der Ferne Bänke und Struktur, unter den Wänden liegt Geröll, Südhänge sind im Sommer trockener, Mulden saftiger',
    '🌼 Aus der Nähe mehr Natur: Grasbüschel und Blumenwiesen im Sommer, Schneekorn im Winter, Latschen an der Baumgrenze und Felsblöcke auf dem Schutt',
    '🏔️ Die Berge am Horizont tragen die Farben des Geländes, ihr Schnee taut im Sommer mit der Schneegrenze',
    '🌫️ Dunst im Tal und gegen die Sonne: Die Ferne wirkt tiefer',
    '💧 Kiesbänke an den Flüssen, helles Flachwasser am Ufer, der Bergsee hat ein natürliches Ufer, und die Wellen zeigen kein Gittermuster mehr',
    '☁️ Abwechslungsreichere Wolken',
  ] },
  { v: '3.0.2', items: [
    '🏔️ Felswände jetzt in allen echten Gebieten: In den Dolomiten ragen Sella, Langkofel und die anderen Felstürme mit hellen, senkrechten Wänden auf, auch am Arlberg, in Ischgl, Sölden, am Sonnenkopf und an der Feldsee-Wand am Feldberg stehen die Felsen als echte Wände da',
    '⚡ Die Felswände sind sparsamer gebaut: Aus der Ferne zeichnet das Spiel sie gröber, aus der Nähe mit allen Felsbänken',
  ] },
  { v: '3.0.1', items: [
    '🪨 Skiarena Donautal: Die Kalkfelsen über der Donau ragen jetzt als echte, fast senkrechte Felswände auf – allen voran der Stiegelesfels bei Fridingen. Oben bleibt der Wald bis an die Kante, unten liegt eine steile Schutthalde. Pisten und Wege kommen nicht über die Wand',
    '🚠 Die 3S-Bahn hat neue Stationen: ein Baukörper mit Lärchenholz auf Betonsockel, darüber eine getönte Glastonne. Am Berg trägt eine Stahlstütze das Vordach, der Ausgang nach hinten ist offen; im Tal stehen Kassa und Kabinenbahnhof daneben',
    '🏠 Skiarena Donautal: Am Antoni-Lift in Fridingen steht jetzt die echte Skihütte – Fachwerk mit grünen Läden, Solardach, Anbau und Terrasse, dahinter die Garage',
    '🔋 Das Spiel rechnet deutlich weniger: Handy und Tablet bleiben kühler, der Akku hält länger. Am Bild ändert sich nichts',
    '🏘️ Größere Skigebiete laufen spürbar ruhiger. Ab vielen Gebäuden lief bisher eine Berechnung für die Böschungen ständig im Hintergrund mit und wurde nie fertig – manchen Gebäuden am Hang fehlte deshalb auch die Böschung',
    '📱 Handys und Tablets zeichnen höchstens 60 Bilder pro Sekunde (manche Bildschirme liefen mit 120, ohne dass man es dem Spiel ansah)',
    '🔋 Neu im Menü unter „Grafikqualität“: Akku sparen. Solange du die Ansicht nicht bewegst, wird nur halb so oft gezeichnet – die Grafik bleibt gleich, Gäste und Lifte bewegen sich etwas weniger flüssig',
    '🔇 Bei ausgeschaltetem Ton und im Hintergrund ruht jetzt auch die Klangerzeugung',
    '❄️ Schneekanonen und Flutlicht in Serie: Nach dem Aufstellen steht die nächste schon als Vorschlag weiter unten an derselben Piste – einfach ✓ Bauen tippen, oder woanders hintippen',
    '🏠 Zum Hauptmenü geht es jetzt direkt aus dem Menü – ganz unten in der Reiterleiste',
    '⛷️ Schorsch zeigt sich: Im Einstieg, im Aufgabenbrett und beim Kapitelabschluss steht dein Betriebsleiter jetzt neben seinen Sprechblasen',
  ] },
  { v: '3.0.0', items: [
    '🎯 Dein Weg zur Legende: Schorsch führt dich in 7 Kapiteln vom Übungshang zum Alpen-Star. Oben in der Leiste siehst du, was als Nächstes dran ist',
    '🎁 Prämien holst du jetzt selbst im Aufgabenbrett ab – einzeln oder alle auf einmal',
    '🏅 Jedes geschaffte Kapitel bringt eine Medaille, Geld und Prestige und schaltet Bauten früher frei: Zeitmessanlage, Rodelbahn, Bike-Trail, Zip-Line, Gaudi-Alm, Therme, Gleitschirm-Startplatz und Resorthotel',
    '🥉🥈🥇 13 Medaillen in Bronze, Silber und Gold: für Gäste, Pistenkilometer, Höhe, Sterne, Rettungen, eigene Abfahrten und mehr',
    '📋 Saisonaufträge gibt es schon ab dem zweiten Winter, mit Zwischenstand zur Halbzeit',
    '💬 Gästewunsch: Beschweren sich deine Gäste immer wieder über dasselbe, bitten sie dich um Abhilfe – und belohnen dich dafür',
    '✅ Gütesiegel zeigen jetzt als Checkliste, was noch fehlt',
    '♨️ Neu: Therme (ab Winter 3, nur im Tal). Bei Regen, Sturm und Nebel bleiben weniger Gäste weg, Badegäste zahlen Eintritt, und wer nach dem Skitag friert, wärmt sich auf. Ausbaubar zur Saunawelt und zum Alpen-Spa mit Außenbecken',
    '🤸 Neu: Zip-Line (ab Sommer 2). Erst die Startplattform oben antippen, dann die Landung unten. Wanderer sausen am Stahlseil ins Tal und zahlen pro Fahrt; mit dem Ausbau gibt es zwei Seile',
    '🪂 Neu: Gleitschirm-Startplatz (ab Winter 4). Bei Flugwetter kreisen bunte Schirme über deinem Gebiet und locken im Sommer Gäste an; vorbeikommende Wanderer fliegen Tandem bis zur Landewiese an der Talstation',
    '👀 Gäste in der Luft kannst du antippen und mit der Kamera verfolgen',
    '❄️ Pisten quer zum Hang liegen jetzt als flachere Spur im Schnee: Zur Talseite wird die Piste angehoben, darunter fällt eine Schneeböschung ab – so sieht sie aus wie frisch präpariert',
    '🚡 Kuppelbare Bahnen haben moderne Stationen mit Glashaube. Liftfarbe und Stationsstil stellst du jetzt einmal für das ganze Gebiet ein (Menü → Lifte)',
    '🔍 Du kannst jetzt viel näher heranzoomen. Aus der Nähe: Sessel mit Polstern und Hauben mit Rahmen, Kabinen mit echten Fenstern, Gäste mit Skibrille; Liftseile glänzen im Sonnenlicht',
    '🛠️ Schlepp- und Tellerlifte und die Fahrzeuge der Pistenrettung sind neu gebaut',
    '⚡ Rund um die Stationen läuft das Spiel flüssiger: Gäste in der Ferne brauchen weniger Rechenzeit',
    '📊 Auf Wunsch des Betreibers kann das Spiel anonym mitschreiben, wie gespielt wird (was gebaut wird, wo es hakt), damit wir es besser machen können. Keine Namen, keine E-Mail-Adressen; Details in der Datenschutzerklärung',
  ] },
  { v: '2.57.1', items: [
    '🎤 Die Stars singen jetzt selbst: Hansi Hüttenkracher, DJ Lawine und Resi Alpenglühn haben beim Berg-Konzert ihr eigenes Lied, die Après-Ski-Party hat ihre eigene Hymne',
    '🏁 Beim Skirennen läuft am Zielhang jetzt Rennmusik mit Kuhglocken und Stadionsprecher',
    '🎶 Mehr Abwechslung in den Hütten: neue gemütliche Stubenmusik am Vormittag, ein Gaudi-Duett am Nachmittag, und jede Hütte fängt mit einem anderen Lied an',
    '🌄 Neue Hintergrundmusik: ein Sonnenaufgang am Morgen, ein sonniger Skitag, ein Sommertag auf der Alm und eine ruhige Sternennacht am Abend',
  ] },
  { v: '2.57.0', items: [
    '🏔️ Neues Skigebiet: der Feldberg im Schwarzwald – mit 1.493 m der höchste Berg Deutschlands außerhalb der Alpen. Du startest in Feldberg-Ort mit Feldbergbahn und Zeigerbahn; Seebuck, Grafenmatt, Fahl, Herzogenhorn und Todtnauberg warten darauf, dass du sie verbindest',
    '🚑 Die Pistenrettung rückt jetzt wirklich aus: Manche Stürze gehen nicht glimpflich aus, dann liegt der Gast auf der Piste und wartet auf Hilfe. Die nächste Station mit einem freien Team schickt Retter los – du siehst sie unterwegs',
    '🛷 Stufe 1: Das Akja-Team fährt mit dem Lift hinauf und holt Verletzte mit dem Akja von der Piste. 🏍️ Stufe 2: Motorschlitten (im Sommer Geländewagen) fahren direkt hin – schneller und mit drei Teams. 🚁 Heliport: Der Hubschrauber fliegt zu Lawinen, in den Tiefschnee und zu weiten Einsätzen',
    '🏔️ Bei Lawinen graben die Retter Verschüttete aus – mit Hubschrauber am schnellsten. Ohne Pistenrettung oder wenn alle Teams unterwegs sind, kommt nach langer Wartezeit die Talrettung: Das kostet Laune und etwas Ruf',
    '🚵 Auch im Sommer: Mountainbiker stürzen (auf Trails öfter), Wanderer knicken mal um',
    'ℹ️ Im Gebäudeblatt der Pistenrettung siehst du freie Teams, Einsätze heute und in der Saison, die mittlere Wartezeit und was jedes Team gerade tut. Tippe einen Verletzten an, um zu sehen, wann Hilfe kommt',
    '🎤 Neues Event: Berg-Konzert mit einem Star! Neben deinem Bergrestaurant wird eine große Bühne aufgebaut – es kommen Hansi Hüttenkracher, DJ Lawine oder Resi Alpenglühn. Teuer (Gage!), bringt aber so viele Gäste wie kein anderes Event. Geht im Winter und im Sommer',
    '👀 Events kann man jetzt ansehen: Wenn es losgeht, fragt das Spiel, ob du zusehen möchtest – dann fliegt die Kamera in die Vogelperspektive über das Geschehen. Über Menü → Events → „Ansehen“ kommst du jederzeit wieder hin',
    '🏁 Jedes Event ist jetzt wirklich im Gebiet zu sehen: Skirennen mit Slalomtoren, Zielbogen und Läufern, Fackelabfahrt als Lichterkette mit Feuerwerk, Après-Ski-Party mit DJ-Bühne und Konfetti, Bergfest mit Musikpavillon, Maibaum und Tanz, Bike-Rennen mit Fahrern und Fans im Ziel',
    '🎶 Bei Konzert, Party und Bergfest hörst du die Musik, wenn du in der Nähe bist',
    '🐞 Behoben: Ein Event in den letzten Tagen einer Saison konnte dasselbe Event für die ganze nächste Saison sperren',
    '🚡 Liftseile hängen nicht mehr im Berg oder in Häusern: Die Stützen richten sich jetzt nach dem Gelände – auf Kuppen und Graten kommt eine zusätzliche Stütze, über Senken, Hotels und Hütten werden sie höher. Das gilt auch für Pendel- und 3S-Bahnen und für alle schon gebauten Lifte',
    '🏗️ Baust du ein Gebäude unter einen Lift, stellen sich dessen Stützen darauf ein',
    '🎿 Schlepplifte, Tellerlifte und Förderbänder ziehen die Gäste am Boden – sie lassen sich deshalb nicht mehr über Häuser oder übers Wasser bauen',
    '⏱️ Die Zeitmessanlage ist jetzt eine echte 300-m-Rennstrecke: Starthaus oben, Slalomtore und Zielbogen mit Anzeigetafel unten. Sie braucht ein gerades Pistenstück – tippe auf die Piste, die Strecke rastet von selbst passend ein. Schon gebaute Anlagen werden entlang ihrer Piste ausgerichtet',
    '📋 Pisten-, Lift- und Gebäudeliste im Menü sind jetzt kompakt: pro Eintrag nur Name und Status (offen, gesperrt, Sackgasse, fährt, Störung, Zustand …). Ein Tipp auf den Namen klappt alle Details und Knöpfe auf',
    '🏠 In der Gebäudeliste wählst du oben zusätzlich den Gebäudetyp – z. B. nur Skihütten oder nur Hotels, mit Anzahl',
    '🚶 Im ersten Bergsommer gibt es jetzt zuerst Wanderwege – Bike-Trails für Mountainbiker kommen ab Sommer 2 dazu. Schon gebaute Trails bleiben natürlich',
    '🍽️ Hütten, Restaurants, Bars, Spielplätze und Aussichtsplattformen haben jetzt einen dreimal so großen Einzugsbereich: Gäste kehren auch ein, wenn ihre Piste oder ihr Weg bis zu ca. 150 m entfernt vorbeiführt',
    '🎯 Tippst du eine Hütte, ein Restaurant, eine Bar, einen Spielplatz oder eine Aussichtsplattform an, siehst du jetzt ihren Einzugsbereich als orangen Kreis',
    '🅿️ Echte Gebiete: Orte weiter oben am Berg wie Stuben, Alpe Rauz, St. Christoph, Zürs, Hochgurgl oder Kolfuschg haben jetzt eine größere Talfläche – dort ist Platz für Parkplätze, Talstationen und Skischule. Almen ohne Straße bleiben Berg',
  ] },
  { v: '2.55.2', items: [
    '🧱 Gebäude am Hang sehen jetzt aus wie echt gebaut: bergseitig eine Natursteinmauer direkt am Gebäude mit steiler Böschung dahinter, talseitig eine Aufschüttung. Keine frei stehenden Mauern mehr – und nie auf Pisten, Wegen oder an Liftstationen',
    '🌲 Bäume, wo für ein Gebäude Gelände abgetragen wurde, werden mitgefällt',
    'ℹ️ Gilt für neu gebaute Gebäude; bestehende behalten ihre bisherige Terrasse',
  ] },
  { v: '2.55.1', items: [
    '🏠 Neuer Menü-Reiter „Gebäude“: alle deine Gebäude mit Lage („an der Talstation …“, „im Tal“), Stufe, Zustand und Besuchern. „📍 Zeigen“ fliegt hin und öffnet das Gebäude, „⬆“ baut direkt aus der Liste aus. Filter nach Gruppe und „Ausbaubar“',
    '🔎 Ausgebaute Gebäude zeigen jetzt immer auch ihre Art – z. B. „Skischule · Kinderland“ statt nur „Kinderland“',
  ] },
  { v: '2.55.0', items: [
    '🎶 Lust auf Après-Ski: Viele Gäste wollen nach dem Skifahren feiern. Sie hören nachmittags früher auf, fahren zur nächsten Bar und gehen im Tal bis ca. 700 m zu Fuß hinüber. Gibt es keine Bar (oder ist sie voll), fahren sie etwas enttäuscht heim',
    '🏔️ Neu: die Gaudi-Alm – die große Après-Ski-Alm an der Talstation mit Bühne, Außenbar und Terrasse für 80 Gästegruppen, ausbaubar mit Partyzelt. Ab Winter 3, nur im Tal',
    '📊 Die Übersicht zeigt, wie viele Gäste feiern wollten, wie viele Platz fanden und ob die Bars voll waren. Einlass bis 19 Uhr, Sperrstunde 20:30',
    '🅿️ Parkplätze und andere flache Anlagen versinken am Hang nicht mehr im Gelände: Der Boden wird darunter sauber eingeebnet, bergseitig hält eine Stützmauer aus Naturstein den Hang ab – auch bei schon gebauten Anlagen',
  ] },
  { v: '2.54.1', items: [
    '🍽️ Die Gastro-Übersicht zeigt jetzt, wo Gäste Riesenhunger hatten (auf welcher Piste, an welchem Lift) – dort fehlt eine Hütte oder die Hütten sind zu klein',
    '🥨 Mittags werden Gäste etwas langsamer hungrig und machen sich früher auf den Weg zur nächsten Hütte',
    '🏔️ Das Vorführgebiet auf dem Startbildschirm hat Hütten an allen langen Pisten bekommen',
  ] },
  { v: '2.54.0', items: [
    '🍲 Hütten müssen an die Strecke: Gäste kehren nur ein, wenn ihre Piste oder ihr Weg höchstens ca. 50 m vorbeiführt. Beim Platzieren siehst du sofort, ob hier Gäste vorbeikommen, und orange Ringe zeigen die Reichweite der übrigen Betriebe',
    '⚠️ Betriebe abseits aller Strecken werden markiert (an der Hütte und in der Gastro-Übersicht) und zählen nicht mehr als Gastronomie – sie lockten bisher Gäste an, obwohl dort nie jemand essen konnte',
    '🧭 Hungrige Gäste suchen ab Mittag den Weg zur nächsten Hütte, statt einfach weiterzufahren – weniger Abweisungen, zufriedenere Gäste',
    '🪑 Gastronomie zählt jetzt in Tischen (je eine Gästegruppe, mit Angabe der Personen) und der Bedarf mittags ist realistisch: etwa 14 % der Gästegruppen essen gleichzeitig – bisher wurde er zu niedrig geschätzt',
    '🚠 Wer nach Liftschluss für den Heimweg noch einen Lift braucht, wird jetzt bis zu zwei Stunden lang mitgenommen',
  ] },
  { v: '2.53.1', items: [
    '👆 Zoomen, Drehen und Schieben spielen nicht mehr verrückt: Die Karte springt an steilen Hängen und in engen Tälern nicht mehr weg, und ein „vergessener“ Finger (nach einer Mitteilung oder einem App-Wechsel) bringt die Gesten nicht mehr durcheinander',
    '📍 Pisten, Loipen und Wege zeichnen: Die Punkte bleiben in der Reihenfolge, in der du sie tippst, auch bergauf. ↶ nimmt immer den zuletzt gesetzten Punkt zurück. Zoomen mit zwei Fingern neben einem Punkt verschiebt ihn nicht mehr',
    '🚡 Lifte: Tippst du noch einmal auf die Karte, wird die zuletzt gesetzte Station versetzt – die andere bleibt, wo sie ist',
    '📱 iPad: Das Spiel erkennt iPads jetzt richtig und braucht viel weniger Grafikspeicher, vor allem auf großen Karten wie der Sellaronda. Stürzt es trotzdem einmal ab, startet es danach mit sparsamer Grafik (im Menü änderbar)',
  ] },
  { v: '2.53.0', items: [
    '⛰️ Sellaronda wird riesig: Das Gebiet heißt jetzt „Sellaronda & Dolomiten“ und reicht von der Seiser Alm über Gröden mit Seceda und Col Raiser bis ins Fassatal mit Col Rodella, Ciampac, Buffaure und Catinaccio – zusammen mit Alta Badia, Arabba und der Marmolata über 200 Lifte',
    '🌉 Pisten und Wege dürfen jetzt über Flüsse im Tal: Wo deine Strecke einen Fluss quert, entsteht automatisch eine kleine Holzbrücke mit Geländer links und rechts. Im Winter liegt die Piste darauf, im Sommer siehst du die Bohlen. Die Brücke kostet etwas extra (je nach Länge und Breite, höchstens 80 m lang) – quer den Fluss möglichst gerade. Über Seen geht es weiterhin nicht',
  ] },
  { v: '2.52.3', items: [
    '⛷️ Selbst fahren am Handy: Die Leiste oben passt jetzt aufs Display – der ✕-Knopf zum Beenden ist wieder erreichbar und bringt dich zurück in die normale Ansicht',
  ] },
  { v: '2.52.2', items: [
    '☁️ Keine bunten Pixel mehr in den Wolken auf dem Handy – die Wolken werden jetzt so berechnet, dass sie auf jedem Gerät rein weiß bleiben',
  ] },
  { v: '2.52.1', items: [
    '🧊 Mittel gegen „eingefrorene“ Knöpfe: Ein unerwarteter Fehler hält das Spiel nicht mehr an – Bild, Uhr und Knöpfe laufen weiter, und es erscheint ein Hinweis zum Neuladen. Der Fehler wird gemeldet, damit er behoben werden kann',
    '🎟️ Nach dem Ziehen am Ticketpreis reagieren die Reiter im Menü wieder sofort (vor allem auf dem iPhone)',
    '📱 iPhone/iPad: Nach dem Tippen von Nickname oder Gästebuch-Eintrag bleibt die Seite nicht mehr verschoben, Knöpfe treffen wieder',
  ] },
  { v: '2.52.0', items: [
    '💬 Gästebuch: Lob, Ideen oder einen Fehler gefunden? Angemeldet findest du das Gästebuch auf dem Startbildschirm und im Menü unter „Ton, Steuerung & mehr“ – alle sehen die letzten 200 Einträge',
    '🪧 Die farbigen Schilder am Anfang von Pisten, Loipen, Touren und Strecken sind weg – die Pistenmarkierungen am Rand bleiben. Wanderwege behalten ihre gelben Wegweiser',
  ] },
  { v: '2.51.1', items: [
    '🌲 Unter Sessel- und Kabinenbahnen wird jetzt eine Schneise gerodet – auch bei schon gebauten Bahnen. Bei der Liftfahrt im „Selbst fahren“ sitzt du auf Höhe des Seils und fährst nicht mehr durch Kuppen',
    '🚪 Die Glaswand am Ausgang der Bergstationen reicht nur noch bis zur halben Höhe – die Gäste fahren darunter hinaus statt durch die Scheibe',
    '🚗 Wo eine Piste über die Straße führt, verschwinden Autos, Busse und Züge jetzt in der Galerie, statt über die Piste zu fahren',
  ] },
  { v: '2.51.0', items: [
    '💾 Ein neues Spiel wird erst gespeichert, wenn du etwas baust oder Land kaufst. Nur mal eine Karte anschauen belegt keinen Spielstand-Platz mehr – und überschreibt auch keinen alten, wenn alle fünf Plätze voll sind',
  ] },
  { v: '2.50.0', items: [
    '🏆 Neue Hall of Fame: eine Gesamtliste der Top 50 statt vieler Gebiets-Reiter – je Spieler das beste Skigebiet mit Pistenkilometern, Gebiet und höchstem Kontostand, Medaillen für die ersten drei. Stehst du nicht unter den besten 50, siehst du deinen Platz darunter. Das Geld erscheint, sobald der Spielstand das nächste Mal gespeichert wird',
  ] },
  { v: '2.49.1', items: [
    '☁️ Speichern auf dem Server ist robuster, wenn viele gleichzeitig spielen: Ist der Server kurz ausgelastet, lädt das Spiel deinen Spielstand nach ein paar Sekunden von selbst noch einmal hoch, statt bis zum nächsten Speichern zu warten',
  ] },
  { v: '2.49.0', items: [
    '🎶 Hüttenmusik: Fahr mit der Kamera an eine offene Hütte, ein Bergrestaurant oder eine Schirmbar heran – von weitem hörst du die Musik gedämpft, ganz nah klar und laut. Tagsüber gemütliche Stubenmusik, ab 14 Uhr Après-Ski, im Sommer Blasmusik',
    '🎻 Ab und zu ruhige Hintergrundmusik, dazwischen lange Pausen mit Wind, Liften und Gästen. Auf dem Startbildschirm läuft das Pistengaudi-Lied',
    '🔇 Neuer Stumm-Knopf oben bei den Knöpfen; Musik lässt sich im Menü unter „Ton, Steuerung & mehr“ auch einzeln ausschalten. Die Lieder werden erst geladen, wenn sie gebraucht werden, und bleiben danach auch offline da',
  ] },
  { v: '2.48.1', items: [
    '🗺️ Die neuen Gebiete Sölden, Sellaronda & Marmolata und Ski Arlberg erscheinen jetzt sicher in der Gebietsauswahl – vorher zeigte manches Gerät noch die alte Liste',
  ] },
  { v: '2.48.0', items: [
    '🏔️ Neues echtes Gebiet: Sölden im Ötztal – von Sölden auf Gaislachkogl und Giggijoch, bis hinauf zu den Gletschern am Rettenbach- und Tiefenbachferner (über 3.300 m)',
    '⛰️ Neues echtes Gebiet: Sellaronda & Marmolata in den Dolomiten – von Wolkenstein rund um den Sellastock über Corvara, Arabba und Canazei, im Süden die Marmolata mit dem Fedaiasee. Die Felswände sind so steil wie in echt: Dort geht keine Piste, nur Bahnen darüber',
    '🗺️ Ski Arlberg komplett: Die Arlberg-Karte ist größer geworden und reicht jetzt über Stuben und den Flexenpass bis nach Zürs, Lech, Oberlech und Zug. Bestehende Arlberg-Spielstände laufen auf der alten Karte weiter, die Hall of Fame beginnt für Ski Arlberg neu',
    '🚵 Selbst fahren jetzt auch im Sommer: Tippe einen Bike-Trail (oder eine Piste) an und fahr mit dem Mountainbike hinunter – aus der Ich-Sicht mit Lenker und Vorderrad im Bild. Schnell bist du nur auf Trails und Pisten, die Wiese daneben bremst',
    '🚡 Nach dem Ziel geht es weiter: Die Zeit bleibt stehen, du fährst einfach weiter – und an der Talstation eines offenen Lifts steigst du ein und fährst neben den Sesseln wieder nach oben. Am Rechner lenkt es sich außerdem ruhiger',
  ] },
  { v: '2.47.1', items: [
    '🛣️ Straßen, Wege und Grundstücksgrenzen sind am Computer ab der Grafikstufe „Hoch“ doppelt so scharf gezeichnet. Am Handy bleibt es wie bisher, damit der Speicher reicht',
  ] },
  { v: '2.47.0', items: [
    '🤝 Skiverbund mit dem Nachbartal (unter „Ziele“): Baue eine Kabinen- oder Pendelbahn bis an den Rand deines Gebiets, schließe den Vertrag – und das Nachbargebiet bringt dir mit dem gemeinsamen Skipass Gäste, statt sie abzuziehen. Je größer es wird, desto mehr',
    '🏨 Resorthotel (ab Winter 5, unter „Service“): ein langes Ferienhotel mit 280 Betten und hohem Mittelbau, ausbaubar zum „Resort mit Spa“ und zum „Grand Resort“ mit 440 Betten. Braucht einen großen, ebenen Bauplatz',
    '📱 Selbst fahren am Handy: sichtbare Knöpfe zum Lenken, Beschleunigen und Bremsen, ruhigere Lenkung – und auf Wunsch lenkst du durch Neigen des Handys (Knopf mit dem schrägen Handy oben in der Leiste). Rote und schwarze Pisten sind etwas langsamer, insgesamt ist die Fahrt deutlich flotter',
  ] },
  { v: '2.46.0', items: [
    '📋 Saisonaufträge (Karriere, ab Winter 3): Jede Saison bekommst du drei neue Aufträge – zum Beispiel mehr Gäste als im Vorjahr, wenige Beschwerden über Wartezeiten oder neue Pisten bauen. Am Saisonende gibt es dafür Geld und Prestige. Den Stand siehst du unter „Ziele“',
    '🎖️ Prestige und Gütesiegel: Mit Prestige steigst du vom „Geheimtipp“ bis zur „Legende der Alpen“ auf. Acht Gütesiegel wie „Familienskigebiet“, „Freeride-Mekka“ oder „Schneesicher“ belohnen ein Gebiet mit klarem Profil – jedes Siegel und jeder Rang lockt mehr Gäste an',
    '🥊 Konkurrenz im Nachbartal: Ab Winter 3 wächst nebenan ein zweites Skigebiet, das jedes Jahr ausbaut und manchmal die Preise senkt. Die Gäste vergleichen Angebot und Preis – wer stehen bleibt, verliert Gäste',
    '🔥 Gästetrends: Alle zwei Jahre ist etwas anderes angesagt – Skitouren, Langlauf, Rodeln, Freeride, Freestyle, E-Bike, Wandern, Familienurlaub oder Nachtskilauf. Was gerade im Trend liegt, bringt deutlich mehr Gäste',
    '🌡️ Das Klima wird wärmer: Ab Winter 4 wird jeder Winter ein wenig milder und es fällt etwas weniger Neuschnee. Hohe Lagen, Speicherteiche und Schneekanonen werden mit den Jahren wichtiger',
  ] },
  { v: '2.45.0', items: [
    '🆕 Nach ein paar Saisons kommen neue Bau-Möglichkeiten dazu – im Baumenü siehst du schon vorher, ab wann (🔒). Der Saisonbericht sagt dir, was gerade neu ist. Im freien Bauen ist alles sofort da',
    '⏱️ Zeitmessanlage (ab Winter 2, unter „Service“): Starthaus, Tore, Zielbogen und Anzeigetafel mitten auf der Piste. Macht dein Gebiet ein kleines bisschen attraktiver, und die Gäste freuen sich über ihre Bestzeit',
    '🚶 Wanderwege (ab Sommer 2, unter „Wege“): schmale, günstige Bergwege von der Bergstation ins Tal, zu einem Lift oder zu einer Piste. Wanderer nehmen sie am liebsten und sind dort zufriedener als auf der Skipiste; gelbe Wegweiser zeigen Start und Ziel',
    '🛷 Rodelbahn für den Winter (ab Winter 3, unter „Wege“): eine Naturrodelbahn bergab, bis 3 km lang. Rodler zahlen 6 €, parken unten, ziehen den Schlitten zu Fuß hinauf und sausen hinunter – ganz ohne Lift, ab etwa 10 cm Schnee',
  ] },
  { v: '2.44.0', items: [
    '🚇 Pisten und Wege dürfen auf echten Karten jetzt Hauptstraße und Bahn queren: An der Kreuzung entsteht eine Galerie, die Straße verschwindet zwischen zwei Portalen unter der Piste. Tunnelbau ist teuer – jede Querung kostet 60.000 € Aufpreis, und sie muss kurz und einigermaßen rechtwinklig sein',
    '🏠 Im Sommer haben die Dächer Platten in Ocker und Schiefergrau statt einheitlichem Rotbraun',
    '🚠 Talstationen sind am Einstieg offen: Die Rückwand ist nur noch oben verglast, bei der Pendelbahn führt ein Durchgang unter dem Maschinenhaus hindurch',
  ] },
  { v: '2.43.2', items: [
    '💨 Selbst fahren: Auf flachen Pisten geht es noch einmal rund ein Fünftel flotter voran. Der Tacho zeigt dafür jetzt realistischere Werte',
  ] },
  { v: '2.43.1', items: [
    '💨 Selbst fahren: Auf flachen Pisten und Ziehwegen geht dein Skifahrer jetzt in die Hocke und hält gut 70 km/h, statt im Schritttempo auszurollen. Steile Pisten bleiben wie bisher',
  ] },
  { v: '2.43.0', items: [
    '🌲 Der Wald ist aus der Nähe dichter: Jeder Baum steht jetzt in einer kleinen Gruppe gleicher Bäume in verschiedenen Größen, und der Waldboden ist dunkler (ab Grafikstufe „Mittel“)',
    '🅿️ Parkplätze haben Randsteine, Fahrpfeile, Schranke, Kassenhäuschen und richtige Autos; das Parkhaus offene Decks mit Brüstungen, Rampen und einen Treppenturm; Asphalt und Sand haben aus der Nähe eine eigene Körnung',
    '🛝 Der Spielplatz ist neu gebaut: Schaukel mit Sitzen, Spielturm mit geschwungener Rutsche und Kletterwand, Sandkasten, Wippe, Karussell und Balancierstämme – und er kostet nur noch halb so viel Rechenleistung',
    '🍻 Die Schirmbar ist neu gebaut und wächst mit jeder Ausbaustufe: erst Theke mit Flaschenregal, Barhockern und Fasstischen unter dem großen Schirm, als Après-Ski-Alm mit Doppelschirm, Glas-Windschutz, DJ-Pult und Feuerschalen, als Partystadl ein Rundbau mit Stufendach, Lichtband, Portal und Discokugel',
  ] },
  { v: '2.42.1', items: [
    '👀 Selbst fahren jetzt aus der Ich-Sicht: Du schaust durch die Augen des Skifahrers, am Bildrand siehst du deine Hände mit den Stöcken – lenkst du nach links, geht die rechte Hand vor und umgekehrt. Mit dem Kamera-Knopf (oder V) wechselst du zurück zur Verfolgersicht',
    '⛷️ Skifahrer stehen aus der Nähe richtig auf dem Schnee, statt stellenweise darin zu versinken – auch die eigene Figur beim Selbstfahren',
    '💨 Selbst fahren ist deutlich schneller: Du hältst jetzt mit deinen Gästen mit, schiebst kräftiger an, und die Kamera sitzt näher und weitet den Blick mit dem Tempo',
  ] },
  { v: '2.42.0', items: [
    '⛷️ Selbst fahren: Tippe im Winter eine Piste an und wähle „Selbst fahren“ – du stehst oben am Start und fährst sie aus der Verfolgersicht selbst hinunter, mitten zwischen deinen Gästen',
    '🎮 Steuerung: am Rechner mit den Pfeiltasten lenken, bremsen und anschieben, am Handy linke oder rechte Bildschirmseite halten (beide Seiten bremsen). Neben der Piste bremst der Tiefschnee, Buckelpisten sind langsamer, und Bäume tun weh',
    '🏁 Im Ziel siehst du deine Zeit, die Spitzengeschwindigkeit und die Höhenmeter',
    '🚌 Gäste laufen nicht mehr stundenlang durchs Tal: Wer zu einem Lift weit weg vom Dorfplatz will, kommt mit dem Skibus direkt an der Talstation an und fährt abends von dort heim',
    '🚶 Im Tal nehmen Gäste lieber einen Lift in der Nähe, Familien suchen sich nahe Ziele',
    '⏰ Frühaufsteher stellen sich schon vor Liftöffnung an, statt gleich wieder heimzugehen',
    '🎿 Langläufer kehren rechtzeitig um und sind zum Feierabend zurück am Parkplatz – auch auf langen Runden',
    '🥾 Wanderern und Bikern ist die Pistenfarbe egal: Sie fahren mit jeder Bahn hinauf, von der ein Weg hinunterführt',
    '🏠 Auf dem Heimweg meiden Anfänger zu schwere Pisten und nehmen lieber einen Umweg oder die Kabinenbahn ins Tal',
  ] },
  { v: '2.41.0', items: [
    '🚗 Neue Fahrzeuge zum Heranzoomen: Autos mit Scheiben, Rädern, Scheinwerfern und Skibox auf dem Dach, der Skibus mit Türen, Fensterreihe und Skikorb am Heck, der Zug mit Führerstand, Drehgestellen, Türen und Stromabnehmer',
    '🚜 Die Pistenraupe hat jetzt Ketten mit Stegen und Laufrädern, eine verglaste Kabine mit Arbeitsscheinwerfern, ein gewölbtes Räumschild und eine Fräse mit Glättbrett; die Standseilbahn fährt mit gestuften Abteilen, Türen und Rädern',
    '⛪ Die Kirche ist neu gebaut: Bogenfenster, Chor, Sakristei, Portal mit Vordach, Turm mit Uhren und Schallfenstern unter einer richtigen Zwiebelhaube',
    '🚉 Der Bahnhof hat ein Empfangsgebäude mit Holzgeschoss und Uhrtürmchen, einen Güterschuppen, ein Bahnsteigdach auf Stützen, Bänke, Bahnsteiguhr und Gepäckkarren; die Bushaltestelle ein gläsernes Wartehäuschen mit Bank und Haltestellenschild',
    '🏘️ In Orten mit echten Häusern erscheinen aus der Nähe einzelne Fenster mit Rahmen und Läden, Haustüren mit Stufen und Vordach, Balkone, Dachkanten, Kamine und Gauben (ab Grafikstufe „Mittel“)',
    '❄️ Schneekanonen haben Lüfter mit Schutzgitter, Düsenkranz, Schwenkgabel, Leiter und Arbeitsbühne; der Funpark runde Kicker mit Landung, Rails auf Stützen, Butter-Boxen, Fangzäune und eine Shaper-Hütte; die Aussichtskanzel Kreuzstreben, ein richtiges Geländer und eine Treppe mit Stufen',
    '🪨 Felsen sind kantige Blöcke statt glatter Brocken; stehende und gehende Gäste haben Arme, Biker einen Lenker – und weit herausgezoomt rechnet das Spiel mit einfacheren Figuren',
  ] },
  { v: '2.40.0', items: [
    '🏘️ Auch die Orte mit echten Häusern sind detailreicher: Haustüren, Giebelfenster, Dachfenster und Kamine auf den Dächern',
    '🏔️ Alle Gebäude haben mehr Details – Hütten und Restaurants mit Laternen, Sitzbänken, Pflanzkübeln, Gauben und Kartenständern, Hotels mit Freitreppe und Dachterrasse, Geschäfte mit Eingangsmatte und Dachfenster',
    '🚜 Die Pisten-Garage hat zwei Rolltore mit Lamellen, Wandlampen, Fässer und Werkstattschaufenster; Schneekanonen haben Schlauch, Steuerkasten und Warnschild, Flutlichtmasten eine Leiter und Abspannung',
    '💧 Speicherteich mit Geländer, Pegellatte, Bojen und Schneestangen, Sprengmast mit Warnschild und Gasflaschen, Spielplatz mit Zaun und Wippe, Aussichtskanzel mit Bank und Fernrohr, Parkplatz mit Automat und Schildern',
    '🪑 Jede Ausbaustufe bringt sichtbar mehr: Schlauchtrommel und Warnleuchte an der Kanone, Verteilerkasten und zweiter Mast beim Flutlicht, Dachterrasse beim Hotel, zweiter Steg am Teich',
    '🚡 Liftstationen und Fahrzeuge sind feiner: Stationsschilder in Liftfarbe, Bänke, Mülleimer, Pistenplan und Schneestangen, Sessel mit Armlehnenpolstern und Skihalter, Kabinen mit Dachlüftung, Türgriffen und Trittblech',
    '🎿 Keine Sprünge mehr auf der Piste: An Knoten und Pistenschultern gleiten die Gäste jetzt weich weiter, statt zur Seite zu versetzen',
    '⛷️ Skifahrer, Langläufer, Fußgänger und Biker sind detaillierter: Skistiefel mit Bindung, aufgebogene Schaufeln, Stockgriffe und Körbe, Schal, Rucksack mit Reflektor, Helmband – und der Schlitten hat Kufen, Sitzleisten und Zugseil',
  ] },
  { v: '2.39.0', items: [
    '🏘️ Die Dorfhäuser haben mehr Details: Gauben mit Fenster, ein Fenster im Giebel, ein Vordach über der Haustür, Stufen, Fallrohre, Holzstöße und Skiständer',
    '🪑 Jedes Haus hat sein eigenes Detail: Bank, Gartenzaun, Dachantenne mit Satellitenschüssel oder Blumentöpfe am Eingang',
    '🏨 Die Pensions- und Ferienhäuser bekommen einen Hauseingang mit Vordach und Steinterrasse, Fenster im Giebel, Gauben und Sitzplätze mit Sonnenschirm',
  ] },
  { v: '2.38.0', items: [
    '🌱 Schneeschmelze nach Höhe: An warmen Tagen schmilzt der Schnee im Tal schnell und oben kaum – im März apern Talböden und tiefe Orte aus, während oben noch Winter ist. Neuschnee bleibt auch auf aperem Boden liegen',
    '🏠 Dächer und Wald sind nur noch verschneit, wo in ihrer Höhe Schnee liegt',
    '📊 „Schnee im Tal“ im Überblick zeigt jetzt die echte Schneehöhe am Ort',
    '🧭 Kompass: Ein kurzes Tippen wird nicht mehr als langes Drücken gewertet, wenn das Spiel kurz hängt',
  ] },
  { v: '2.37.0', items: [
    '🏔️ Die Schneedecke zeigt, wie viel Schnee liegt: Bei wenig Schnee werden Südhänge, Kuppen und tiefe Lagen aper, bei viel Schnee ist alles weiß',
    '☀️ Alter und nasser Schnee sieht grauer aus, Neuschnee strahlt; nach Neuschnee sind auch die Bäume dick verschneit, an warmen Tagen fällt der Schnee von den Zweigen',
    '🌄 Im Sommer liegt oben noch Restschnee, an Nordhängen länger – die Schneegrenze steigt über den Sommer',
    '⛷️ Freeride-Spuren bleiben über Tage liegen, bis Neuschnee sie zudeckt',
  ] },
  { v: '2.36.0', items: [
    '🌨️ Schöner Schneefall: große weiche Flocken vor der Kamera, feine in der Ferne, je nach Neuschnee leicht oder dicht; bei Sturm treibt der Schnee in Böen, Regen fällt in Strichen',
    '☁️ Unter Schneewolken und im Nebel ist das Licht diffus – keine harten Schatten mehr',
  ] },
  { v: '2.35.0', items: [
    '🌲 Neue Bäume: Fichten mit hängenden, unregelmäßigen Zweigetagen und Schnee auf den Ästen, buschige Zirben an der Waldgrenze und Lärchen – im Sommer hellgrün, im Winter kahl',
    '🌬️ Die Wipfel wiegen sich im Wind, bei Sturm deutlich',
    '🔭 Auch der Wald in der Ferne zeigt jetzt die drei Baumarten mit Licht und Schnee',
  ] },
  { v: '2.34.0', items: [
    '❄️ Bergbäche frieren zu: Im Winter liegen Bäche und kleine Flüsse am Berg unter Schnee – Pisten, Trails und Loipen dürfen sie jetzt queren. Flüsse im Tal und Seen bleiben gesperrt',
  ] },
  { v: '2.33.0', items: [
    '🌊 Echtes Wasser: Flüsse und Seen spiegeln den Himmel, kräuseln sich und glitzern in der Sonne – auf allen Karten, vom Bergsee bis zur Donau',
    '🧊 Im Winter frieren Seen zu (Eis mit Schneeflecken), Flüsse fließen weiter',
    '🐞 Behoben: Feine Kanten in Felsen und Rauschmustern auf manchen Grafikkarten',
  ] },
  { v: '2.32.0', items: [
    '🏔️ Berge werfen Schatten: Am Morgen und am Nachmittag wandern lange Bergschatten über Hänge, Pisten und Wald – auf jeder Grafikstufe. In echten Gebieten liegt abends das Tal im Schatten, während die Gipfel noch glühen',
    '⛅ Wolkenschatten ziehen bei sonnigem und leicht bewölktem Wetter über das Gelände',
    '⚡ Trotzdem flüssiger: Das Gelände wird jetzt schneller gezeichnet als vorher',
  ] },
  { v: '2.31.0', items: [
    '⛰️ Plastischeres Gelände: Rinnen, Mulden und Talböden liegen etwas im Schatten, Grate heben sich hell ab – besonders gut aus der Vogelperspektive zu sehen',
    '🌅 Schönerer Himmel: Dunst über dem Horizont und ein warmes Leuchten rund um die tief stehende Sonne',
  ] },
  { v: '2.30.3', items: [
    '📱 Gibt das Handy den Grafikspeicher frei (z. B. nach langer Zeit im Hintergrund), bleibt das Bild nicht mehr schwarz: Die Grafik kommt zurück – oder das Spiel lädt kurz neu und macht an derselben Stelle weiter, gespeichert wird vorher',
  ] },
  { v: '2.30.2', items: [
    '🐞 Behoben: In echten Gebieten mit Bahnhof stand bei einem neuen Spiel ein Baum am Bahnsteig, der erst nach dem ersten Laden verschwand',
  ] },
  { v: '2.30.0', items: [
    '🎟️ Ticketpreis über 95 €: Die Obergrenze wächst mit dem fairen Preis großer Gebiete',
    '🚡 Neuer Menü-Reiter „Lifte“: Auslastung, Fahrten, Wartezeit und Schlange jedes Lifts – live',
    '🍲 Reicht die Gastronomie? Übersicht und jede Hütte zeigen Plätze, Bedarf mittags und welche Hütten voll waren',
    '🐞 Behoben: Gäste steckten fest, wenn ihr Heimweg erst über eine Piste zu einem Lift und dann mit der Kabinenbahn ins Tal führte – nach Liftschluss gibt es außerdem 45 Minuten Heimfahrt',
  ] },
  { v: '2.29.0', items: [
    '📄 Impressum und Datenschutzerklärung – ganz unten im Hauptmenü und auf der Anmeldeseite',
  ] },
  { v: '2.28.0', items: [
    '🛡️ Admin-Bereich für die Betreiber: Benutzer und Spielstände im Überblick, Konten sperren',
  ] },
  { v: '2.27.0', items: [
    '💶 Große Skigebiete kosten mehr: Jeder Lift braucht Personal, Gastro, Hotels und Verleih haben Wareneinsatz',
    '🗺️ Jedes weitere Grundstück wird 35 % teurer – Land wird zur großen Investition',
    '🧾 Gewinnsteuer am Saisonende: bis 250.000 € steuerfrei, darüber 25 %, ab 1 Mio. € 40 % – Investitionen mindern sie',
    '🔧 Verschleiß: Ältere Lifte und Gebäude kosten mehr und fallen öfter aus. Eine Generalrevision macht sie wieder wie neu',
    '🅿️ Neue 4. Stufe beim Parkplatz: das Großparkhaus mit 2.000 Plätzen',
    '🚌 Skibus und 🛣️ Straße lassen sich je zweimal weiter ausbauen – teuer, aber mit viel mehr Tagesgästen',
    '🐞 Behoben: An Tagen ohne offene Piste (z. B. nur Langläufer oder Gewitter) konnte die Bewertung kaputtgehen – danach kamen keine Gäste mehr',
  ] },
  { v: '2.26.0', items: [
    '🏔️ Neuer Hintergrund im Hauptmenü: ein voll ausgebautes Skigebiet mit Gondeln, Sesselliften, 3S-Bahn, Hütten, Hotels, Schneekanonen, großem Dorf – und vielen Skifahrern',
  ] },
  { v: '2.25.1', items: [
    '🍇 Im Hauptmenü: Kennst du schon Winzer Brat? Unser zweites Spiel – ein Tipp öffnet es in einem neuen Tab',
  ] },
  { v: '2.25.0', items: [
    '🚜 Reichen die Pistenraupen? Die Pisten-Übersicht im Menü und jede Pistenraupen-Garage zeigen, ob alle Garagen zusammen jede Nacht alle Pisten schaffen – mit Reserve oder fehlenden Kilometern',
  ] },
  { v: '2.24.1', items: [
    '💬 Meldungen wie „Nicht genug Geld“ erscheinen immer ganz oben – auch über geöffneten Fenstern',
  ] },
  { v: '2.24.0', items: [
    '🏷️ Nickname für die Hall of Fame: Beim ersten Öffnen wählst du einen Namen – dein echter Name wird dort nicht mehr gezeigt',
    '✏️ Nickname ändern im Menü unter Spiel oder direkt in der Hall of Fame',
  ] },
  { v: '2.23.0', items: [
    '📊 Neues Menü: Reiter mit Symbolen, am PC als Leiste links – alles in übersichtlichen Kästen',
    '💶 Finanzen neu: Kontostand, heute/gestern/Saison auf einen Blick, Ticketpreis mit Fair-Markierung, Einnahmen und Ausgaben nebeneinander, Kredit mit Zinsen pro Tag',
    '🚦 Übersicht zeigt den Engpass: Was begrenzt gerade die Zahl der Gäste?',
    '❄️ Schneekanonen, Flutlichter und Sprengmasten mehrfach hintereinander aufstellen – das Werkzeug bleibt aktiv',
    '🏘️ Dorfausbau direkt in der Bauleiste: Gebäude → Dorf',
    '👀 Im Ansehen-Modus läuft die Zeit ganz normal weiter – ohne Pause, Zeitraffer und Vorspulen',
    '📅 Datum oben links mit Jahr (Skiarena Donautal: ab Winter 2040)',
  ] },
  { v: '2.22.1', items: [
    '👀 Ansehen-Modus ist jetzt wirklich nur zum Ansehen: in Fenstern lässt sich nichts mehr kaufen, bauen oder ändern',
  ] },
  { v: '2.22.0', items: [
    '👀 Skigebiete anderer Spieler ansehen: in der Hall of Fame auf 👀 tippen – alles läuft, gespeichert wird nichts',
  ] },
  { v: '2.21.3', items: [
    '✨ Neuigkeiten mit allen Versionen seit 1.0',
  ] },
  { v: '2.21.2', items: [
    '🔄 Updates kommen jetzt auf allen Geräten sofort an (der Server liefert die Update-Datei nie mehr aus einem Zwischenspeicher)',
  ] },
  { v: '2.21.1', items: [
    '📲 Installierte App auf iPhone/iPad holt sich neue Versionen jetzt von selbst – auch aus älteren Versionen heraus',
  ] },
  { v: '2.21.0', items: [
    '🏆 Hall of Fame: Wer hat in welchem Gebiet die meisten Pistenkilometer, Lifte, Gäste und die beste Bewertung? (Karriere-Spiele)',
    '✨ Dieser Changelog auf dem Startbildschirm',
    '🧭 Startbildschirm aufgeräumt, Knöpfe passen jetzt auf jedes Gerät',
    '🖱️ Menü-Reiter am PC ohne Scrollen bedienbar',
    '📲 Installierte App (z. B. iPad) aktualisiert sich zuverlässig – beim Öffnen und per „Neue Version“',
  ] },
  { v: '2.20.0', items: [
    '💾 Bis zu 5 Spielstände, auch auf dem Server',
    '🎿 Loipen und Langläufer – ganz ohne Gefälle, auch ohne Lifte',
    '🗺️ Skiarena Donautal: Fridingen, Mühlheim und Neuhausen ob Eck im Winter 2040',
    '✅ Nach dem Bauen ist das Werkzeug wieder abgewählt',
    '🌊 Falschen Fluss bei Fridingen entfernt',
  ] },
  { v: '2.19.0', items: [
    '👆 Touch-Steuerung wie in Karten-Apps: Pinch am Fingermittelpunkt, Kippen mit zwei Fingern, Schwung',
    '👆 Doppeltippen zoomt hinein, Zwei-Finger-Tipp heraus, Zoomen mit einer Hand',
    '🏗️ Bauen mit dem Finger: Ziehen verschiebt die Karte, Lifte per Tippen–Tippen, Bäume-Pinsel',
    '🧭 Kompass (lange drücken: Neigung zurück) und 2D/3D-Knopf',
  ] },
  { v: '2.18.0', items: [
    '🖱️ Maus wie in Karten-Apps: Gelände greifen, um den Mauszeiger drehen und zoomen',
    '⌨️ Tastatur: WASD/Pfeile, Q/E, R/F, +/−, N für Norden – flüssig und mit Shift schneller',
    '🔭 Auf echten Karten bis 7 km herauszoomen',
  ] },
  { v: '2.17.0', items: [
    '⚡ Läuft deutlich flüssiger auf Handy und PC – ohne sichtbaren Detailverlust',
    '⚙️ Auto-Grafik passt die Auflösung stufenlos an, pausiert wird kaum noch gerechnet',
  ] },
  { v: '2.16.0', items: [
    '☁️ Anmeldung mit Google, Spielstand auf dem Server – auf allen Geräten derselbe Stand',
    '⚠️ Erkennt, wenn auf einem anderen Gerät neuer gespeichert wurde, und fragt nach',
  ] },
  { v: '2.15.2', items: ['🏠 Baumenü für Gebäude wieder sichtbar'] },
  { v: '2.15.1', items: ['🚠 Eine Piste zur Bergstation einer Kabinenbahn ist keine Sackgasse mehr – Gäste fahren mit der Bahn ins Tal'] },
  { v: '2.15.0', items: [
    '🗺️ Neue Höhenlinien (alle 20 m, kräftig alle 100 m) mit Höhenzahlen wie auf der Wanderkarte',
    '🚡 Mittelstationen: lange Lifte in bis zu 4 Abschnitten',
    '📋 Lift-Baumenü mit Kennzahlen und Profil mit Seil und Stützen',
    '🌲 Planungsansicht ohne Bäume und Felsbrocken',
  ] },
  { v: '2.14.2', items: ['🔗 Pisten docken auch in echten Gebieten an die Liftstationen an'] },
  { v: '2.14.1', items: ['🏔️ Das Bergpanorama echter Gebiete ragt nicht mehr ins Gelände'] },
  { v: '2.14.0', items: ['🎉 Das Spiel heißt jetzt Pistengaudi (vorher Gipfelglück)'] },
  { v: '2.13.0', items: [
    '🗺️ Echte Skigebiete: Ischgl, Arlberg, Sonnenkopf, Silvretta Montafon und Fridingen – mit echtem Gelände, Wald, Orten und Panorama',
    '🚠 Wahlweise mit den echten Zubringerliften aus dem Ort',
  ] },
  { v: '2.12.0', items: ['📤 Spielstand als Datei exportieren und auf einem anderen Gerät laden'] },
  { v: '2.11.0', items: [
    '📋 Pisten-Menü mit allen Kennzahlen, Filtern und Aktionen',
    '📏 Pistenkilometer oben neben der Uhrzeit',
    '💡 Schönere Lichter bei Nacht, Schieberegler lassen sich gut ziehen',
  ] },
  { v: '2.10.2', items: ['❄️ Beim Bau von Schneekanonen und Flutlichtern siehst du die Reichweite der vorhandenen'] },
  { v: '2.10.1', items: ['🎿 Kurze Übungshänge am Förderband: Mindestgefälle richtet sich nach der Länge'] },
  { v: '2.10.0', items: ['✏️ Pisten bearbeiten: Punkte einfügen, auswählen und entfernen', '📐 Kompakterer Bauhinweis'] },
  { v: '2.9.0', items: ['🔗 Pisten docken an Punkte anderer Pisten an, saubere Abzweigungen', '🎨 Steilheit direkt auf der Piste und im Höhenprofil sichtbar'] },
  { v: '2.8.0', items: ['📍 Pisten werden Punkt für Punkt gebaut und docken an Liftstationen an'] },
  { v: '2.7.1', items: ['📱 Neues App-Icon wie das Logo'] },
  { v: '2.7.0', items: ['🚡 Lifte überarbeitet: Stationen, Stützen und Fahrzeuge, die ums Umlenkrad fahren'] },
  { v: '2.6.0', items: ['🏠 Realistische Gebäude mit Holz, Stein und Schneedächern; Fenster leuchten nachts', '🚉 Detailreiche Liftstationen'] },
  { v: '2.5.0', items: ['⛰️ Alpiner Look: schroffes Gelände mit Fels, Alpenglühen und Bergpanorama', '🗺️ Planungsansicht mit Höhenlinien und Höhenprofil'] },
  { v: '2.4.0', items: [
    '💧 Speicherteich für die Beschneiung, wachsendes Dorf und Anreise',
    '🏂 Freeride im Tiefschnee und Skitouren',
    '📷 Fotomodus und Umgebungsgeräusche',
  ] },
  { v: '2.3.0', items: ['🎨 Realistischere Grafik mit Wald, Bergsee und Bergpanorama', '⚙️ Vier Grafikstufen plus Auto'] },
  { v: '2.2.0', items: ['🏗️ Gebäude mit drei Ausbaustufen, Lifte modernisieren', '🚧 Bauzeit mit sichtbaren Baustellen, Expressbau gegen Aufpreis'] },
  { v: '2.1.0', items: ['⏱️ Realistische Fahrzeiten der Lifte'] },
  { v: '2.0.0', items: [
    '🏔️ Gipfelglück 2: 3D-Grafik mit Licht, Schatten, Wetter und Tag/Nacht',
    '🗺️ Große Karte (6,4 km) mit Grundstücken zum Dazukaufen',
    '✏️ Pisten, Lifte und Gebäude frei bauen – ohne Raster',
    '☀️ Sommersaison, Events und Gäste mit Gedanken',
  ] },
  { v: '1.0.0', items: ['🎿 Gipfelglück: das erste Skigebiet-Aufbauspiel als App – Pisten, Lifte, Hütten, Gäste, Wetter, Karriere und freies Bauen'] },
];

const News = {
  SEEN_KEY: 'pistengaudi-news-seen',
  // gibt es Neues seit dem letzten Lesen?
  unseen() { return Store.get(this.SEEN_KEY) !== GAME_VERSION; },
  // Hinweis „neu“ am Knopf, bis die Neuigkeiten dieser Version gelesen wurden
  badge() { const b = $('#s-news'); if (b) { b.textContent = '✨ Neu in Version ' + GAME_VERSION; b.classList.toggle('unseen', this.unseen()); } },
  show() {
    Store.set(this.SEEN_KEY, GAME_VERSION);
    const card = $('#modal .mcard');
    const entry = (e, i) => '<div class="news' + (i ? '' : ' cur') + '"><b>Version ' + e.v + (e.v === GAME_VERSION ? ' <span class="slot-tag">aktuell</span>' : '') + '</b><ul>' +
      e.items.map((t) => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul></div>';
    // die neuesten Versionen offen, alle älteren aufklappbar
    const SHOW = 6;
    card.innerHTML = '<h2>Neuigkeiten</h2>' + CHANGELOG.slice(0, SHOW).map(entry).join('') +
      '<details class="news-old"><summary>Ältere Versionen (' + (CHANGELOG.length - SHOW) + ')</summary>' + CHANGELOG.slice(SHOW).map((e) => entry(e, 1)).join('') + '</details>';
    const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; this.badge(); }, 'primary')); card.appendChild(row);
    $('#modal').hidden = false;
  },

  // ---------- Gästebuch ----------
  GB_ERR: {
    leer: 'Schreib erst etwas hinein.', laenge: 'Bitte höchstens 500 Zeichen.', ungueltig: 'Das hat nicht geklappt. Bitte versuche es noch einmal.',
    zu_schnell: 'Bitte warte einen Moment bis zum nächsten Eintrag.', zu_viele: 'Für heute hast du genug geschrieben – morgen geht es weiter.',
  },
  async guestbook() {
    Track.ev('funktion', { name: 'gaestebuch' });
    const card = $('#modal .mcard');
    const close = () => { $('#modal').hidden = true; };
    card.innerHTML = '<h2>💬 Gästebuch</h2><p class="muted small">Wird geladen …</p>';
    $('#modal').hidden = false;
    let data = null;
    try { if (Cloud.user) { const r = await Cloud.api('GET', '/guestbook'); if (r.status === 200) data = r.data; } } catch (e) { data = null; }
    if (!data) {
      card.innerHTML = '<h2>💬 Gästebuch</h2><p>Das Gästebuch gibt es nur angemeldet und mit Verbindung zum Server.</p>';
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', close, 'primary')); card.appendChild(row);
      return;
    }
    const max = data.max || 500, st = { draft: '', err: '', busy: false };
    const when = (s) => { const d = new Date(String(s).replace(' ', 'T')); return isNaN(d) ? '' : d.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }); };
    const render = () => {
      const me = Cloud.user && Cloud.user.nickname;
      card.innerHTML = '<h2>💬 Gästebuch</h2><p class="muted small">Lob, Ideen oder einen Fehler gefunden? Schreib es hier hinein – alle angemeldeten Spieler sehen die letzten 200 Einträge' + (me ? '. Du erscheinst als <b>' + escapeHtml(me) + '</b>.' : '.') + '</p>';
      // Eingabe
      const form = el('div', 'gb-form');
      const ta = document.createElement('textarea');
      ta.className = 'gb-text'; ta.maxLength = max; ta.rows = 3; ta.placeholder = 'Dein Eintrag …'; ta.value = st.draft;
      const foot = el('div', 'gb-foot');
      const cnt = el('span', 'muted small', st.draft.length + ' / ' + max);
      const send = btn(st.busy ? '⏳ Wird eingetragen …' : 'Eintragen', async () => {
        if (st.busy) return;
        st.draft = ta.value; st.err = '';
        if (!st.draft.trim()) { st.err = this.GB_ERR.leer; render(); return; }
        st.busy = true; render();
        let r = null;
        try { r = await Cloud.api('POST', '/guestbook', { text: st.draft }); } catch (e) { r = null; }
        st.busy = false;
        if (r && r.status === 201 && r.data && r.data.entry) { data.entries.unshift(r.data.entry); st.draft = ''; }
        else st.err = r && r.data && this.GB_ERR[r.data.error] ? this.GB_ERR[r.data.error] : 'Das hat nicht geklappt – bist du online?';
        render();
      }, 'primary');
      ta.oninput = () => { st.draft = ta.value; cnt.textContent = ta.value.length + ' / ' + max; };
      foot.appendChild(cnt); foot.appendChild(send);
      form.appendChild(ta); form.appendChild(foot);
      if (st.err) form.appendChild(el('p', 'negt small gb-err', escapeHtml(st.err)));
      card.appendChild(form);
      // Einträge, neueste zuerst
      const list = el('div', 'gb-list');
      if (!data.entries.length) list.appendChild(el('p', 'muted', 'Noch keine Einträge – schreib den ersten!'));
      for (const e of data.entries) {
        const it = el('div', 'gb-entry' + (e.mine ? ' mine' : ''));
        it.innerHTML = '<div class="gb-head"><b>' + escapeHtml(e.name) + '</b>' + (e.mine ? ' <span class="slot-tag">du</span>' : '') + '<small class="muted">' + escapeHtml(when(e.at)) + '</small></div><div class="gb-body">' + escapeHtml(e.text) + '</div>';
        if (data.admin) {
          const del = btn('🗑', async () => {
            const ok = await UI.confirmDlg('Eintrag löschen', 'Diesen Eintrag von <b>' + escapeHtml(e.name) + '</b> löschen? Das lässt sich nicht rückgängig machen.', 'Löschen');
            $('#modal').hidden = false;
            if (ok) {
              let r = null;
              try { r = await Cloud.api('DELETE', '/guestbook?id=' + e.id, {}); } catch (x) { r = null; }
              if (r && r.status === 200) data.entries = data.entries.filter((q) => q.id !== e.id);
              else UI.toast('Löschen hat nicht geklappt.', 'warn');
            }
            render();
          }, 'sec gb-del');
          del.title = 'Eintrag löschen'; del.setAttribute('aria-label', 'Eintrag von ' + e.name + ' löschen');
          it.querySelector('.gb-head').appendChild(del);
        }
        list.appendChild(it);
      }
      card.appendChild(list);
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', close, 'primary')); card.appendChild(row);
      if (st.draft && !st.busy) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    };
    render();
  },

  // ---------- Hall of Fame ----------
  // Gesamtliste: je Spieler sein bestes Gebiet nach Pistenkilometern (der Server liefert die besten 50)
  fameKm: (e) => String(e.km.toFixed(1)).replace('.', ',') + ' km',
  fameMoney: (e) => (e.money > 0 ? fmtMoney(e.money) : '–'),
  // Skigebiet eines anderen Spielers laden (nur ansehen, wird nicht gespeichert)
  async view(uid, map, name) {
    let r = null;
    try { r = await Cloud.api('GET', '/fame/view?user=' + uid + '&map=' + encodeURIComponent(map)); } catch (e) { r = null; }
    if (!r || r.status !== 200 || !r.data || !r.data.view) { UI.toast('Dieses Skigebiet lässt sich gerade nicht ansehen.', 'warn'); return; }
    $('#modal').hidden = true;
    if (Game.G && !Game.demo && !Game.viewing) Game.save(); // eigenes Spiel vorher sichern
    UI.cancelTool(); UI.closeSheet();
    Game.loadString(r.data.view.data, { name: r.data.view.name || name, map });
  },
  async fame() {
    Track.ev('funktion', { name: 'bestenliste' });
    const card = $('#modal .mcard');
    card.innerHTML = '<h2>🏆 Hall of Fame</h2><p class="muted small">Wird geladen …</p>';
    $('#modal').hidden = false;
    let data = null;
    try { if (Cloud.user) { const r = await Cloud.api('GET', '/fame'); if (r.status === 200) data = r.data; } } catch (e) { data = null; }
    if (!data) {
      card.innerHTML = '<h2>🏆 Hall of Fame</h2><p>Die Hall of Fame ist nur mit Verbindung zum Server verfügbar.</p>';
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; }, 'primary')); card.appendChild(row);
      return;
    }
    await Maps.list();
    const mapName = (m) => (m === 'fantasie' ? 'Fantasieberg' : Slots.mapName(m));
    const medal = ['🥇', '🥈', '🥉'];
    const top = data.top || [];
    const render = () => {
      card.innerHTML = '<h2>🏆 Hall of Fame</h2><p class="muted small">Die Top ' + top.length + ' nach Pistenkilometern, je Spieler das beste Skigebiet aus Karriere-Spielen (Freies Bauen zählt nicht). Geld ist der höchste Kontostand. Mit 👀 siehst du dir ein Skigebiet an.</p>';
      if (!top.length) card.insertAdjacentHTML('beforeend', '<p>Noch keine Einträge. Spiele eine Karriere – deine Bestwerte erscheinen hier, sobald dein Spielstand auf dem Server gespeichert ist.</p>');
      else {
        const tbl = el('div', 'fame-list');
        tbl.innerHTML = '<div class="fame-row fame-head"><span class="fr">#</span><span class="fn">Spieler</span><span class="fm">Gebiet</span><span class="fk">Pisten</span><span class="fg">Geld</span><span class="fv"></span></div>';
        const addRow = (e, gap) => {
          if (gap) tbl.insertAdjacentHTML('beforeend', '<div class="fame-gap">⋯</div>');
          const row = el('div', 'fame-row' + (e.me ? ' me' : '') + (e.rank <= 3 ? ' podium' : ''));
          row.innerHTML = '<span class="fr">' + (medal[e.rank - 1] || e.rank + '.') + '</span><span class="fn">' + escapeHtml(e.name) + (e.me ? ' <span class="slot-tag">du' + (e.hidden ? ', verborgen' : '') + '</span>' : '') +
            '</span><span class="fm">' + escapeHtml(mapName(e.map)) + '</span><b class="fk">' + this.fameKm(e) + '</b><span class="fg">' + this.fameMoney(e) + '</span>';
          const cell = el('span', 'fv');
          // fremdes Skigebiet ansehen
          if (!e.me && e.uid) { const v = btn('👀', () => this.view(e.uid, e.map, e.name), 'sec fame-view'); v.title = 'Skigebiet ansehen'; v.setAttribute('aria-label', 'Skigebiet von ' + e.name + ' ansehen'); cell.appendChild(v); }
          row.appendChild(cell);
          tbl.appendChild(row);
        };
        top.forEach((e) => addRow(e));
        // eigener Platz außerhalb der Top 50
        if (data.me) addRow(data.me, true);
        card.appendChild(tbl);
      }
      const opt = el('label', 'fame-opt');
      opt.innerHTML = '<input type="checkbox"' + (data.hidden ? '' : ' checked') + '> Mich in der Hall of Fame zeigen (andere können dann mein bestes Skigebiet ansehen)';
      opt.querySelector('input').onchange = async (ev) => {
        try { const r = await Cloud.api('PUT', '/fame', { hidden: !ev.target.checked }); if (r.status === 200) data.hidden = r.data.hidden; } catch (e) { /* offline */ }
      };
      card.appendChild(opt);
      // eigener Nickname: anzeigen und ändern (danach die Hall of Fame neu laden)
      const nk = el('p', 'muted small fame-nick', 'Du erscheinst als <b>' + escapeHtml(Cloud.user.nickname || '–') + '</b> · ');
      const ch = el('button', 'linkbtn', 'Nickname ändern');
      ch.onclick = async () => { await Cloud.nickDlg(true); this.fame(); };
      nk.appendChild(ch); card.appendChild(nk);
      const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; }, 'primary')); card.appendChild(row);
    };
    render();
  },
};

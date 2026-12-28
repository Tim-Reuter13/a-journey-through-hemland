# Neuland

Seefahrt in First Person: 1412 sucht Europa den Seeweg nach Westen und findet eine Welt voller Wunder und Flüche. three.js ohne Build-Schritt,
läuft als statische Seite. Der Ordner hängt an nichts außerhalb und kann unverändert in ein eigenes Repo umziehen
(nur der Link „Hemland“ auf dem Titel, `#t-heim`, zeigt nach oben und erscheint nur, wenn `hemland` im Pfad steht).

Erstes Kapitel: Abenteurer erschaffen → Anker lichten, Segel setzen, zur Insel steuern → am Steg anlegen → Hafenmeister → Hexenjäger im
Schwertkampf → Hexe Morwen anheuern → mit ihrem Wind zur Nebelbank.

## Bedienung ohne Oberfläche

Alles am Schiff wird angefasst: hinsehen, greifen (Maus halten / Finger), ziehen oder drehen. Griffe stehen in `schiff.js` (`griffe`): Rad, Fallleine,
Reffleine, Brassen, Ankerwinde und Bremse, Planke, Glocke, Kanonenturm (zwei Handräder, Ladehebel, Abzugsleine), Karte, Spiegel (= Aussehen ändern).
Nichts greift von allein: Kurz antippen macht einen ganzen Handgriff, den Finger ruhig drauf halten zieht oder kurbelt weiter. Wischen und Laufen über einen
Griff hinweg löst nie etwas aus. Rad und Geschütz sind Posten (`held.posten`): nur Antippen stellt einen hin, dann lenkt A/D bzw. der linke Daumen; S, Daumen
nach unten oder Antippen daneben lässt los; am Geschütz feuert Leertaste, Klick oder Tippen.
PC: WASD, Umschalt rennen, C ducken, E oder linke Maustaste greifen, R Schwert, M Karte, Esc oder P Pause.
Handy: linke Hälfte Stock, rechte Hälfte umsehen.
Kampf (`held.js`, `POSEN`): Klick bzw. Tippen schlägt, Halten holt weiter aus und trifft schwerer, F bzw. hochwischen sticht, rechte Maustaste bzw. Schildknopf deckt,
Leertaste mit Richtung bzw. seitlich wischen weicht aus. Keine Richtungswahl. Wer die Deckung im letzten Moment hebt (0,3 s), lässt den Gegner taumeln und kann sofort kontern. Alles kostet Kraft.
`src/anzeige.js` zeigt, solange man am Schiff etwas bedient, in einem Satz, was die Hand bewirkt (Anker, Segel, Ruder, Wind, Fahrt); dazu Kraft und Treffring im Kampf und das Pausemenü.
Schwimmen: über die Bordpforte springen (Leertaste oder antippen). Man schwimmt, wohin man schaut: nach unten schauen und vorwärts taucht, Leertaste steigt, C sinkt.
Die Luft reicht 50 s, mit dem Amulett aus der Truhe im Wrack 150 s. Zurück an Bord über die Leiter oder den Strand.

`src/hilfe.js` erklärt in der Welt, aber leise: Was vor einem liegt, bekommt einen dünnen Umriss, jeder Hinweis steht einmal rund 5 s und kommt nur wieder, wenn es
lange nicht weitergeht (`localStorage` `neuland-kann2`). Der Titel hat dafür den Schalter „Hinweise“ und mit „Auf der Insel starten“ einen Einstieg an Land.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/haupt.js` | Schleife, Eingabe, Licht, Wetter, Anlegen, Spielstand, Kapitelende, Prüfbrücke `window.NEULAND` |
| `src/meer.js`, `bau/meer.c` → `daten/meer.wasm` | Meer: Wellenspektrum per FFT in WebAssembly (3 Kaskaden), Schaum, Brechung, Spiegelung, Kielwasser; `hoehe(x,z)` für den Auftrieb |
| `src/himmel.js` | Himmel aus vier Himmelsfotos, die ineinander übergehen, tiefe Nordsonne, Sterne, Mond, Nordlicht, Tageslauf, Umgebungslicht |
| `src/bild.js` | Nachbearbeitung: zeitliche Kantenglättung, Belichtung, Leuchten, Dunst, Farbe, Umrisse |
| `src/foto.js`, `src/wald.js`, `werkzeug/` | Fotografierte Oberflächen, gescannte Dinge und Bäume; die Skripte, die sie aus den Originalen verkleinern |
| `src/boden.js` | Boden: gemalte Karte (Tritt, Schlamm, Stroh, Pflaster), siebzehn Bodenarten (sieben davon legt `werkzeug/boden.py` Stück für Stück aus: Nadeln, Laub, Moos, Sand, Tang, Heide, Geröll), Pfützen, lose Steine um die Kamera |
| `src/brand.js` | Brandung: eine Formel für Meer und Kies (Welle läuft hoch, Kies bleibt nass, trocknet langsam) |
| `src/dorf.js` | Fachwerk, Bretterwände, Kapelle, Scheune, Zäune, Gärten, Karren, Wäsche, Netze, Findlinge, Hühner |
| `src/anzeige.js` | Schiffsanzeige, Kampfanzeige, Pausemenü, Einstellungen |
| `src/hilfe.js` | Umrisse, Pfeile, Schilder und Wegspur in der Welt |
| `src/rumpf.js`, `src/schiff.js` | Rumpfform (JS und GLSL aus einer Funktion), Modell, Segeln, Griffe, Turm |
| `src/naesse.js`, `src/spur.js`, `src/bootwasser.js` | Wasser am Boot: Pfützen und nasses Deck (kleine Strömungsrechnung), Rumpfnässe, Kielspur mit Kelvin-Wellen als Karte des Meeres, Gischt, Brecher, Speigatten, Tropfen auf dem Auge |
| `src/nutzen.js`, `src/leben.js`, `src/requisit.js` | Dinge benutzen: Plätze, Möbel, Truhen, Angel, Würfel, Laute, Eimer, Besen, Schleifstein (Spieler und Leute); Tagesabläufe der Dorfleute; Requisiten in der Hand |
| `src/morwen.js` | Morwen an Bord: rund 20 Beschäftigungen nach Wetter, Uhrzeit und Seegang, Hilfe bei Leine, Winde, Rad und Kanone, Warnungen, Gespräche, Laune |
| `src/gestik.js` | Reden mit Händen: liest den Satz vorab, legt Gesten auf die betonten Wörter (Ausholen, Schlag, Halten, Zurück), eigener Stil je Figur, Ruhe- und Zuhörhaltungen, Silben für Stimme und Mund |
| `mensch/klinge.js` | Blut auf der Klinge als Strömungsrechnung (32×176 Zellen um Klinge und Griff): Treffer, Hohlkehle, Tropfen, Schleudern, Trocknen, Risse, Regen, Wischen, Parieren |
| `src/blutig.js` | Blutige Hände und Ärmel, Klinge ausschütteln und am Tuch oder am Umhang des Gefallenen abwischen, Reaktionen der Leute |
| `src/strahlen.js` | Lichtstrahlen im Raum: Schattenkarte entlang des Blickstrahls abgetastet (Wald, Segel, Luke, Fenster), Wolkenlöcher, Nebel nach Uhrzeit und Regen, Lampenhöfe, Rauch, Blitze, Staub im Strahl, Blendung |
| `src/segel.js` | Segeltuch als Stoff aus 399 Punkten (Winddruck je Stück, Böen, Killen, Mast und Wanten, Löcher, Nässe) und lose Taue; sein Zug bewegt das Schiff |
| `src/insel.js`, `src/bau.js`, `src/welt.js` | Insel (Form in `roh()`, Schären, Felsnadeln in `riffe()`), Hafen, Dorf, Lichtung; Bauteile und Stoffe; Wege und Welt für die Menschen |
| `src/leute.js`, `src/gewand.js` | Bewohner (`WER`), Kleidung (`GEWAND`), Tagesablauf (`ALLTAG`); Stoffhüllen spannen über den Körper statt zu kleben (`spanne`) |
| `src/editor.js` | Gesichtseditor: Vorlagen, 18 ziehbare Griffpunkte (gespiegelt), Augen folgen dem Zeiger, Mienen, Rückgängig; formt auch jeden Bewohner (gespeichert je Person) |
| `src/umhang.js` | Umhang als echtes Tuch: Massepunkte, Wind, Körper, Boden, Schiffsneigung |
| `mensch/optik.js` | Haut- und Augenoptik nach Humanoit (MIT, © 2026 Avetis Zakharyan and Humanoit contributors, Text in `daten/auge/`): Streutafel, Relief, Iris, Hornhaut, Tränenfilm |
| `src/held.js` | Spieler: Gehen (Kreis gegen Kisten und Rumpf, rutscht um Ecken), Greifen, Schwert und Scheide, Schwimmen und Tauchen, Übergang Schiff ↔ Land |
| `src/auftrag.js`, `src/karte.js` | Mission und Gespräche; gezeichnete Seekarte |
| `src/tiefe.js` | Unter Wasser: Trübung, Lichtnetz und Strahlen (Bildschritt `UNTER`), Tang, Seegras, Fische, Steinkreis, Wrack mit Truhe, Blasen, etwas Großes |
| `src/fische.js`, `src/fischform.js`, `werkzeug/fische.py` | Dorsch, Hering, Makrele, Lachs, Scholle: Körper aus Umrissen, Flossen mit Strahlen, gemalte Haut (`daten/fisch/`), Schwarmverhalten, Flucht, Schollen im Sand, springende Lachse |
| `src/nasswelt.js` | Leute und Wasser: Wellen und Spritzer von Füßen und Körpern, Bremsen im Tiefen, Auftrieb und Anspülen, Ertrinken, nasse Kleidung bis zur Wasserlinie (`uNs` in Grundhaltung), Tropfen, Trocknen, Blut im Wasser, Wasser auf der Linse. Das Blut selbst treibt im vierten Kanal der Wellensimulation in `meer.js` (`blut()`), die an Land und beim Schwimmen um den Blick liegt |
| `src/recht.js` | Folgen einer Tat: Zeugen, Flucht, Wache und Schmied, Ergeben und Haft, Ruf, Gräber, Verweigerung; Tote und Ruf stehen in `neuland-taten` |
| `src/schatten.js` | Zwei Sonnenkarten, beide unabhängig vom Blick: nah um den Spieler, fern für das ganze Dorf, weich überblendet |
| `src/natur.js`, `src/strandgut.js` | Kleine Pflanzen und Spülsaum rund um die Kamera (elf Arten, nah und fern verschieden fein, gezeichnet nur im Blickfeld über `Blick` in `foto.js`); Treibholz, Netze, Bootsgerippe, Walgerippe |
| `src/ton.js`, `src/wirkung.js` | Klang (Aufnahmen aus `daten/klang/`, Ersatz berechnet), Teilchen, Kanonenkugeln, Regen |
| `mensch/` | Die Menschen aus dem NPC-Labor (`public/kalle`) mit Anpassungen: Gelände, bewegtes Schiff (`zieh`), Spielersteuerung (`selbst`) |

Eine Physikwelt: Das Schiff steht darin fest bei x = 300 (`X0`), gezeichnet wird es über `schiff.bord` an seiner wirklichen Lage.
Wer an Bord ist, hängt an `schiff.bord`. `held.kameras()` liefert die Kamera in beiden Räumen.

## Laden und Veröffentlichen

Zuerst lädt nur, was Titelbild und Schiff brauchen; Insel und Leute kommen im Hintergrund (`landDa` in `haupt.js`). `sw.js` merkt sich die Spieldaten im Browser,
jede Datenadresse trägt eine Fassung (`?v=`). `index.html` lädt das gepackte `spiel.js`: **nach jeder Änderung in `src/` oder `mensch/` `python3 werkzeug/packen.py .` laufen lassen** (packt an Ort und Stelle), sonst bleibt das Spiel beim alten Stand.
An Land wird die Schattenkarte nur jedes zweite Bild gezeichnet.

## Prüfen

`python3 -m http.server`, dann `?test` (hält die Schleife an): `NEULAND.schritt(n)`, `NEULAND.bild(dt)`, `NEULAND.weiter({stand, stunde})` mit
`see | steg | suche | nachKampf | folgen | ende`. Weitere Schalter: `?touch`, `?low`, `?flott`, `?dpr=1`. Meer neu bauen: `bau/bau.sh` (clang mit wasm32).

## Herkunft

three.js r180 (MIT). Kopf und Mimik: USC ICT-FaceKit (MIT, `daten/ICT-FaceKit-LICENSE.txt`). Körper und Hautbilder: MakeHuman (CC0). Bewegungen: The data
used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Schaumbild aus dem
eigenen Projekt Falkengrat. Oberflächen, Möbel, Vorräte, Felsen, Bäume, Kauffahrer und Himmelsfotos: Poly Haven (CC0), verkleinert mit meshoptimizer (MIT).
Schiff, Häuser, Gelände, Kleidung und Meer sind für dieses Spiel gebaut.

Klang: Schritte, Holz, Metall, Hiebe, Stimmen, Wasser aus github.com/Robj1925/free-sfx-library (CC0, u. a. Kenney). Umgebung aus github.com/rafaelmardojai/blanket:
Vögel (kvgarlic, CC0), Schiff (Falcet, CC0), Wind (felix.blume, CC0), Feuer (ezwa, gemeinfrei),
**Brandung: Luftrum, CC BY** (freesound.org/people/Luftrum/sounds/48412), **Regen: alex36917, CC BY** (freesound.org/people/alex36917/sounds/524605, bearbeitet von Porrumentzio). Alle gekürzt und gemischt.

## Fifth pass (blood, cloth, hair, animals, waves)

- `werkzeug/packen.py <target>` copies the game and bundles the modules into `spiel.js`; the source keeps its import map.
- `src/tiere.js`: deer, gulls, ravens, butterflies, one draw call per kind, moved in the vertex shader.
- `mensch/zopf.js`: braids (free chains or fixed on the head); tied styles in `mensch/hair.js` use `band`, `wohin`, `schweif`.
- `src/gewand.js`: covered layers are not drawn (`deckung`), tears bring them back (`aufreissen`); arms and legs push skirts and cloaks.
- `anim.steh` lets a person stand still like on a turntable (character creator).
- The anchor winch works both ways. Spray at rocks and piles: `wirkung.kueste` with `hubBei` from `src/brand.js`.

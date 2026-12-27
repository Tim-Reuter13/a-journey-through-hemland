# Neuland

Seefahrt in First Person: 1412 sucht Europa den Seeweg nach Westen und findet eine Welt voller Wunder und Flüche. three.js ohne Build-Schritt,
läuft als statische Seite. Der Ordner hängt an nichts außerhalb und kann unverändert in ein eigenes Repo umziehen
(nur der Link „Hemland“ auf dem Titel, `#t-heim`, zeigt nach oben und erscheint nur, wenn `hemland` im Pfad steht).

Erstes Kapitel: Abenteurer erschaffen → Anker lichten, Segel setzen, zur Insel steuern → am Steg anlegen → Hafenmeister → Hexenjäger im
Schwertkampf → Hexe Morwen anheuern → mit ihrem Wind zur Nebelbank.

## Bedienung ohne Oberfläche

Alles am Schiff wird angefasst: hinsehen, greifen (Maus halten / Finger), ziehen oder drehen. Griffe stehen in `schiff.js` (`griffe`): Rad, Fallleine,
Reffleine, Brassen, Ankerwinde und Bremse, Planke, Glocke, Kanonenturm (zwei Handräder, Ladehebel, Abzugsleine), Karte, Spiegel (= Aussehen ändern).
Antippen macht einen ganzen Handgriff, Halten zieht oder kurbelt von selbst weiter, Ziehen geht schneller. Rad und Geschütz sind Posten (`held.posten`):
einmal greifen, dann lenkt A/D bzw. der linke Daumen, S oder Daumen nach unten lässt los; am Geschütz feuert Leertaste, Klick oder Tippen.
PC: WASD, Umschalt rennen, C ducken, E oder linke Maustaste greifen, R Schwert, links halten und ziehen führt die Klinge, kurzer Klick schlägt, rechts halten pariert, F sticht, M Karte.
Handy: linke Hälfte Stock, rechte Hälfte umsehen, Dinge direkt anfassen; mit gezogenem Schwert folgt die Klinge rechts dem Finger, ruhig halten = Parade, kurz tippen = Stich.

`src/hilfe.js` erklärt das in der Welt: Umrisse (weiß = greifbar, golden = nächster Schritt), Pfeile machen die Bewegung vor, Schilder hängen am Ding, eine
Spur auf dem Boden führt hin. Was man einmal gemacht hat, wird nicht mehr erklärt (`localStorage` `neuland-kann`).

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/haupt.js` | Schleife, Eingabe, Licht, Wetter, Anlegen, Spielstand, Kapitelende, Prüfbrücke `window.NEULAND` |
| `src/meer.js`, `bau/meer.c` → `daten/meer.wasm` | Meer: Wellenspektrum per FFT in WebAssembly (3 Kaskaden), Schaum, Brechung, Spiegelung, Kielwasser; `hoehe(x,z)` für den Auftrieb |
| `src/himmel.js` | Himmel aus vier Himmelsfotos, die ineinander übergehen, tiefe Nordsonne, Sterne, Mond, Nordlicht, Tageslauf, Umgebungslicht |
| `src/bild.js` | Nachbearbeitung: Belichtung, Leuchten, Dunst, Farbe, Umrisse |
| `src/foto.js`, `src/wald.js`, `werkzeug/` | Fotografierte Oberflächen, gescannte Dinge und Bäume; die Skripte, die sie aus den Originalen verkleinern |
| `src/hilfe.js` | Umrisse, Pfeile, Schilder und Wegspur in der Welt |
| `src/rumpf.js`, `src/schiff.js` | Rumpfform (JS und GLSL aus einer Funktion), Modell, Segeln, Griffe, Turm |
| `src/insel.js`, `src/bau.js`, `src/welt.js` | Insel, Hafen, Dorf, Lichtung; Bauteile und Stoffe; Wege und Welt für die Menschen |
| `src/leute.js`, `src/gewand.js` | Bewohner (`WER`), Kleidung (`GEWAND`), Tagesablauf (`ALLTAG`); Stoffhüllen spannen über den Körper statt zu kleben (`spanne`) |
| `src/held.js` | Spieler: Gehen, Greifen, Schwert, Schwimmen, Übergang Schiff ↔ Land |
| `src/auftrag.js`, `src/karte.js` | Mission und Gespräche; gezeichnete Seekarte |
| `src/ton.js`, `src/wirkung.js` | Klang (alles berechnet), Teilchen, Kanonenkugeln, Regen |
| `mensch/` | Die Menschen aus dem NPC-Labor (`public/kalle`) mit Anpassungen: Gelände, bewegtes Schiff (`zieh`), Spielersteuerung (`selbst`) |

Eine Physikwelt: Das Schiff steht darin fest bei x = 300 (`X0`), gezeichnet wird es über `schiff.bord` an seiner wirklichen Lage.
Wer an Bord ist, hängt an `schiff.bord`. `held.kameras()` liefert die Kamera in beiden Räumen.

## Prüfen

`python3 -m http.server`, dann `?test` (hält die Schleife an): `NEULAND.schritt(n)`, `NEULAND.bild(dt)`, `NEULAND.weiter({stand, stunde})` mit
`see | steg | suche | nachKampf | folgen | ende`. Weitere Schalter: `?touch`, `?low`, `?flott`, `?dpr=1`. Meer neu bauen: `bau/bau.sh` (clang mit wasm32).

## Herkunft

three.js r180 (MIT). Kopf und Mimik: USC ICT-FaceKit (MIT, `daten/ICT-FaceKit-LICENSE.txt`). Körper und Hautbilder: MakeHuman (CC0). Bewegungen: The data
used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Schaumbild aus dem
eigenen Projekt Falkengrat. Oberflächen, Möbel, Vorräte, Felsen, Bäume, Kauffahrer und Himmelsfotos: Poly Haven (CC0), verkleinert mit meshoptimizer (MIT).
Schiff, Häuser, Gelände, Kleidung, Meer und Klang sind für dieses Spiel gebaut.

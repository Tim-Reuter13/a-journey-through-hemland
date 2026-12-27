# Kalle – NPC-Labor

Ein Low-Poly-Mensch mit eigenem Kopf in three.js. Kein Build-Schritt, läuft als statische Seite (GitHub Pages).

| Datei | Aufgabe |
|---|---|
| `src/physics.js` | XPBD-Starrkörper-Solver: Gelenke mit Grenzen, Muskeln, Reibung, Kisten, Ball |
| `src/human.js` | Skelett, Ragdoll (16 Körper), prozedurales Mesh, Gesicht, Wund-Shader |
| `src/animator.js` | Wunschhaltung: Gang mit festen Füßen, IK, Atmung, Gewicht, Blick, Gesten |
| `src/npc.js` | Reflexe: Treffer, Taumeln, Fallen, Abfangen, Aufstehen, Bluten, Humpeln |
| `src/brain.js` | Bedürfnisse, Gefühle, Entscheidungen; Handlungen als abbrechbare Generatoren |
| `src/hair.js` | Haare: ~190 simulierte Führungssträhnen, 3000–5200 sichtbare Haare im Shader, Frisuren, Nässe, Wind |
| `src/senses.js` | Umgebung spüren: Wand streifen, vor Aufprall abstützen, an Kanten balancieren |
| `src/solid.js` | Feste Oberflächen von Körper, Welt und Dingen; Arme, Beine und Finger weichen ihnen aus |
| `src/parcours.js` | Hindernisparcours: Aufbau, eine Bewegungstechnik je Hindernis, Üben, Bestzeit |
| `src/damage.js` | Schadensmodell: Knochenbrüche, Organe, Kreislauf, Abtrennen (Mesh wird an der Ebene geteilt), Röntgenblick |
| `src/blood.js` | Blut: Tropfen, Flecken nach Aufprallwinkel, Läufer, Lachen, Trocknen |
| `src/sword.js` | Schwerter, Ständer, Griff, Klingenprüfung (trifft nur, wo die Klinge durchging) |
| `src/fence.js` | Fechten: Huten, Hiebe, Stich, Paraden, Nachschlag, Schwert aufheben, Duell, Aufgeben. Das Schwert folgt einer Bahn, die Hände halten sich daran fest |
| `src/fists.js` | Faustkampf: dreizehn Schläge, vier Tritte, acht Deckungsstile, Gesten, Lernen aus Wiederholungen, Stoßen, Auspendeln, Benommenheit und K. o. Treffer zählen nur bei echtem Kontakt |
| `src/dreck.js` | Ringen im Stehen (Kragen, Klammer, Schwitzkasten, Würgen) und schmutzige Tricks: Sand, Tiefschlag, Finger ins Auge, Beißen, Waffe vom Boden, Werfen, vorgetäuschtes Aufgeben |
| `src/ringen.js` | Bodenkampf: zwei Körper in einem gemeinsamen Rahmen, Griffe sind kraftbegrenzte Gelenke; Würgen, Schläge, Drehen, Robben zur Waffe, Abwerfen |
| `src/reflexe.js` | Unwillkürliches: Zucken, Trefferreflexe, Festkrallen, Adrenalin, Benommenheit, müde Arme, Husten, Spucken, Ausrutschen, Hören, Schmutz, Versöhnen |
| `src/echt.js` | Kampfgefühl: Klingenbindung, Knaufschlag, steckende Klinge, Entwaffnen, Fehlhieb, Antäuschen, Handwechsel, Atempause, Zögern, Schreckstarre, Anprall an Wände |
| `src/kopf.js` | Kampfverstand: Lage einschätzen, Taktik wählen, Schwachstellen und Bewusstlosigkeit ausnutzen, lernen was klappt, Rückzug, Duell-Ablauf; `grund` erscheint in der Anzeige |
| `src/ziele.js` | Empfindliche Stellen: Wert, freier Weg, Streuung, Wirkung je Stelle (Kinn, Schläfe, Leber, Solarplexus, Kehle …) |
| `src/gang.js` | Gangkurven aus echten Aufnahmen, Fourierreihen je Tempo |
| `src/bewegung.js` | Motion Matching: sucht im Alltag bis zu zehnmal je Sekunde den passenden Augenblick in echten Aufnahmen, blendet träge über, hält Füße fest |
| `daten/bewegung.bin` | Knapp 30 Minuten Aufnahmen (130 Clips: Alltag, Boxen, Tritte, Humpeln; 30 Bilder/s), gepackt auf 2 MB |
| `daten/aufstehen.bin` | Zehn Aufnahmen vom Aufstehen aus Bauch-, Rücken- und Seitenlage |
| `src/hiebdaten.js` | Echte Fausthiebe: Bahn der Faust, Ellbogen, Hüfte, Brust |
| `src/combat.js` | Reaktionen auf Verletzungen, Kampf ohne Waffe, Kriechen; gilt für Kalle und den Gegner |
| `src/world.js` | Szene, Gegenstände, Wegfindung |
| `src/main.js` | Kamera, Touch-Werkzeuge, Knöpfe, Hauptschleife |

POV: Knopf oben rechts wechselt zwischen außen, Kalle und Ralf (`setPov` in `main.js`); die Kamera folgt dem wirklichen Kopf, `uPov` blendet ihn aus.

Lokal: `python3 -m http.server` und `http://localhost:8000/` öffnen. `?test=1` hält die Schleife an, dann steuert `window.KALLE`
(`step()`, `draw(1, 1/60)`, `npc`, `brain`) die Simulation von Hand.

Gewicht: 78 kg, Segmentmassen nach de Leva. Locker hängende Arme sind freie Pendel, Muskeln spannen nur an, wenn sie etwas halten (`eff` in
`animator.js`). `drop(v)` lässt das Becken einfedern, `com` hält den Schwerpunkt über den Füßen, Drehen und Greifen haben Anlauf und Nachlauf.

Greifen: `GRIFF` in `animator.js` legt je Gegenstand Fingerspreizung und Daumenweg fest, `griffAbstand` die wirkliche Form; jedes Glied schließt bis zum Kontakt. Die Lage in der Hand steht in `itemPose` (`npc.js`).

Tempo: `wmax` je Körperteil (`animator.js`) und eine Bremse um die Längsachse (`physics.js`) verhindern ruckartiges Drehen.

Neue Handlung: Generator-Methode in `brain.js` schreiben, in `do()` eintragen, optional in `decide()` gewichten und in `main.js` einen Knopf geben.

three.js r180 liegt unter `vendor/` (MIT, siehe `vendor/THREE-LICENSE.txt`).

## Mehrere Personen, Verstand, Paar (seit 27.12.2026, 2. Runde)

- `ruf(id)` in `main.js` holt jemanden dazu (`WER`: feind = Ralf, feind2 = Viktor, mia, freund = Samuel). `sicht` ist die beobachtete Person;
  Karte, Bedürfnisse, Aktionen und Gefühle gelten für sie. Tipp auf den Namen wechselt. Jeder hat Sprechblase und Stimmlage (`sound.stimme(hoch)`).
- `verstand.js`: Erinnerungen (`merk`/`weiss`), Meinung über den Spieler (`du`, bleibt im localStorage), Ziele mit mehreren Schritten (`ZIELE`,
  `planen`), Gedanken (`denkt`) für die Karte. `decide()` in `brain.js` liefert nur noch die Grundbedürfnisse; ein Ziel mit höherem Wert übernimmt.
- `paar.js`: Gespräche (`REDEN`, `ZANK`; `dann` = was danach wirklich gemacht wird), Umarmen, Hand in Hand gehen, Bank, Tanzen, Verarzten,
  Sorge im Kampf, Dazwischengehen, Wachrütteln, Trauern.
- `gruppe.js`: Mannschaftskampf (`W.krieg`, `brain.dabei`): Zielwahl, Zange, Absprache (`dran`), Herunterreißen beim Ringen, Ende nach zweitem K.o.
- Gesten sind Aufnahmen (Art `x` in `bewegung.bin`, gebaut mit `tools/kalle-mocap/geste.py`): `bew.geste(name)` ganzer Körper, `bew.oben(name)` nur
  Arme, Rumpf und Kopf im Gehen.
- Leistung ohne Eingriff in die Auflösung (`dpr` ist fest): `daten/kern.wasm` rechnet Stoff, Haare und Mimik (`kern.js`, Quelle
  `tools/kalle-mensch/kern.c`, sonst JavaScript wie zuvor); `daten/lod.gz` = Körpernetz in ein Viertel und ein Zwölftel der Dreiecke aus denselben
  Punkten (`stufe()` nach Abstand, Schatten immer grob, `tools/kalle-mensch/lod.cpp`); Laub in Feldern von 5 m, Stämme ein Netz; Himmel und
  Boden zuletzt (`renderOrder`); Schattenfilter bricht ab, wenn Ecken und Mitte einig sind; 120-Hz-Handys zeichnen 60 Bilder.
- Rechenlast: `npc.spar` (Stoff, Haare, Mimik seltener), `NPC.arm` schaltet sich auf langsamen Geräten selbst ein, Schatten ab 3 Personen jedes 2. Bild.

## Wer bewegt ihn wann?

- **Aufnahmen, gesucht** (`bewegung.js`): stehen, gehen, drehen, rennen, bremsen, humpeln; traurig/müde, benommen, Bauchschmerz. Im Kampf Beinarbeit und Deckung von Boxern, passend zum vorderen Fuß.
- **Aufnahmen, am Stück** (`spiele`): Schläge und Tritte mit dem ganzen Körper; Faust oder Fuß wandert bis zum Treffmoment aufs Ziel. Bei Schwerthieben stammen Beine, Hüfte und Rumpf aus einem Schlag mit gleicher Gewichtsverlagerung, die Klinge folgt der eigenen Bahn. Aufstehen über `aufPose`.
- **Gerechnet** (`animator.standFrei`): Klettern, gezielte Schritte, starkes Taumeln, Ringen, Bodenkampf. Beim Wechsel klingt der Unterschied der Haltung weich ab (`Naht`).
- **Physik**: führt alles aus und übernimmt allein, sobald er fällt oder gezogen wird.

Bewegungsdaten: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
BVH-Umwandlung von Bruce Hahne (cgspeed), bezogen über github.com/una-dinosauria/cmu-mocap; beide geben die Daten ohne Einschränkung frei.
Die Skripte, die daraus `gang.js`, `hiebdaten.js` und `daten/bewegung.bin` (`mm.py`, vorher `punch2.py`) und `daten/aufstehen.bin` (`auf.py`) machen, liegen in `tools/kalle-mocap/` (Pfade oben in den Dateien anpassen).

## Aussehen (seit 27.12.2026)

Echte Scan- und Fotodaten, alle frei nutzbar:

- **Kopf, Gesichtszüge, 50 Gesichtsausdrücke, Zähne**: USC ICT-FaceKit, MIT (`daten/ICT-FaceKit-LICENSE.txt`). Statistisches Modell aus vielen Scans, keine einzelne echte Person.
- **Körper, Fotohäute, T-Shirt, Jeans, Stoffbilder**: MakeHuman, CC0 (Hautbilder und Kleidung über öffentliche Spiegel auf GitHub bezogen). Schuhe: eigenes Modell.

Dateien

- `daten/mensch2.gz` Netz (Kopf und Körper am Hals vernäht), Gewichte, Muskelanteile, Masken, 13 Körperformen, 28 Gesichtszüge, Mimik · `daten/kleider.gz` Shirt, Jeans, Schuhe für alle Körperformen · `daten/haut/*.webp` 17 Häute (m Mann, f Frau), werden einzeln nachgeladen · `daten/regler.json` Gesichtsregler. Gebaut mit `tools/kalle-mensch` im Hauptprojekt: `ict.py`, `reg.py` (MakeHuman-Kopf auf den Scan legen), `netz2.py`, `packen.py`, `back.py` (Häute), `kleider.py`, `regler.py`.
- `src/koerper.js` DNA → Form (`netz`), Mimik als Textur (`Mimik`), Haarwurzeln (`streuer`), Taps (`strahl`) · `src/haut.js` Haut-Shader auf der Fotohaut, Unterwäsche (immer an) · `src/gesicht.js` Augen, Wimpern, gezeichnete Brauen (`brauen`)
- `src/kleidung.js` Stoff: Punkte an kurzer Leine über der Haut (`mx`), Fäden dazwischen, `schneide` trennt Dreiecke entlang eines Schnitts, `trenne` mit abgetrennten Gliedern, `haengt` lässt lose Stücke fallen, `fluss` verteilt Blut und Wasser. Orte immer in der Bindepose.
- `src/rinnsal.js` Blut, das über die Haut nach unten läuft und unter Stoff aufgesogen wird
- `src/creator.js` Character Creator (Alter 20 bis 80), `LEUTE` sind die Vorlagen, gespeichert unter `kalle-mensch-<id>` im Browser
- `src/hair.js` Frisuren: `feld` gibt die Wuchsrichtung vom Wirbel aus, `karte` die Schädelform, Unterstränge laufen über `iS` zusammen
- `src/muskeln.js`, `src/licht.js`, `src/stoffe.js`, `src/natur.js` wie bisher

Geometrie nur über `human.neuIndex()` neu wählen: `geometry.userData.voll` hält immer das ganze Netz, `geometry.index` nur den sichtbaren Teil.

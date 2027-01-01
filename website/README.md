# imakio.de – Website

Startseite von Imakio mit Scroll-Story, automatisch drehendem 3D-Karussell und Kontakt. Reines HTML, CSS und JavaScript, ohne Build-Schritt und ohne externe Dienste (Schriften liegen in `fonts/`, keine Cookies).

## Inhalt

- `index.html`, `style.css`, `app.js` – die Startseite
- `impressum.html`, `datenschutz.html` – Rechtstexte, **markierte Stellen vor dem Hochladen ausfüllen**
- `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` – Browser- und Homescreen-Icons
- `fonts/` – Poppins und Lora (SIL Open Font License), selbst gehostet
- `logo/` – Logo und App-Icon in Schwarz und Weiß als SVG und PNG (nicht nötig für die Website)

## Marketing-Seiten und Blog

- `blog/vorlage.html` ist die Vorlage für jede Marketing-Seite (Anleitung, Vergleich, Kampagnen-Auswertung). Kopieren, umbenennen, Texte und Bilder ersetzen.
- Neue Beiträge in `blog/index.html` und – wenn sie auf die Startseite sollen – in `index.html` im Abschnitt `#blog` eintragen (Karten mit `class="post"`; die Klasse `ph` kennzeichnet Platzhalter und zeichnet den Rahmen gestrichelt).
- `fuer/*.html` sind die Zielgruppen-Seiten (Clipper, Streamer, Podcasts, Agenturen); Bereiche mit `class="ph-note"` sind Platzhalter für Beispiele und Zitate.
- Abschnitte auf der Startseite mit `data-placeholder` (Stimmen, Preise, Blog) sind bewusst noch Platzhalter.
- Partner-Logos: SVG oder PNG als `partner/content-hero.svg` bzw. `partner/adhletic.svg` ablegen – das Laufband zeigt sie automatisch (bis dahin die Namen).

## Hochladen bei IONOS

Alle Dateien und den Ordner `fonts/` in das Verzeichnis des Webspace laden, auf das imakio.de zeigt (Webspace-Explorer oder SFTP). Der Ordner `logo/` und diese README müssen nicht mit hoch.

## Automatisch veröffentlichen

Bei jeder Änderung in `website/` lädt die GitHub Action `.github/workflows/deploy-website.yml` die Dateien per SFTP auf den IONOS-Webspace. Dafür einmalig im Repo unter **Settings → Secrets and variables → Actions** vier Secrets anlegen: `IONOS_SFTP_HOST`, `IONOS_SFTP_USER`, `IONOS_SFTP_PASSWORD` und `IONOS_SFTP_PATH` (z. B. `/imakio`). Starten lässt sie sich auch per Hand unter **Actions → Website veröffentlichen → Run workflow**.

## Lokal ansehen

`index.html` im Browser öffnen, oder im Ordner `python3 -m http.server` ausführen und http://localhost:8000 aufrufen.


## Startseite (Traumwelt) – was wo liegt

- `index.html` – imakio allgemein: Story (Traum → Funke → Welt → Bauen → Live), Manifest, Reise-Zeitstrahl, Ideen-Funke, Ideen-Himmel, Ideen-Wand, ClipLab als Projekt 01, Blog, Kontakt.
- `cliplab/index.html` – alles zu ClipLab (Funktionen, Beispiel-Lauf, Für wen, Rechner, Preise, FAQ).
- `app.js` – die Bühne (Lichtpunkte, Sternbilder, Erdkugel zum Drehen). `fx.js` – alles andere an Bewegung. `i18n.js` – englische Texte der Startseite.
- **Ideen-Himmel:** Einträge stehen in `ideen.json` (`text`, optional `text_en`, `name`, `ort`). Nur freigegebene Ideen eintragen.
- **Plattform-Logos:** offizielle SVGs aus den Presse-Kits der Plattformen nach `platforms/` legen (`youtube.svg`, `twitch.svg`, `kick.svg`, `tiktok.svg`, `instagram.svg`) und in den Kacheln `.pf .mark` je ein `<img src="platforms/NAME.svg" alt="">` vor das `<em>` setzen – das Bild überdeckt dann den Buchstaben.
- **Himmel nach Uhrzeit:** `fx.js` setzt `body[data-sky]` auf `morning`, `day`, `evening` oder `night`; die Farben dazu stehen am Ende von `style.css`.

## Feinschliff Dezember 2026

- Grundfassung ist jetzt **Schwarz · Blau · Silber** (`data-theme="silber"` am `<body>`), auch auf der ClipLab-Seite.
- Handschrift-Notizen und treibende Wörter sind aus; im Atelier lassen sie sich wieder zuschalten.
- Der Atelier-Knopf ist für Besucher unsichtbar. Er erscheint über `imakio.de/?atelier=1` (wird im Browser gemerkt).
- **Plattform-Logos:** Logo-Dateien (PNG oder SVG) nach `website/platforms/` legen (`youtube.svg`, `twitch.svg`, `kick.svg`, `tiktok.svg`, `instagram.svg`) und die Namen in `platforms/logos.json` eintragen, z. B. `["youtube","tiktok"]`. Die Kacheln zeigen dann das Logo statt des Buchstabens – ohne weitere Änderung am HTML.

## Dezember II: kürzer, Abschnitt 08 neu, Lichtfaden

- Abschnitt „Der Weg einer Idee" ist entfallen; Abschnitt 08 zeigt sechs Kacheln auf einen Blick statt der langen Scroll-Strecke.
- Die Kacheln in 08 nutzen echte Bildschirmfotos aus `img/wege/` (ClipLab, Autopilot, Web-App, diese Website am Rechner und am Handy).
- **Eigene Fotos für „Träumen / Bauen / Teilen":** `img/traeumen.jpg`, `img/bauen.jpg`, `img/teilen.jpg` ablegen und in `img/fotos.json` eintragen, z. B. `["traeumen","bauen","teilen"]`.
- Lichtfaden am linken Rand (ab 1100 px Breite): Lichtpunkt wandert mit, Marken springen zu den Kapiteln.

## Dezember III/IV

- **Idee einreichen** öffnet einen Dialog (drei Felder); gesendet wird über WhatsApp oder das Mailprogramm des Besuchers, ohne Server.
- **Handy-Leiste** unten mit „Idee einreichen" und WhatsApp.
- **Ideen-Maschine** im Hero: ein getipptes Wort wird von den Lichtpunkten geschrieben; Wörter wie Rakete, Herz, Welt, Flieger, Würfel, Idee rufen die passende Figur (`KEY` in `app.js`).
- **Auftakt:** einmal je Besuch zeichnet sich das Logo (Inline-Skript direkt nach `<body>`).
- **Kapitelzahl** blendet groß hinter den Abschnitten 06 bis 11 auf.

## Dezember V: Aufbau nach Vorbild (scarelo.io, crayo.ai, adlethic.com)

- Abschnitt 06: Kontrast „Die Schublade → Die Werkstatt".
- Abschnitt 08: 30-Sekunden-Check (zwei Fragen, Ergebnis füllt das Ideen-Formular vor).
- Abschnitt 10: Fragen & Antworten statt der drei „Demnächst"-Beiträge (Blog bleibt im Menü).
- Abschnitt 11: drei Schritte „Was nach dem Einreichen passiert".

## 3D-Landschaft im Hero (`landscape.js`)

- WebGL2 ohne Bibliothek und ohne Bilddateien: Gelände, Schatten, Wasser, Himmel und Stadt werden auf der Grafikkarte berechnet. Die Kamera folgt dem Scrollen (`KEY`: Höhe, Neigung, Weg je Kapitel).
- Kapitel: Winternacht am Bergsee → Frühlingsmorgen → Sommertag über den Gipfeln → Herbstabend → am Ufer wächst eine Stadt mit Containerhafen, Jachthafen und Hängebrücke → Stadt bei Nacht, der Mond dahinter.
- Jahreszeiten: Tabelle `YEAR` in `landscape.js` (Scrollstand, Schneegrenze, Wiesenfarbe, Laubfarbe, Kahlheit, Blüte, Tageslicht, Abendrot, Sonnenstand). Boote: Liste `MOVE`.
- Farben kommen aus `--acc` und `--bg` der Farbwelt. Helle Farbwelten zeigen den bisherigen Hintergrund.
- Auflösung passt sich der gemessenen Rechenzeit an; bei zu schwacher Grafik oder ohne WebGL2 erscheint der bisherige Hintergrund. „Bewegung reduzieren" zeigt Standbilder je Scrollstand.
- Schalter im Atelier: „3D-Landschaft im Hero". Zum Testen: `?scape=1` erzwingt sie, `?scape=0` schaltet sie aus.
- Tempo: Scrollweg je Kapitel in `style.css` (`body.scape .story`), Kameraträgheit (`dt * 1.9`) und Eigenbewegung (`dt * 0.62`) in `landscape.js`.
- Farbstärke der hellen Jahreszeiten: `uGrade` in `landscape.js` (0 = einfarbig blau, 1 = volle Farbe, aktuell 0,07). Verkehr auf der Brücke und Boote: Geschwindigkeiten im Abschnitt „Verkehr" bzw. `MOVE`.
- Stadt: Straßenraster 0,36 × 0,40; Wahrzeichen über `land(...)`, Höhenverteilung über `core` (Downtown, Midtown, Gegenufer).
- Wal und Delfine: Sequenz einmal je Durchlauf (`seaStart` in `landscape.js`; nach Neuladen oder Rückkehr ganz nach oben wieder bereit), startet, sobald beim Scrollen der See im Frühling erreicht ist (Scrollstand 0,5 bis 1,5), und dauert rund 7 Sekunden. Währenddessen tritt die Überschrift zurück (`body.sea`).

## Durchgehende Welt (26.12.2026)

- Die 3D-Landschaft steht nach dem Hero fest hinter der ganzen Seite (weich, gedimmt). Der Blick bleibt auf der Stadt; die Kamera steigt über die ganze Seite nur langsam auf und endet im Sonnenaufgang (`KEY` ab Eintrag 5). Der Hintergrund folgt dem Scrollen träge (`dt * 0.7`).
- Scrollweg: Hero 400vh (Handy 350vh), engere Abschnittsabstände; am Handy Ideen-Karten zum Wischen und kleine Wege-Kacheln als Zeilen.
- Weichheit und Abdunklung: `uSoft` / `uDim` in `landscape.js`. Karten sind halbtransparent, Trennlinien sind feine Bergsilhouetten (`.ridge`).
- Stand davor: Zweig `stand-2026-12-25` (Commit 04a4be1). Zurück dorthin: Inhalt von `website/` aus diesem Zweig wiederherstellen.

## Film statt Scrollstrecke, Einzelheiten per Klick (26.12.2026)

- Der Hero ist einen Bildschirm hoch. Die Geschichte (Traum → Live) läuft von selbst ab (`imakioFilm` in `app.js`, Tempo `speed`); die Kapitelleiste springt zu einem Kapitel und startet von dort. Wer scrollt, ist sofort im Inhalt; der Hintergrund spult dabei bis zur Stadt vor (`progress()` in `landscape.js`).
- Kacheln in „Was wir bauen" und die Karten „Träumen / Bauen / Teilen" öffnen beim Anklicken ein Fenster mit Einzelheiten. Texte: `INFO` in `fx.js` (deutsch und englisch).
- Plattform-Logos (27.12.2026): YouTube, Twitch, TikTok, Instagram als PNG eingebunden (`platforms/logos.json` nennt Dateinamen mit Endung). `facebook.png` liegt bereit, hat aber noch keine Kachel.
- Startseite (27.12.2026): Abschnitt 09 erklärt ClipLab nicht mehr, sondern verweist nur noch auf cliplab.imakio.de (dort erklärt die Gäste-Startseite /willkommen alles) und auf die Projektseite `cliplab/`. Schritte, Bildwechsel und Plattform-Fluss stehen nur noch auf `cliplab/`. Kick wird auf der Website nicht mehr genannt.
- „Was wir bauen“ (27.12.2026): vier Wege (Automatisierung, Web-Apps, Mobile Apps, Websites) als gezeichnete Kacheln – Inline-SVG in `index.html`, Farben und Bewegung unter `.wpic.art` in `style.css` – plus die breite Einladung „Deine Idee“. Keine ClipLab-Bilder mehr in diesem Abschnitt; ClipLab steht nur in Abschnitt 09. Die Bilder in `img/wege/` werden nicht mehr verwendet.

## ClipLab-Aufnahme und Beispiel-Clips (31.12.2026)

- `media/cliplab-demo.mp4` (Bildschirmaufnahme) und `media/clip-1…3.mp4`: gezeichnete Szenen, geschnitten mit dem ClipLab-Renderer. Keine echten Streamer. Gleiche Dateien in `public/media/` für cliplab.imakio.de.
- Ersetzen: Datei gleichen Namens ablegen (mp4, H.264, dazu das jpg als Standbild). `video[data-auto]` spielt nur im sichtbaren Bereich (`nav.js`).
- Posten und Autopilot sind in ClipLab abgeschaltet, die Texte auf `cliplab/` und `fuer/` nennen deshalb nur noch Laden.
- Fotos (KI, aus Canva): `img/foto-werkstatt.jpg` (Startseite), `foto-streamer/podcast/clipping.jpg` (Für-Seiten). Noch offen: `img/traeumen.jpg`, `img/teilen.jpg`.

## Stand 31.12.2026 – Aufbau und räumliche Grafiken
- Sicherung davor: Branch `stand-2026-12-31` (zurück mit `git checkout stand-2026-12-31 -- website`).
- Reihenfolge der Startseite: Film → Partner → 06 Idee → 07 Was wir bauen → 08 Projekt ClipLab → 09 Ideen-Funke → 10 Fragen → 11 Kontakt. Der „Ideen-Himmel“ ist entfallen (gleicher Inhalt wie der Ideen-Funke).
- Räumliche Grafiken (Träumen, Bauen, Teilen und die vier Wege) sind reines CSS-3D: Markup in `index.html` (`.iso`, Klassen mit `x-`), Form und Bewegung in `style.css` unter „Räumliche Grafiken“. Maße in em (1em = 1 % der kürzeren Bildfeldkante), Ebenenabstand über `--z`, Spreizung über `--k`. `fx.js` setzt `--mx`/`--my` beim Überfahren, damit sich die Grafik leicht mitdreht.
- Fußzeile: Werkstatt, Projekte, Kontakt, Rechtliches – ClipLab nur noch als ein Projekt.
- Tiefenmodell (31.12.2026): Die Abschnitte der Startseite sind Ebenen im Raum. Beim Scrollen kommt jeder Abschnitt aus der Tiefe, steht beim Lesen ruhig und zieht dann an der Kamera vorbei; die Seitenlänge ändert sich nicht. Steuerung in `fx.js` unter „Tiefenmodell“ (`DEPTH.far`, `DEPTH.near`, `DEPTH.cam`), am Handy mit halbem Weg. `?tiefe=0` schaltet es zum Vergleich ab; bei „Bewegung reduzieren“ ist es aus.
- Der Funke (31.12.2026): Wal und Delfine sind entfernt. An ihrer Stelle fällt im Film einmal je Durchlauf ein Lichtpunkt aus dem Himmel in den See, steigt als leuchtender Einfall wieder auf und zieht flussabwärts voraus – dorthin, wo später die Stadt entsteht. Ablauf in `landscape.js` (`seaStart`, Zeiten `T1`, `T2`, `T3`; Programm `comet` für Kern, Schein und Schweif; das Funkenlicht `uSpark` beleuchtet Wasser und Ufer). Test: `imakioScape.shot(p, t, sekunden)` mit `?scape=1`.
- Film-Tempo (31.12.2026): Die Fahrt läuft schneller als der Text. `FAST` in `landscape.js` gibt an, nach welchem Anteil der Kapitelzeit die Etappe angekommen ist (0.58 = gut 1,7-mal so schnell); die Kapiteltexte behalten ihre Dauer (`imakioFilm.speed` in `app.js`). Die Fahrt hinter der Seite wird auf die Zahl der Abschnitte umgerechnet und endet immer im Sonnenaufgang.

## Entwurf „Baukasten“ (01.01.2027) – `entwurf/`
- Gestaltungsvorschlag unter imakio.de/entwurf/, nirgends verlinkt und für Suchmaschinen gesperrt. Die Startseite ist davon unberührt.
- Dunkle Bühne mit echtem 3D (three.js): 64 Bausteine werden beim Scrollen vom Würfel zur Wolke (sammeln), zur sortierten Wand (sortieren) und zur Skyline (bauen), am Ende geht das Licht an. Ziehen dreht das Objekt, der Zeiger schiebt Steine zur Seite, ein Klick schickt eine Welle hindurch.
- Darunter ein Kartenhaus mit echter Physik (cannon-es): Berühren lässt es einstürzen, „Wieder aufbauen“ setzt es zurück.
- Quelle: `entwurf/src/main.js`. Bauen: in einem Ordner mit `npm i three@0.170 cannon-es esbuild` und dann `npx esbuild main.js --bundle --minify --format=iife --target=es2020 --outfile=app.js`.

## Kartenhaus und kürzerer Film (01.01.2027)
- **Kartenhaus** im Abschnitt „Ideen-Funke“ (`#funke`): echtes 3D mit Physik (three.js + cannon-es), Quelle `entwurf/src/karten.js`, Paket `karten.js` (rund 150 KB übertragen). `fx.js` lädt es erst, wenn der Abschnitt näher kommt. Berühren lässt es einstürzen, „Wieder aufbauen“ oder „Neuer Funke“ stellt es wieder hin. Ohne WebGL bleibt der Abschnitt wie vorher.
  Neu bauen: in einem Ordner mit `npm i three@0.170 cannon-es esbuild` → `npx esbuild karten.js --bundle --minify --format=iife --target=es2020 --outfile=website/karten.js`.
- **Film im Hero**: rund 15 statt 30 Sekunden (`speed: 0.27` in `app.js`). Die Kamera fährt durchgehend (monotone Spline in `landscape.js`, `TAN`/`at`) statt an jedem Kapitel zu halten; die Auflösung passt sich früher an (Ziel unter 10 ms je Bild).
- Nachtrag 01.01.2027 mittags: **Schwarz-Look** der Landschaft (Nachbearbeitung im `post`-Shader: Schatten und Mitteltöne sinken ab, Lichter bleiben; stärkere Randabdunklung). **Film**: die Kamera eilt dem Text voraus (`LEAD = 1.7` in `warp`) und läuft weich aus; die Texte behalten ihr Tempo. **Kartenhaus** stellt sich nach dem Einsturz von selbst wieder auf (kein Knopf mehr), dazu Lichtkegel und Bodenschein (`.kh::before`).
- Nachtrag 01.01.2027 nachmittags: **Kurzfilm** – Berge, dann in einem Zug in die Stadt. Kamerafahrt rund 7 Sekunden (`CAM = 2.3` in `warp`, `landscape.js`), Texte rund 12 Sekunden (`speed: 0.33` in `app.js`); die Funken-Sequenz ist im Film abgeschaltet (`SPARK = false`).
- Nachtrag 01.01.2027, 15:50: **direkter Übergang** im Film – Berge, kurze Abblende, Stadt (`CUT`, `END`, `dip` in `landscape.js`); der Weg durchs Tal entfällt. Bild-Teil rund 4,5 Sekunden.
- Nachtrag 01.01.2027, 16:45: **Zeitreise mit Zug** – die Kamera fährt in rund 9 Sekunden von den Bergen in die Stadt (`CAM = 3.0`), Jahres- und Tageszeiten laufen durch. Am rechten Ufer steht ein Viadukt mit Laternen (Kennung −3 im `prop`-Programm), darauf fährt ein beleuchteter Zug (Kennung −4, Lage `trainZ(p)` → `uTrain`): er überholt die Kamera, zieht voraus und läuft am Bahnsteig vor der Stadt aus. Der direkte Schnitt (Abblende) ist wieder entfernt.

# Organisationsstrukturen Quiz

Eine vollständige, browserbasierte Quiz-Anwendung für Microsoft Word-Dokumente (.docx) mit mehr als 300 Single-Choice-Fragen. Die Anwendung läuft vollständig im Browser ohne Backend oder Datenbank und ist für GitHub Pages optimiert.

## Funktionen

- **Automatisches Parsen** von .docx-Dateien mit Mammoth.js
- **Erkennung von Übungen** (Übung 1, Übung 2, Fallstudie Japan, etc.)
- **Erkennung der richtigen Antwort** durch Fettdruck (egal ob nur Buchstabe oder ganzer Text)
- **Validierung** des Dokuments mit aussagekräftigen Fehlermeldungen
- **Dashboard** mit Übersicht, Fortschritt und Statistiken
- **Quiz-Modi**: Einzelne Übung, alle Fragen, zufällige Auswahl, nur falsch beantwortete, nur markierte
- **Unabhängige Misch-Optionen**: Fragenreihenfolge und/oder Antwortreihenfolge mischen
- **Pause & Resume**: Automatische Speicherung nach jeder Antwort, Wiederaufnahme nach Browser-Neustart
- **Sofort-Feedback** mit grün/rot Markierung der Antworten
- **Navigation**: Vor/Zurück, Überspringen, Zu Frage springen, Fragen-Grid
- **Ergebnisse**: Note, Zeit, Serien, Kreis- und Balkendiagramme (Canvas)
- **Review-Modus**: Alle Antworten mit Filter (Alle/Nur Falsch/Nur Übersprungen)
- **Fragenkatalog**: Suche, Filter, Lesezeichen, **manuelle Korrektur der richtigen Antwort**
- **Langzeitstatistiken**: Quiz-Historie, häufigste Fehler, Verlaufsdiagramm
- **Export/Import**: CSV und JSON
- **Dark Mode**, Vollbild, Tastatur-Navigation, Konfetti (>90%)
- **Responsive Design** für Desktop, Tablet und Mobile

## Installation & Nutzung

### Lokal öffnen
1. Alle Dateien in einen Ordner entpacken.
2. `index.html` im Browser öffnen.

### Auf GitHub Pages veröffentlichen
1. Ein neues Repository auf GitHub erstellen.
2. Alle Dateien (`index.html`, `style.css`, `*.js`, `README.md`) in das Repository pushen.
3. Unter **Settings → Pages** den Branch `main` und Ordner `/ (root)` auswählen.
4. Die Website ist nach wenigen Sekunden unter `https://DEINNAME.github.io/REPO-NAME` erreichbar.

### Quiz starten
1. Auf der Seite die Word-Datei (z. B. *Organisation Fragen alle Übung.docx*) auswählen.
2. Das Dashboard zeigt die Anzahl der Fragen und Übungen.
3. Modus wählen (alle Fragen, einzelne Übung, zufällig, etc.) und **Quiz starten**.

## Word-Dokument-Format

Die Anwendung erwartet folgende Struktur:

```
Flashcards: Organisationsstrukturen: Übung 1

Frage 1: Was ist eine Organisation laut allgemeiner Definition?
- a) Eine Ansammlung von Regeln
- b) Ein System für persönliche Ziele
- **c)** Ein Ressourcenpool
- d) Ein Kommunikationssystem

Frage 2: ...
...

Übung 4
1. Welche Organisationsform ist typisch für niedrige Mechanisierung?
a) Fließfertigung
**b)** Werkstattfertigung
c) Massenfertigung
d) Linienfertigung

...

MC FRAGEN
(Ab hier wird nichts mehr importiert)
```

- **Übungen** werden anhand von Schlüsselwörtern wie "Übung", "ÜBUNG" oder "Fallstudie" erkannt.
- **Fragen** beginnen mit `Frage X:`, `X. Frage:` oder `X.` (bei Übung 4).
- **Antworten** beginnen mit `a)`, `b)`, `c)`, `d)` (ggf. mit Aufzählungszeichen).
- Die **richtige Antwort** muss **fett** formatiert sein.
- Der Bereich **MC FRAGEN** am Ende wird automatisch ausgeschlossen.

## Projektstruktur

```
quiz-app/
├── index.html        # Hauptseite mit allen Screens
├── style.css         # Stylesheet (Light/Dark Mode, responsive)
├── parser.js         # DocxParser: Mammoth.js-Integration & Fragen-Extraktion
├── storage.js        # StorageManager: LocalStorage-Wrapper
├── statistics.js     # StatsManager: Statistikberechnung & Canvas-Charts
├── script.js         # App: Hauptlogik, UI-Controller, Event-Handling
└── README.md         # Dokumentation
```

## Tastatur-Shortcuts

| Taste | Aktion |
|-------|--------|
| `1`–`4` | Antwort 1–4 wählen |
| `Enter`, `→`, `Leertaste` | Nächste Frage |
| `←` | Vorherige Frage |
| `S` | Frage überspringen |
| `J` | Zu Frage springen |
| `F` | Vollbild umschalten |
| `D` / `T` | Dark Mode umschalten |
| `Esc` | Modal schließen |

## Anpassungen

- **Akzentfarbe**: In `style.css` die Variable `--accent` ändern.
- **Schwellenwert für Konfetti**: In `script.js` unter `renderResults` den Wert `> 90` anpassen.
- **Auto-Weiter Zeit**: In `handleAnswer` den Timeout-Wert `2000` (ms) ändern.

## Browser-Kompatibilität

- Chrome / Edge (empfohlen)
- Firefox
- Safari
- Mobile Browser (iOS Safari, Chrome Android)

## Hinweise

- Alle Daten werden **lokal im Browser** gespeichert (LocalStorage).
- Beim Löschen des Browser-Speichers gehen Fortschritt und Statistiken verloren – daher empfohlen, regelmäßig ein **JSON-Backup** über die Statistik-Seite zu exportieren.
- Falls eine Frage im Dokument falsch markiert ist, kann im **Fragenkatalog** die richtige Antwort manuell korrigiert werden.

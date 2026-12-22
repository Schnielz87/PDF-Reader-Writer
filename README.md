# PDF Reader & Writer

Kostenloser, lokal im Browser laufender PDF-Editor. Die App verarbeitet Dokumente im Browser und sendet sie im normalen Betrieb an keinen Server. Sie benötigt keine Adobe-Lizenz.

## Start

Node.js 22.12 oder neuer installieren. Im Projektordner ausführen:

```bash
npm ci
npm run dev
```

Die im Terminal angezeigte lokale Adresse im Browser öffnen. Für einen Produktionsbuild `npm run build` verwenden. Die Dateien in `dist/` können über einen statischen Webserver bereitgestellt werden. `npm run preview` startet eine lokale Vorschau.

## Bedienung

- PDFs in das Fenster ziehen oder „PDF öffnen“ wählen. Weitere PDFs werden über „PDF hinzufügen“ angehängt.
- Mit „Text“ Inhalt, Größe und Farbe einstellen und auf die Seite klicken. Unter „Auswählen“ lassen sich eingefügte Elemente verschieben und über die Eigenschaften ändern.
- „Unterschrift“ öffnet ein Zeichenfeld. Alternativ ein PNG- oder JPEG-Bild wählen, übernehmen und auf der Seite platzieren.
- „Zeichnen“ erlaubt Freihandmarkierungen. Seiten lassen sich drehen, entfernen und in der Seitenliste per Drag-and-drop umsortieren.
- Bei unterstützten PDF-Formularen erscheinen die Felder rechts. Änderungen werden beim Export in die Seite eingebettet.
- „PDF speichern“ lädt eine neue Datei herunter. Das Original bleibt unverändert. Strg+Z macht Seiten- und Annotationsänderungen rückgängig, Strg+S speichert.

## Grenzen

Die App ergänzt Text und Zeichnungen als neue PDF-Inhalte. Vorhandener Fließtext kann nicht wie in einer Textverarbeitung umbrochen oder direkt ersetzt werden. Formulare werden beim Export abgeflacht und sind danach nicht mehr interaktiv. Bereits vorhandene digitale Signaturen können beim Neuschreiben ungültig werden. Die eingefügte Unterschrift ist ein Bild und keine qualifizierte elektronische Signatur. Passwortgeschützte PDFs und OCR werden derzeit nicht unterstützt. Das Überdecken von Text ist keine sichere Schwärzung.

## Technik

PDF.js rendert die Seiten, pdf-lib schreibt das Ergebnis. Vite bündelt die App und den PDF.js-Worker. Die Anwendung benötigt nach dem Laden keine externe PDF-API. Bei ungewöhnlichen oder sehr großen PDFs kann die Verarbeitung viel Arbeitsspeicher benötigen.

## Prüfung

```bash
npm test
npm run build
```

## Windows-EXE

Die portable 64-Bit-EXE startet per Doppelklick in einem eigenen Fenster. Node.js wird auf dem Zielrechner nicht benötigt. Der Build ist unsigniert, weshalb Windows eine SmartScreen-Warnung anzeigen kann.

Unter [GitHub Actions](https://github.com/Schnielz87/PDF-Reader-Writer/actions/workflows/windows.yml) den neuesten erfolgreichen Lauf öffnen und unter **Artifacts** das Paket **PDF-Reader-Writer-Windows-x64** herunterladen. ZIP entpacken und die EXE starten. Artefakte sind 30 Tage verfügbar. Der Workflow kann über **Run workflow** erneut gestartet werden.

Für einen eigenen Windows-Build mit Node.js 24: `npm ci` und `npm run dist:win`. Die EXE liegt anschließend unter `release/`.

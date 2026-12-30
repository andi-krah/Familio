# Familio 1.9

Nach der Veröffentlichung auf GitHub Pages die App mit Internetverbindung laden, alle Familio-Fenster schließen und erneut öffnen. Unter Einstellungen steht die Version 1.9. Für das Update von 1.8 sind keine Änderungen an Supabase, Siri oder den Edge Functions erforderlich.

## Beleg vom Start aus scannen

Auf **+ → Beleg scannen** tippen. Anschließend **Foto aufnehmen** oder **Foto auswählen** wählen. Wie bei der bisherigen Bonerkennung lassen sich Datum, Betrag und Artikel vor dem Speichern korrigieren. Der neue Eintrag ist für Konten mit Planungsrechten verfügbar, auch wenn die Finanzkarte auf der Startseite ausgeblendet ist.

## Finanzberichte als PDF

- **Finanzen → Monatsabrechnung als PDF** verwendet den angezeigten Monat. Enthalten sind Einnahmen, Ausgaben, Rücklagen, Saldo, Kategorien und einzelne Buchungen.
- **Finanzen → Jahresübersicht & Finanzentwicklung → Bericht als PDF** übernimmt das angezeigte Kalenderjahr oder den gewählten Zeitraum von 3, 6 oder 12 Monaten. Die Übersicht enthält die Monatswerte und die Ausgaben je Kategorie.

Die Berichte verwenden die gemeinsame Haushaltskasse einschließlich geplanter Buchungen. Aufgeteilte Bons zählen bei den Kategorien anteilig und bei den Buchungen einmal. Umbuchungen zwischen Konten, Belegfotos und persönliche Einträge sind nicht enthalten. Die PDF wird in der aktuellen App-Sprache auf dem Gerät erzeugt. Zum Laden der Bibliothek und der Schrift kann Internet nötig sein.

**PDF herunterladen** speichert die Datei über den Browser. Unterstützt das Gerät die Dateifreigabe, erscheint auch **PDF teilen**. Auf dem iPhone dort **In Dateien sichern** wählen. Die Datei enthält Finanzdaten und ist nicht passwortgeschützt.

## Startseite gestalten

Unter **Einstellungen → Startseite anpassen** eine Akzentfarbe wählen, die Begrüßung ein- oder ausblenden und den Abstand zwischen Bereichen ändern. Die Darstellung passt sich weiterhin automatisch dem hellen oder dunklen Systemmodus an. Die Auswahl wird für dieses Konto auf dem aktuellen Gerät gespeichert. Das Zurücksetzen der Startseite setzt auch Reihenfolge und Sichtbarkeit zurück.

## Technische Hinweise

Die PDF-Erstellung nutzt lokale Kopien von jsPDF 4.2.1 und DejaVu Sans. Die Lizenztexte liegen im Ordner pdf. Für den Browser-Test tests/upgrade19.py werden Chromium, Playwright und PyMuPDF benötigt.

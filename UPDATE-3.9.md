# Familio 3.9 – Babyplaner und Familienreisen

## 1. Supabase vor dem Merge aktualisieren

Voraussetzung ist Familio 3.8.1 mit den bisherigen Datenbankupdates. Öffne im Entwicklungsbranch die Datei [supabase-3.9.sql](./supabase-3.9.sql) über **Raw**. Auf dem iPhone kannst du den Text in Safari gedrückt halten, „Alles auswählen“ und „Kopieren“ wählen.

1. Öffne in Supabase das Projekt **Familio → SQL Editor → New query**.
2. Füge die gesamte Datei von der ersten Kommentarzeile bis einschließlich `commit;` ein. Tippe auf **Run**.
3. Bei **Success. No rows returned** kannst du mit Schritt 2 fortfahren. Bei einer Fehlermeldung warte mit dem Merge und prüfe die Meldung sowie die früheren Migrationen.

Das Skript kann erneut ausgeführt werden. Es ergänzt drei Tabellen mit Zugriffsregeln für Beikost, Reisen und Reiseeinträge. Vorhandene Nutzerdaten bleiben unverändert. Es werden keine neuen Schlüssel oder Edge Functions benötigt.

## 2. App aktualisieren

Nach erfolgreichem SQL-Update den Pull Request prüfen und in main übernehmen. Warte, bis die neue Website veröffentlicht ist. Schließe Familio auf dem iPhone vollständig und öffne es mit Internetverbindung erneut. Prüfe unter **Einstellungen → Daten & Verbindungen** die Version 3.9. Falls noch die vorige Version erscheint, lade die Seite erneut. Die App muss nicht gelöscht werden.

## 3. Babyplaner ausprobieren

- **Baby → Babyalbum → Erinnerungsbuch** zeigt Albumfotos und Meilensteine automatisch in Kapiteln. Mit den Pfeilen wechselst du den Lebensmonat. Die bisherige PDF-Ausgabe bleibt separat verfügbar.
- **Baby → Babyalbum → Fotokalender** zeigt alle begonnenen Lebensmonate. Tippe auf eine Monatsfläche für das Kapitel oder auf **Foto hinzufügen**. Das Datum ist auf den Monatsanfang voreingestellt. Ändere es bei Bedarf auf den Aufnahmetag. Bei Geburt am 3. Juli reicht der erste Lebensmonat vom 3. Juli bis zum 2. August.
- **Baby → Beikost → Beikostplan** öffnet die Planung. Wähle ein Datum und ein Lebensmittel. Ab dem geplanten Tag kannst du mit **Erfassen** einen Eintrag vorbereiten und speichern. Die Übersicht fasst bereits probierte Lebensmittel zusammen. Entfernst du eine Planung, bleibt das Protokoll erhalten. Es gelten die bestehenden Elternfreigaben.
- **Baby → Schlaf** zeigt die Schlafzeiten des ausgewählten Tages als Balken. Schlaf über Mitternacht wird nach Berliner Zeit auf beide Tage verteilt.
- **Baby → Baby-Dashboard anpassen** öffnet die Auswahl für die Startansicht des Babyplaners. Setze Haken und sortiere die Bereiche mit den Pfeilen. Die Auswahl gilt pro Konto auf diesem Gerät. Über **Einstellungen → Personalisierung → Baby-Dashboard** kannst du ausgeblendete Bereiche wieder einblenden. Die einzelnen Kacheln steuerst du weiterhin unter **Baby-Menü**.

## 4. Gemeinsam eine Reise planen

Öffne **Mehr → Urlaubsplaner → Familienreisen → Reise anlegen**. Gib Ziel, Zeitraum und Budget in Euro ein. Wähle die Reise aus, ergänze die Packliste und trage Reisekosten ein. Prüfe auf dem zweiten Gerät mit **Aktualisieren**, ob der Packstand und das Restbudget stimmen.

Mit der Rolle „Planen“ können Familienmitglieder die Reise bearbeiten. Leseberechtigte Familienmitglieder sehen auch Budget und Kosten. Es entstehen keine Buchungen in den Finanzen. Das Löschen einer Reise entfernt auch deren Packliste und Kosten für die ganze Familie.

Beikostplanung und Familienreisen benötigen eine Verbindung zu Supabase. Die neuen Tabellen sind im bisherigen lokalen Datenexport nicht enthalten. Nutze für ihre Sicherung ein Datenbank-Backup.

# Familio 2.1 einrichten

## 1. Vor dem Merge

Voraussetzung ist Familio 2.0 mit den bisherigen SQL-Updates. Prüfe, ob eine aktuelle Datenbanksicherung vorhanden ist. Öffne im Pull Request die Datei `supabase-2.1.sql` und kopiere über **Raw** den vollständigen Inhalt.

Öffne in Supabase das Projekt Familio und wähle **SQL Editor → New query**. Füge das Skript ein und tippe auf **Run**. Es legt die Dokumententabelle und Zugriffsregeln an. Bestehende Benutzerdaten bleiben unverändert. Du brauchst weder einen Storage-Bucket noch eine neue Edge Function.

Bei Erfolg kann **Success. No rows returned** erscheinen. Prüfe anschließend in einer neuen Abfrage die Zugriffsregeln.

```sql
select c.relrowsecurity as zugriffsschutz, count(p.policyname) as regeln
from pg_class c join pg_policies p
on p.tablename=c.relname and p.schemaname='public'
where c.oid='public.familio_documents'::regclass
group by c.relrowsecurity;
```

Erwartet werden **true** und **3**. Bei Fehlern oder abweichenden Werten vor dem Merge die Ursache klären.

## 2. App aktualisieren

Nach erfolgreicher Prüfung kannst du den Pull Request in main übernehmen. Warte die Veröffentlichung ab. Öffne Familio online, schließe die App vollständig und öffne sie erneut. Prüfe unter Einstellungen die Version 2.1.

## 3. Funktionen prüfen

- **Mehr → Wetter & Ferien**. Wähle dein Bundesland und Jahr. Familio schlägt einzelne Arbeitstage zwischen freien Tagen für eine Montag-bis-Freitag-Woche vor. Grundlage sind gesetzliche Feiertage in Deutschland. Schulferien allein zählen nicht. Prüfe örtliche Sonderregelungen selbst. Urlaub wird nie automatisch eingetragen.
- **Mehr → Monatsrückblick** öffnet mit dem letzten Monat für Personen mit „Planen“. Über Finanzen kannst du den gewählten Monat ansehen. Der laufende Monat reicht bis heute. Rücklagen werden separat ausgewiesen. Verbrauch zwischen Ablesungen wird zeitanteilig geschätzt. Prüfe die erfassten Tage.
- **Einstellungen → Startseite anpassen → Startseiten-Widgets**. Blende Karten ein oder aus und ändere ihre Reihenfolge. Die Auswahl gilt pro Konto auf diesem Gerät.
- **Mehr → Dokumente**. Teste zuerst mit einer unkritischen PDF-, JPEG- oder PNG-Datei bis 5 MiB. Lade sie privat hoch und prüfe den Download. Mit einem zweiten Konto darf sie nicht sichtbar sein.

## 4. Dokumente sicher teilen

Private Ablage ist voreingestellt. Mit „Planen“ kannst du beim Hochladen die Familienfreigabe bestätigen. Auch lesende Familienmitglieder können diese Dateien herunterladen. Die Freigabe lässt sich nachträglich nur durch Löschen und erneutes Hochladen ändern. Nur die hochladende Person kann die Datei in der App löschen. Bereits heruntergeladene Kopien bleiben bestehen.

Die Dateien liegen als Base64 in der Supabase-Datenbank und benötigen dadurch etwa ein Drittel mehr Platz. Prüfe dein Speicherlimit. Datenbankadministratoren können die Inhalte lesen. Es gibt keine Ende-zu-Ende-Verschlüsselung. Die bisherige App-Sicherung enthält die Dateien nicht. Bewahre Originale separat auf. Beim Löschen des Benutzerkontos werden auch dessen hochgeladene Familiendokumente gelöscht.

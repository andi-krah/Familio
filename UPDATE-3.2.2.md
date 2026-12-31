# Familio 3.2.2 – Erinnerungen für jeden Lebensmonat

## Vor dem Merge

Prüfe die Sicherung deines Supabase-Projekts. Voraussetzung sind die Tabellen aus Familio 3.0. Öffne **supabase-3.2.2.sql** im Pull Request über Raw und kopiere den gesamten Inhalt. Wähle **Supabase → Familio → SQL Editor → New query**, füge ihn ein und tippe auf **Run**. „Success. No rows returned“ ist möglich.

Das Skript ergänzt eine geschützte Tabelle für Titel, Notiz und Bild je Baby und Lebensmonat. Es verändert keine bestehenden Einträge. Nur freigegebene Elternkonten können in der App darauf zugreifen. Prüfe anschließend in einer neuen Abfrage die Zugriffsregeln.

```sql
select c.relrowsecurity as schutz, p.policyname
from pg_class c join pg_policies p on p.tablename=c.relname
where c.oid='public.familio_baby_months'::regclass
and p.schemaname='public';
```

Erwartet werden **true** und **month_parents**. Erst nach erfolgreicher Prüfung den Pull Request übernehmen. Keine neue Edge Function und kein zusätzlicher Storage-Bucket erforderlich.

## Auf dem iPhone

1. Nach der Veröffentlichung Familio online erneut öffnen. Unter **Mehr → Babyplaner → Meilenstein** eine Monatskarte antippen.
2. Titel, Notiz oder ein Foto ergänzen und **Speichern** wählen. Über die Karte kannst du das Bild später ersetzen oder mit **Foto entfernen** löschen. Wenn du nur den Text änderst, bleibt das Foto erhalten.
3. Unter **Kommende Monate** findest du die nächsten zwölf Monatskarten. **Weitere 12 Monate** erweitert die Liste. Beide Eltern sehen vorbereitete Erinnerungen dort sofort. Ab dem jeweiligen Datum erscheinen sie automatisch im Verlauf, im Babyalbum und im nächsten PDF-Export.
4. Bearbeitet ihr denselben Monat gleichzeitig, bleibt die zuerst gespeicherte Änderung erhalten. Öffne die Karte bei einer Konfliktmeldung erneut.

Datum und Alter werden aus dem Geburtsdatum berechnet. Ein Foto ist an die Nummer des Lebensmonats gebunden. Speichere Originale separat. Die App verkleinert die Bilder. Die lokale JSON-Sicherung enthält keine Babydaten.

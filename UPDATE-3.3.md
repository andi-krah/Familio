# Familio 3.3 – Babyalbum und Wachstum

## Vor dem Merge

1. Prüfe die Sicherung deines Supabase-Projekts. Voraussetzung sind die Baby-Updates 3.0 und 3.2.2.
2. Öffne **supabase-3.3.sql** im Pull Request über **Raw** und kopiere den ganzen Inhalt. In **Supabase → Familio → SQL Editor → New query** einfügen und **Run** wählen. „Success. No rows returned“ ist normal.
3. Prüfe in einer neuen Abfrage die Zugriffsregel.

```sql
select c.relrowsecurity as schutz, p.policyname
from pg_class c join pg_policies p on p.tablename=c.relname
where c.oid='public.familio_baby_photos'::regclass
and p.schemaname='public';
```

Erwartet werden **true** und **photo_parents**. Erst danach den Pull Request übernehmen und Familio nach der Veröffentlichung online neu öffnen. Unter Einstellungen steht Version 3.3. Du brauchst weder eine neue Edge Function noch einen Storage-Bucket.

## Auf dem iPhone

- **Babyplaner → Babyprofil** öffnet für den Profilinhaber die Auswahl des Profilbildes. Es erscheint im Babyplaner und auf der Startseite, wenn der Babyplaner dort aktiviert ist.
- **Meilenstein** öffnen, einen Monat antippen, das erste Foto oder eine Notiz speichern. Mit **＋ Fotos** danach bis zu fünf weitere Bilder je Auswahl hinzufügen. Das geht auch bei freien Meilensteinen und Albumeinträgen. Unter **Fotos** kannst du wischen und einzelne Zusatzbilder entfernen. Das erste Monatsbild bearbeitest du weiter über die Monatskarte. Beim Löschen eines freien Eintrags werden alle seine Bilder mitgelöscht.
- **Kommende Monate** zeigt vorbereitete Bilder beiden berechtigten Eltern. Ab dem jeweiligen Datum erscheinen sie im Babyalbum und im nächsten PDF.
- **Babyalbum → Fotogalerie** zeigt die Bilder nach Eintragsdatum, neueste zuerst. Wische oder nutze die Pfeile. Im **Monatsvergleich** wählst du links und rechts einen Kalendermonat und blätterst unabhängig durch die Bilder. Auch zwei Bilder desselben Monats können verglichen werden.
- **Babyalbum → Erinnerungsbuch als PDF → Herunterladen** erstellt ein Fotobuch mit Deckblatt, Monatskapiteln, Titeln und Notizen. Auf dem iPhone über Teilen sichern. Große Alben benötigen beim Export entsprechend viel Arbeitsspeicher.
- **Wachstum** zeigt Gewicht, Länge und Kopfumfang. Tippe auf einen Messpunkt oder wähle den Wert unter der Kurve aus. Die Anzeige dient der Dokumentation.

## Datenschutz und Sicherung

Bestehende Fotos bleiben erhalten. Die App verkleinert neue Bilder vor dem Speichern. Bewahre Originale separat auf. Die lokale JSON-Sicherung enthält keine Babydaten. Das Profil und die Fotos bleiben auf die berechtigten Elternkonten beschränkt. Impffotos erscheinen in keinem Album. Bereits heruntergeladene PDF-Dateien bleiben auch nach einem Widerruf auf dem Gerät.

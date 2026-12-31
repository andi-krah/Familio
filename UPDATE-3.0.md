# Familio 3.0 – Babyplaner

## 1. Vor dem Merge

Voraussetzung ist Familio 2.2 einschließlich der bisherigen SQL-Updates und der Familienverwaltung. Prüfe, dass eine aktuelle Supabase-Sicherung existiert. Öffne im Entwicklungsbranch **supabase-3.0.sql** über Raw. Kopiere das gesamte Skript einschließlich `begin;` und `commit;` in **Supabase → Familio → SQL Editor → New query** und tippe auf **Run**.

Das Skript legt zwei Tabellen samt Zugriffsregeln, Indizes und Triggern an. Es nimmt die Profiltabelle in die bestehende Supabase-Realtime-Publikation auf, sofern vorhanden. Es schreibt keine bisherigen Nutzerdaten um. Es sind keine neuen Secrets, Buckets oder Edge Functions nötig.

Prüfe anschließend in einer neuen Abfrage die Rechte.

```sql
select c.relname, c.relrowsecurity, count(p.policyname) as regeln
from pg_class c join pg_policies p
on p.schemaname='public' and p.tablename=c.relname
where c.oid in ('public.familio_baby'::regclass,'public.familio_baby_log'::regclass)
group by c.relname,c.relrowsecurity;
```

Erwartet werden **familio_baby · true · 3** und **familio_baby_log · true · 1**. Bei Fehlern vor dem Merge die Ursache klären. Nach erfolgreicher Prüfung kannst du den Pull Request übernehmen. Warte die Veröffentlichung ab und öffne Familio online erneut. Prüfe unter Einstellungen die Version 3.0.

## 2. Auf dem ersten iPhone einrichten

1. Melde dich mit dem Konto an, das die Familie verwaltet und die Rolle „Planen“ besitzt. Die Familienverwaltung muss eingerichtet sein.
2. Öffne **Mehr → Babyplaner → Babyprofil**. Gib den Namen und das Geburtsdatum direkt in der App ein. Ein Profil pro Familie ist vorgesehen.
3. Wähle die passende WHO-Referenz optional selbst. Ohne Auswahl erscheinen nur die eigenen Messwerte. Tippe auf **Speichern**.
4. Über **＋ → Wachstum** kannst du Geburtswerte mit dem damaligen Datum eintragen. Das Gewicht wird in Kilogramm erfasst. Länge und Kopfumfang sind in Zentimetern.
5. Unter **Einstellungen → Startseite anpassen → Startseiten-Widgets** kannst du den Babyplaner einblenden und verschieben. Bei zuvor angepassten Widgets ist er eventuell zunächst ausgeblendet. Die Karte enthält Schnellzugriffe auf Beikost, Schlaf und Wachstum.

## 3. Zweites Elternkonto freigeben

- Richte ein eigenes freigeschaltetes Anmeldekonto mit App-Profil für die zweite Person ein. Nutze anschließend **Einstellungen → Familienverwaltung** für Einladung und Beitritt. Für den Babybereich ist ein eigener, zusätzlicher Schritt erforderlich.
- Öffne mit dem ersten Konto **Mehr → Babyplaner → Babyprofil → Elternfreigabe**. Wähle die richtige E-Mail-Adresse, speichere und bestätige. Du kannst dort auch eine Uhrzeit für die tägliche Vitamin-D-Erinnerung setzen.
- Öffne auf dem zweiten Gerät **Mehr → Babyplaner** bzw. **Більше → Планер малюка** und aktualisiere. Beide Konten dürfen im Babybereich sämtliche Einträge, Gesundheitsangaben und Bilder sehen, hinzufügen und löschen. Das gilt auch bei der allgemeinen Rolle „Lesen“. Nur die Familienverwaltung ändert das Profil und die Freigabe.
- Teste zuerst einen neutralen Eintrag und den Timer auf beiden Geräten. Vergleiche bei Verzögerungen den Stand nach erneutem Öffnen. Bei Änderungen aktualisiert Supabase Realtime das Profil. Im Vordergrund prüft Familio die Revision zusätzlich alle 15 Sekunden.
- Für den Widerruf wähle **Nur ich** und speichere. Bereits heruntergeladene PDFs bleiben erhalten. Ein bereits geöffneter Bildschirm kann bis zur Aktualisierung alte Inhalte anzeigen.

## 4. Hinweise für den Alltag

- **Schlaf** erfasst einen gemeinsamen Live-Timer oder über das Plus-Menü einen vergangenen Zeitraum. Überlappungen werden abgelehnt. Die Wochenansicht zeigt die letzten sieben Tage bis zum ausgewählten Tag. Nacht ist 20 bis 6 Uhr, Zeitzone Europa/Berlin. Der Durchschnitt berücksichtigt nur Tage mit Einträgen. Fehlende Einträge können Wachphasen verlängern.
- **Beikost** erfasst Lebensmittel, Verträglichkeit, Allergien und Favoriten. **Meilenstein** bietet Vorlagen und freie Einträge. Das **Babyalbum** gruppiert Fotos und Meilensteine nach Monaten. Bilder werden auf höchstens 1280 Pixel Kantenlänge verkleinert. Behalte Originale separat.
- **Vorsorge** zeigt die regulären Zeiträume U1–U9 einschließlich U7a. Markiert ist der Beginn im persönlichen Kalender der freigegebenen Eltern. Es entstehen keine gemeinsamen Familientermine. Vereinbarte Folgetermine kannst du beim Eintrag ergänzen.
- **Impfungen** enthält eine Orientierung für reif geborene Babys im ersten und zweiten Lebensjahr anhand des STIKO-Kalenders 2026. Nur einen Zeitraum abschließen, wenn alle dort genannten Impfungen mit der Praxis geklärt sind. Impfnachweise lassen sich als Foto ergänzen. Altersmarken ersetzen keine Prüfung von Mindestabständen. Besprich RSV-Prophylaxe, Rotavirus-Folgetermine, Frühgeburt, Vorerkrankungen und Nachholimpfungen individuell mit der Kinderarztpraxis. Prüfe die aktuellen Empfehlungen beim RKI.
- **Medikament** dokumentiert bereits erfolgte Gaben samt Menge und Einheit. Für Vitamin D das entsprechende Kästchen verwenden. Der Hinweis auf andere Gaben innerhalb von 24 Stunden ist eine Dokumentationshilfe. Die App prüft keine Dosen, Wechselwirkungen oder sicheren Zeitabstände. Vor jeder Gabe gemeinsam abgleichen. Im Verdachtsfall sofort ärztlichen Rat einholen.
- **Krankheit & Fieber** erfasst Symptome, Messungen und Arztbesuche. Der Arztbericht umfasst auch Medikamente, Wachstum, Vorsorge und Impfungen. Für beide PDF-Ausgaben nach der Erstellung auf **Herunterladen** tippen. PDFs enthalten sensible Daten.
- Erinnerungen erscheinen in der geöffneten Babyübersicht. Es gibt keine Hintergrund-Push-Nachrichten für Babydaten. Die App ist kein medizinischer Alarmdienst.

## 5. Datenschutz und Sicherung

Nur die zwei berechtigten Konten haben innerhalb von Familio Zugriff. Der Zugriff auf der Datenbankseite wird durch Row Level Security begrenzt. Datenbankadministratoren können die Daten lesen. Es besteht keine Ende-zu-Ende-Verschlüsselung. Die Daten liegen einschließlich der komprimierten Bilder in der Supabase-Datenbank. Prüfe das Speicherlimit. Babyinhalte sind von der globalen Suche und der bisherigen lokalen JSON-Sicherung ausgenommen. Sichere die Datenbank separat. Beim Löschen des anlegenden Auth-Kontos werden Profil und Protokolle mitgelöscht. Das Entfernen des zweiten Familienmitglieds hebt dessen Freigabe auf.

## Quellen

- [G-BA Kinder-Richtlinie](https://www.g-ba.de/richtlinien/15/) mit den regulären Untersuchungszeiträumen.
- [STIKO-Impfkalender](https://www.rki.de/impfkalender) und [Epidemiologisches Bulletin 4/2026, Tabelle 1 A](https://www.rki.de/DE/Aktuelles/Publikationen/Epidemiologisches-Bulletin/2026/04_26.pdf?__blob=publicationFile&v=12#page=8).
- WHO Child Growth Standards, monatliche Referenzwerte 0 bis 24 Monate für Mädchen und Jungen, jeweils −2 SD, Median und +2 SD. [Gewicht](https://www.who.int/tools/child-growth-standards/standards/weight-for-age), [Länge](https://www.who.int/tools/child-growth-standards/standards/length-height-for-age), [Kopfumfang](https://www.who.int/tools/child-growth-standards/standards/head-circumference-for-age). Die Werte sind lokal eingebunden. Für die Anzeige gehen keine Messdaten an die WHO.

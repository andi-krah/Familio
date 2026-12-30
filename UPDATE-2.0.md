# Familio 2.0 einrichten

## Vor dem Merge

1. Im Projekt Familio den Stand der Datenbanksicherung prüfen. Die lokale Sicherung der App umfasst die neuen Tabelleninhalte nicht. Voraussetzung sind die Familienfunktionen aus 1.6 und 1.8 sowie ein aktives Profil.
2. In Supabase unter **SQL Editor → New query** den vollständigen Inhalt von [supabase-2.0.sql](supabase-2.0.sql) einfügen und **Run** wählen. Das Skript ergänzt die Tabelle familio_household mit Zugriffsschutz und einer Versionsprüfung. Es löscht und überschreibt keine bestehenden Buchungen, Termine oder Konten.
3. Bei erfolgreicher Ausführung zur Kontrolle diese Leseabfrage in einem neuen Fenster starten.

```sql
select c.relrowsecurity as zugriffsschutz, count(p.policyname) as regeln
from pg_class c join pg_policies p
  on p.tablename=c.relname and p.schemaname='public'
where c.oid='public.familio_household'::regclass
group by c.relrowsecurity;
```

Erwartet werden **true** und **2**. Bei einem Fehler die Meldung vor dem Merge prüfen. Es sind keine neuen Edge Functions, API-Schlüssel oder Änderungen an Siri nötig.

4. Pull Request zusammenführen. Nach der Veröffentlichung Familio online öffnen, alle Fenster schließen und erneut öffnen. In Einstellungen die Version 2.0 prüfen. Keine Website-Daten löschen.

## Wetter, Feiertage und Ferien

Unter **Mehr → Wetter & Ferien** den Ort suchen und den passenden Treffer antippen. Die Vorhersage erscheint auf der Startseite und für die nächsten sieben Tage bei der Tagesansicht im Kalender. Die Ortszeit der Anzeige richtet sich nach Berlin. Die Ortswahl gilt auf diesem Gerät für das angemeldete Konto. Mit „Wetter ausschalten“ wird sie entfernt.

Für deutsche Feiertage und Schulferien separat eines der 16 Bundesländer wählen. Das Jahr steuert die Liste. Im Kalender wird das ausgewählte Kalenderjahr automatisch nachgeladen. Ein Datum antippen, um den ersten Tag zu öffnen. Regionale Besonderheiten und bewegliche Ferientage bitte mit der Schule abgleichen.

Beide Angebote sind zunächst ausgeschaltet und benötigen Internet. Open-Meteo erhält für die Suche den eingegebenen Ort und für die Vorhersage die Koordinaten des gewählten Orts. Kein GPS-Zugriff. OpenHolidays erhält Land, Bundesland und Zeitraum. Wie bei Webanfragen üblich sehen die Anbieter auch die IP-Adresse. Keine Termine, Adressen aus dem Kalender oder Wunschlisten werden mitgeschickt. Die freie Open-Meteo-API ist für nichtkommerzielle Nutzung vorgesehen. Quellen und Lizenzen stehen in LICENSES.txt.

## Müllabfuhr

1. Den persönlichen Abfuhrkalender beim Entsorger als ICS-Datei laden und auf dem iPhone in „Dateien“ sichern.
2. Unter **Mehr → Müllabfuhr** die Datei wählen. Familio liest die Datei lokal und zeigt die kommenden 18 Monate. Bis zu 3 MB und 1.500 Termine werden unterstützt. Bei großen oder komplexen Serien den Zeitraum beim Anbieter eingrenzen.
3. In der Vorschau nur Abholtermine auswählen. Namen können Adressen enthalten. Erst „Auswahl übernehmen“ speichert die ausgewählten Termine für die Familie. Identische Daten, Tonnenarten und Titel werden übersprungen. Einzelne Termine lassen sich auch manuell anlegen und bearbeiten.
4. Die nächste Abholung erscheint auf der Startseite, alle Abholungen mit Farbmarkierungen im Kalender. Die Glocke zeigt am Vortag einen Hinweis. Für Push bei einem Termin **Vorabend erinnern** wählen und die gemeinsame Aufgabe speichern. Voreinstellung ist 18 Uhr Berliner Zeit. Ist diese Uhrzeit vorbei, eine spätere Uhrzeit und eine Erinnerung wählen. Aufgaben-Push muss am Gerät aktiviert sein.
5. Der Import ist eine Momentaufnahme. Bei Änderungen des Abfuhrplans die betroffenen Termine und separat gespeicherten Aufgaben prüfen. Es gibt keinen automatischen Kalenderabgleich.

## Globale Suche

Auf der Startseite oder unter **Mehr → Globale Suche** tippen und einen Suchbegriff eingeben. Die Suche toleriert kleine Schreibfehler und zeigt bis zu 40 Treffer. Sie nutzt die für das Konto verfügbaren Termine, Aufgaben, Einkäufe, Rezepte, Mahlzeiten, Familienbeiträge, Wünsche, künftigen Abholungen und Zählerstände. Mit Planungsrechten werden auch gemeinsame Buchungen und Bonartikel einbezogen. Die Suche läuft auf dem Gerät. Die App lädt dafür Einträge aus dem eigenen Supabase-Projekt nach.

## Energie und Wasser

Unter **Mehr → Energie & Wasser** Strom in kWh sowie Gas und Wasser in m³ erfassen. Bei jeder Ablesung denselben Zählernamen verwenden. Die erste Ablesung ist der Ausgangswert. Die Differenz zur vorherigen Ablesung ergibt den Verbrauch. Optional einen Preis je Einheit eintragen. 10 kWh bei 0,30 Euro je kWh ergeben beispielsweise 3 Euro. Die Schätzung verwendet den Preis der neueren Ablesung für das gesamte Intervall, ohne Grundgebühr. Bei Gas keinen Preis je kWh als Preis je m³ eingeben. Bei einem Zählerwechsel einen neuen Namen vergeben.

## Wunschlisten und Zugriffsrechte

Neue Einträge unter **Mehr → Wunschlisten** sind standardmäßig privat. Private Wünsche können nur von ihrem Besitzer über die App gelesen und bearbeitet werden. Die Sichtbarkeit lässt sich nach dem Speichern nicht umschalten. Wer einen privaten Wunsch teilen möchte, legt einen neuen gemeinsamen Eintrag an.

Gemeinsame Wünsche, Zählerstände und Abholungen sind für Mitglieder derselben Familie sichtbar. Mit „Planen“ dürfen sie gemeinsam bearbeitet oder gelöscht werden. „Lesen“ erlaubt zusätzlich die Verwaltung der eigenen privaten Wünsche. Die Zugriffsregeln gelten für App-Konten. Personen mit administrativem Datenbankzugriff können die Daten technisch einsehen.

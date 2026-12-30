# Familio 1.8 installieren

## Vor dem Merge

1. Prüfe, dass das Supabase-Projekt **Familio** ausgewählt ist. Lege eine aktuelle Datenbanksicherung an. Die lokale App-Sicherung enthält keine Familienverwaltung.
2. Unter SQL Editor → New query den gesamten Inhalt von [supabase-1.8.sql](supabase-1.8.sql) ausführen. Voraussetzung sind die Familienfunktionen aus 1.6 und die vorhandene Funktion mein_profil. Den früheren Schritt zur Zuordnung von Mitgliedern aus 1.6 nicht wiederholen.
3. Das Skript ergänzt zwei geschützte Tabellen und eine Funktion. Es ändert keine bestehenden Buchungen oder Zuordnungen. Bei bisher genau einem Mitglied wird es als Verwaltung eingetragen. Verwalten erfordert zusätzlich die Rolle „Planen“. Bei mehreren Mitgliedern nur für das gewünschte bestehende Planungskonto einmalig den Platzhalter durch dessen Benutzer-ID aus Authentication → Users ersetzen und separat ausführen.

```sql
insert into public.familio_admins(family_id,user_id)
select family_id,user_id from public.familio_members
where user_id='DEINE-BENUTZER-ID'::uuid
on conflict do nothing
returning family_id;
```

4. Den Pull Request zusammenführen. Nach der Veröffentlichung auf allen Geräten online öffnen, vollständig schließen und wieder öffnen. In Einstellungen die Version **1.8** prüfen. Ältere Clients können zusätzliche Tankdaten beim Bearbeiten eines Bons verlieren. Für die bestehenden Edge Functions und Siri ist keine Änderung erforderlich.

## Deine Partnerin später hinzufügen

1. Melde dich auf deinem Gerät an. Öffne **Einstellungen → Familienverwaltung**. Wenn du bereits deine Familie siehst, behalte diese Zuordnung. Wenn dein Konto noch keine Zuordnung hat und du eine neue Familie beginnen willst, wähle **Familie gründen**.
2. Trage ihre E-Mail-Adresse ein und wähle **Einladung erstellen**. Die Einladung ist sieben Tage gültig. „Einladung per E-Mail teilen“ öffnet einen Entwurf im Mailprogramm. Die App verschickt keine Nachricht automatisch. Zum Abbrechen wähle „Einladung zurückziehen“.
3. Für ihren ersten Zugang benötigt sie ein eigenes, bestätigtes Supabase-Anmeldekonto mit exakt dieser E-Mail-Adresse und ein freigeschaltetes Familio-Profil. Falls es fehlt, unter **Authentication → Users → Add user** ein eigenes Konto anlegen. Familio verwendet die Anmeldung mit E-Mail und Passwort. Ein vorläufiges Passwort nur privat übermitteln. Die bestehende Profilfreigabe für ihre Benutzer-ID so einrichten, dass mein_profil() die gewünschte Rolle liefert. Die ursprüngliche Profiltabelle ist im Repository nicht definiert. Bei unklarer Zuordnung liefert diese reine Leseabfrage die verwendete Definition.

```sql
select pg_get_functiondef('public.mein_profil()'::regprocedure);
```

   Die Rolle „Planen“ kann auch Zugriff auf gemeinsame Finanzen und weitere App-Funktionen geben. Für reinen Lesezugriff die bestehende Leserolle wählen. Ein Kalender-Farbprofil allein reicht nicht aus. Keine Passwörter oder Schlüssel in den Chat kopieren.
4. Auf ihrem Gerät [Familio](https://andi-krah.github.io/Familio/) öffnen, mit ihrem eigenen Konto anmelden und bei Bedarf **Einstellungen → Sprache & Region → Українська** auswählen.
5. Unter **Einstellungen → Familienverwaltung** die Einladung von deiner Adresse annehmen. Auf Ukrainisch heißt der Bereich **Керування сім’єю**. Keine zweite Familie gründen. Bei fehlender Einladung die bestätigte Adresse, den Ablauf und eine mögliche bestehende Mitgliedschaft prüfen. Eine vorhandene Zuordnung wird nie automatisch ersetzt.
6. Bei dir auf **Aktualisieren** tippen und ihre Mitgliedschaft prüfen. Eine Testnotiz auf der Pinnwand anlegen und auf ihrem Gerät nachsehen. Mitteilungen unter Einstellungen pro Gerät aktivieren. Auf dem iPhone die App über Safari → Teilen → Zum Home-Bildschirm öffnen.

Die Familienzuordnung regelt Pinnwand, Geburtstage und Familienhinweise. Die Verwaltung sieht die E-Mail-Adressen ihrer Mitglieder. Beim Entfernen werden die Zuordnung sowie zugehörige Familienhinweise und Gerätezuordnungen gelöscht. Gemeinsame Beiträge bleiben erhalten. Für einen vollständigen Entzug müssen das Profil, weitere Berechtigungen und aktive Zugänge separat in Supabase geprüft werden. Der Wechsel der Verwaltung erfolgt in Supabase.

## Finanzen ausprobieren

- **Tankbuch** – Eine Tankfüllung entweder direkt anlegen oder beim Bon die Tankposition wählen. Den Fahrzeugnamen immer gleich schreiben. Bei einer Volltankung den Kilometerstand angeben. Zwischen zwei Volltankungen werden alle nachgefüllten Liter einschließlich der zweiten Volltankung gezählt. Unbekannte Füllstände unterbrechen die Berechnung. Ohne Preisangabe wird der Literpreis aus Positionspreis und Menge berechnet. Einträge öffnen die ursprüngliche Buchung. Bereits gebuchte Tankbons nicht erneut anlegen.
- **Finanzanalysen** – Der gewählte Monat wird mit dem Durchschnitt der drei Vormonate einschließlich geplanter Ausgaben verglichen. Eine mögliche Ersparnis ist ein Rechenbeispiel für die Kategorie mit dem größten Anstieg. Bei fehlenden Vergleichsmonaten gibt es keine Schätzung.
- **Preisvergleich** – Gleich benannte Artikel auf mindestens zwei einmaligen Ausgaben vergleichen. Die Anzeige nutzt Positionspreise, bei Kraftstoff Literpreise. Packungsgröße, Rabatte und Mengen vor dem Vergleich prüfen.
- **Belegarchiv** – Nach Händler, Datum, Betrag und Artikel suchen. Antippen öffnet die Buchung und gegebenenfalls das gespeicherte Foto. Die Suche umfasst alle Monate der gemeinsamen Finanzdaten.
- **Budgetwarnungen** – Bei 80 und 100 Prozent erscheinen Hinweise in der Glocke und in den Finanzen. Es zählen Ausgaben und Fixkosten bis heute, aufgeteilte Bons nach Kategorie. Unter **Finanzanalysen** können Gerätemeldungen aktiviert werden. Diese werden beim Laden oder Aktualisieren der geöffneten App ausgelöst, höchstens einmal je Schwelle, Gerät, Konto, Budget und Monat bei verfügbarem lokalem Speicher. Bei einem direkten Sprung auf 100 Prozent gibt es nur die höhere Warnung. Keine Hintergrundprüfung bei geschlossener App.

Prüfe nach der ersten Tankbuchung durch erneutes Öffnen, ob Kilometerstand und Fahrzeug gespeichert sind. Die App verwendet dafür das bestehende JSON-Feld bon_artikel. Die produktiven Supabase-Regeln und die Zustellung an echte Geräte wurden nicht im lokalen Test geprüft.

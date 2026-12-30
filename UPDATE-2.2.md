# Familio 2.2 einrichten

## 1. Supabase vor dem Merge

Voraussetzung ist Version 2.1 mit den bisherigen SQL-Updates. Prüfe deine aktuelle Datenbanksicherung. Öffne im Pull Request die Datei **supabase-2.2.sql** über Raw. Kopiere alles von der ersten Zeile bis einschließlich `commit;`.

Öffne **Supabase → Familio → SQL Editor → New query**. Füge den Text ein und tippe auf **Run**. „Success. No rows returned“ ist bei diesem Skript normal. Es ergänzt zwei optionale Felder in der Haushaltstabelle, ohne vorhandene Inhalte umzuschreiben. Die bisherigen Zugriffsregeln bleiben aktiv. Es sind keine neuen Schlüssel, Buckets oder Edge Functions nötig.

Kontrolliere in einer neuen Abfrage die Spalten.

```sql
select column_name, data_type
from information_schema.columns
where table_schema='public' and table_name='familio_household'
and column_name in ('product_url','picture');
```

Erwartet werden **zwei Zeilen** mit dem Typ **text**. Bei einem Fehler warte mit dem Merge.

## 2. App aktualisieren

Nach erfolgreicher Prüfung kannst du den Pull Request in main übernehmen. Warte die Veröffentlichung ab. Öffne Familio online und starte die App anschließend erneut. Unter **Einstellungen** sollte Version 2.2 erscheinen. Lösche die Websitedaten nicht, da dabei gespeicherte Sicherungen verloren gehen können.

## 3. Funktionen ausprobieren

- **Mehr → Wunschlisten**. Trage einen Preis, einen HTTPS-Produktlink und ein Bild ein. Das Bild wird auf maximal 360 Pixel Kantenlänge verkleinert. Neue Wünsche sind zunächst privat. Wähle bei Bedarf „Gemeinsam“ beim Anlegen mit der Rolle „Planen“. Das Bild ist dann ebenfalls für die Familie sichtbar. Ein Link öffnet die externe Seite erst beim Antippen.
- **Globale Suche**. Suche nach einem Dokumenttitel oder einer Kategorie. Die Suche erfasst nur zugängliche Dokumente und lädt keine Dateiinhalte. Scans und PDF-Inhalte werden nicht durchsucht.
- **Einstellungen → Plus-Menü & Wochenübersicht**. Mit „Planen“ kannst du einzelne Schnellaktionen ausblenden. Mindestens eine bleibt aktiv. Die Auswahl gilt je Konto und Gerät.
- **Mehr → Wochenübersicht**. Die nächste Kalenderwoche von Montag bis Sonntag zeigt Termine, offene Aufgaben mit Datum, Geburtstage und mit „Planen“ gemeinsame Zahlungen. Bei ausgeblendeten Finanzzahlen bleiben Beträge verborgen. Aktiviere unter **Plus-Menü & Wochenübersicht** die Sonntagsoption für die automatische Anzeige einmal pro Sonntag beim Öffnen im Vordergrund. Es wird keine zusätzliche Push-Nachricht verschickt.
- **Mehr → Wetter & Ferien**. Wähle dein Bundesland. Gib unter **Mehr → Urlaubsplaner** für dieses oder nächstes Jahr 1 bis 60 verfügbare Urlaubstage ein. Der Planer zeigt bis zu sechs alternative Zeiträume innerhalb des Jahres. Er rechnet mit Montag bis Freitag, deutschen Feiertagen und auf Wunsch ausschließlich mit Schulferien. Die Zahl neben 🎒 zählt Ferientage. Prüfe regionale Ausnahmen. Antippen öffnet den Kalender. Es wird kein Urlaub gebucht.

## 4. Sicherung mit Dokumenten

Mit „Planen“ unter **Einstellungen → Datensicherung & Export** beide Optionen **Eigene Dokumente unverschlüsselt mitsichern** und **Täglich bei Nutzung sichern** aktivieren. Dann einmal **Jetzt sichern** antippen und die Erfolgsmeldung abwarten. Die automatische Sicherung läuft bei geöffneter App mit Internet. Auf dem Gerät bleiben die letzten sieben Stände. Bei Platzmangel können Sicherungen fehlschlagen. Bewahre Originaldateien separat auf.

Gesichert werden die bisherigen Bereiche aus der Liste im Dialog und optional deine eigenen zugänglichen Dokumente, auch von dir geteilte. Die Sicherung ist kein vollständiges Supabase-Abbild. Sie enthält beispielsweise keine fremden Freigaben, Wunschbilder, Geräteoptionen oder Passkeys. Die Sicherungen und der JSON-Export sind unverschlüsselt. Schütze dein Gerät und bewahre eine exportierte Kopie getrennt auf. Gib die JSON-Datei nicht weiter.

Wähle zum Wiederherstellen einen gespeicherten Stand oder eine eigene JSON-Datei aus. Nutze die passende Schaltfläche **Dokumente … privat ergänzen**. Prüfe die Anzahl und bestätige. Das funktioniert nur im ursprünglichen Konto. Vorhandene Dokumente bleiben erhalten. Fehlende Dateien werden privat neu angelegt. Für übrige Daten nutze wie bisher die separate Prüfung und **Fehlende Einträge ergänzen**.

## 5. Face ID auf dem iPhone

Exportiere zuerst deine Sicherung. Öffne die installierte App online und tippe unter **Einstellungen → Face ID / Gerätesperre einrichten**. Erstelle den Passkey und bestätige die zweite Prüfung. Wechsle kurz auf den Home-Bildschirm. Beim Zurückkehren tippe auf **Entsperren**. Teste auch einen Neustart. Zum Deaktivieren wähle **Gerätesperre ausschalten** und bestätige die Geräteprüfung.

iOS bestimmt, ob Face ID oder eine andere Geräteprüfung wie der Code verwendet wird. Die Option setzt einen kompatiblen Browser und Plattform-Authenticator voraus. Sie sperrt die lokale App-Oberfläche dieses Kontos. Sie verschlüsselt keine Daten, ersetzt keine Anmeldung und schützt keine anderen Geräte oder Benachrichtigungsvorschauen. Die Offline-Einkaufsliste ist bei aktivierter Sperre ausgeblendet. Wenn der Passkey verloren geht, kann das Löschen der Websitedaten erforderlich werden. Dabei gehen lokale Sicherungen und nicht synchronisierte Änderungen verloren.

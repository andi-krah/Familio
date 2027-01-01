# Familio 3.6

## Aktualisieren

Für den Wechsel von 3.5.1 auf 3.6 ist kein SQL-Update nötig. Auch die Edge Functions und Siri-Kurzbefehle bleiben unverändert. Nach dem Merge und der Veröffentlichung Familio online vollständig schließen und erneut öffnen. In den Einstellungen die Version 3.6 prüfen. Bei Bedarf alle offenen Familio-Fenster schließen und erneut starten. Die lokalen Websitedaten behalten, damit Geräteeinstellungen und lokale Sicherungen erhalten bleiben.

## Die Neuerungen ausprobieren

1. **Startseite.** Unter Einstellungen → Startseite anpassen → Meine Karten bei einer unterstützten Karte auf **⋯** tippen. Zwei benachbarte Karten auf **Halbe Breite** setzen. Heute, Aufgaben und Einkauf wechseln dabei zur kompakten Darstellung. Auch für Verknüpfungen und ausgewählte weitere Karten wie Wetter ist die Breite einstellbar. Umfangreiche Ansichten behalten die ganze Breite. Die Auswahl der sichtbaren Karten bleibt erhalten.
2. **Einkauf.** Mit der Rolle „Planen“ einen Artikelnamen ins Eingabefeld schreiben und **Preise aus Belegen vergleichen** antippen. Familio öffnet den Vergleich in den Finanzen. Bei mehreren Händlern steht der günstigste zuletzt erfasste Preis oben. Als Händler dient der Buchungstitel. Bei mehreren Preisen am selben Tag zählt der niedrigere. Verglichen werden gleich benannte Artikel aus wiederholt erfassten gemeinsamen Belegen. Auf gleiche Packungsgrößen und Mengen achten. Bei erkanntem Kraftstoff zählt der Literpreis.
3. **Kalender.** Zwischen Monat und Woche wechseln. Die Woche läuft von Montag bis Sonntag. Die Pfeile blättern wochenweise, „Heute“ führt zurück. Ein Tipp auf den Tageskopf öffnet die Tagesdetails. Der Personenfilter gilt auch für die Woche.
4. **Plus-Menü.** Im Einkauf stehen Produkt und Beleg vorn, in den Finanzen Buchung und Beleg. Die Startseite behält deine Reihenfolge. Zum Abschalten unter Einstellungen → Plus-Menü & Wochenübersicht die Option „Passende Aktionen zuerst anzeigen“ deaktivieren.
5. **Formulare.** Die Symbole der sechs Standardformulare entsprechen dem Plus-Menü. Termine und Buchungen sind in Abschnitte gegliedert. Beim Schließen bearbeiteter Formulare fragt Familio vor dem Verwerfen nach. Beim Beenden der App kann iOS solche Rückfragen unterdrücken. Entwürfe werden nicht automatisch gespeichert.

## Schutz vor Datenverlust

Unter Einstellungen → Datensicherung & Export die lokale Automatik prüfen. Bei aktivierter Automatik vergleicht Familio vor einer neuen Sicherung die Anzahl der Einträge mit der letzten lokalen Sicherung dieses Profils. Die Automatik läuft bei geöffneter App. Sie pausiert, wenn eine zuvor befüllte Liste leer ist oder bei mindestens zehn vorherigen Einträgen nur noch die Hälfte oder weniger übrig ist.

Die Prüfung umfasst Kalenderprofile, Termine, Aufgaben, Einkauf, Rezepte, Essensplan, Konten, Umbuchungen und gemeinsame Buchungen. Sie erkennt weder einzelne Textänderungen noch fehlende Fotos, Dokumente oder Babydaten. Bei einer Warnung zuerst die letzte Sicherung exportieren und die angezeigten Zahlen mit den Daten in der App vergleichen. Nur bei beabsichtigten Löschungen die neue Sicherung manuell bestätigen. Eine fehlgeschlagene Übertragung von Offline-Markierungen wird separat gemeldet.

## Prüfstand

Die lokalen Tests umfassen die vorhandenen Browser- und JavaScript-Tests, SQL-Tests in PGlite und die neuen Tests für 3.6. Die neuen mobilen Abläufe wurden in Chromium und WebKit auf Deutsch und Ukrainisch geprüft. Für die Sicherung wurden lokale Testdaten verwendet.

Mit `node tests/calendar-performance.mjs` lässt sich die Zuordnung von 10.000 sortierten Testterminen zu 42 Tagen vergleichen. Der Median aus 21 Durchläufen lag hier bei 7,61 ms für das wiederholte Filtern und 0,68 ms für die neue Zuordnung bei identischem Ergebnis. Das misst nur diesen Rechenschritt.

Noch auf dem echten iPhone prüfen, ob der installierte Startbildschirm-Link die neue Version lädt. Push-Zustellung, Siri und die produktive Supabase-Instanz wurden nicht live getestet.

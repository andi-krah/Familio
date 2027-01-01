# Familio 3.5 – Übersicht und Suche

## Update von 3.4.3

Du kannst den Pull Request ohne SQL-Update übernehmen. Nach der Veröffentlichung Familio online vollständig schließen und wieder öffnen. Prüfe unter **Einstellungen** die Version 3.5. Lass die Websitedaten erhalten, damit deine Startseite und die persönlichen Vorlagen erhalten bleiben.

## Die neuen Funktionen ausprobieren

1. **Startseite** öffnen und unter **Einstellungen → Startseite anpassen → Hinzufügen** die Karte **Nächste sieben Tage** wählen. Sie ist zunächst ausgeblendet. Angezeigt werden die Termine ab heute für sieben Kalendertage in Berliner Zeit. Tage ohne Termine entfallen. Pro Tag siehst du bis zu drei Titel und gegebenenfalls die Anzahl weiterer Termine. Antippen öffnet den ganzen Tag im Kalender.
2. Unter **Finanzen → Jahresübersicht & Finanzentwicklung → Vergleich mit dem Vorzeitraum** siehst du, wie sich Einnahmen, Ausgaben, Rücklagen und Saldo verändert haben. Beim Kalenderjahr wird das Vorjahr verglichen, bei 3, 6 und 12 Monaten der unmittelbar vorausgehende gleich lange Zeitraum. Rechts steht die Differenz in Euro. Beispiel mit 90 € zuvor und 110 € jetzt ergibt +20 €. Geplante Buchungen zählen mit. Fehlende Buchungen können einen Zeitraum wie 0 € wirken lassen. Private Buchungen bleiben ausgeschlossen.
3. **Kalender** öffnen und einen Termin anlegen oder bearbeiten. Der Hinweis über dem Speichern-Knopf nennt mögliche Überschneidungen mit vorhandenen Terminen derselben Person oder der ganzen Familie. Auch Wiederholungen werden geprüft. Bei einzelnen zeitgebundenen Terminen kennt Familio nur die Startzeit und erkennt daher nur gleiche Startzeiten. Ganztägige und mehrtägige Termine werden anhand ihrer Kalendertage verglichen. Du kannst weiterhin speichern.
4. **Einkauf** öffnen und ein Produkt eintippen. Passende offene Produkte erscheinen unter dem Eingabefeld. Tippe auf einen Vorschlag, um den vorhandenen Eintrag zu bearbeiten. Es wird nichts automatisch zusammengeführt.
5. **Beleg scannen** erkennt auch auseinandergezogene Summenzeilen. Bei abweichendem oder leerem Gesamtbetrag kannst du nach Prüfung der Positionen **Artikelsumme übernehmen** wählen. Kontrolliere besonders Rabatte, Pfand und fehlende Artikel. Die Schaltfläche ändert nur den Betrag im Formular. Erst **Speichern** bucht ihn.
6. Unter **Mehr** kannst du bei einem einzigen Suchtreffer die Eingabetaste nutzen. Der Pfeil nach unten fokussiert den ersten Treffer. Bei leerem Ergebnis setzt ein Knopf die Suche zurück. Die Suche im Menü, in der Kartenauswahl, im Kalender und bei offenen Einkaufsartikeln toleriert ab fünf Zeichen Tippfehler, wenn es keine direkten Treffer gibt.

## Technik

Die Suche verwendet die lokal mitgelieferte Basisversion von [Fuse.js 7.1.0](https://github.com/krisk/Fuse) unter Apache 2.0. Der Suchtext wird dafür an keinen externen Dienst gesendet. Es sind keine neuen Zugangsdaten, Berechtigungen oder Edge Functions erforderlich.

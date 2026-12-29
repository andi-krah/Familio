# Familio 1.7.1 – Gemischte Kassenbons

Nach der Veröffentlichung Familio online öffnen, alle App-Fenster schließen und erneut starten. Unter Einstellungen die Version prüfen. Es gibt keine neue Tabelle und keine Änderung am Push-Dienst.

## Einen Bon aufteilen

1. Unter Finanzen „Kassenbon scannen“ öffnen und ein Foto wählen. Händler, Datum und Gesamtbetrag prüfen.
2. Unter „Beleg prüfen“ die Artikel kontrollieren. Für gemischte Bons schaltet Familio die Aufteilung ein, wenn die vorgeschlagenen Kategorien zusammen exakt den Rechnungsbetrag ergeben und keine Kategorie negativ ist. Die Vorschläge beruhen auf Schlüsselwörtern und dem Händler.
3. Kategorien in den Auswahllisten anpassen. Fehlende Artikel ergänzen und Rabatte mit Minuszeichen derselben Kategorie zuordnen. Liter und Literpreis sind Zusatzinformationen. Maßgeblich ist der Positionspreis.
4. Bei Differenzen die Preise korrigieren oder „Nach Artikelkategorien aufteilen“ ausschalten. Dann gilt die Hauptkategorie für den ganzen Bon. Bei gleichem Tag und Gesamtbetrag eine mögliche Doppelbuchung prüfen.
5. Speichern und unter „Ausgaben & Monatsvergleich“ die Kategorien prüfen. Konto und Saldo berücksichtigen den Gesamtbetrag einmal. Das Foto bleibt optional und kann Zahlungsdaten enthalten.

## Kompatibilität

Die Erweiterung nutzt optionale Felder category und fuel in den bestehenden JSON-Artikeln von bon_artikel. Ältere Belege behalten ihre Hauptkategorie. Alle Geräte vor dem Bearbeiten auf 1.7.1 aktualisieren, da ältere Versionen Zusatzfelder beim Speichern entfernen können. Die produktiven Supabase-Prüfregeln wurden nicht live getestet. Beim ersten Bon die Buchung erneut öffnen und die gespeicherten Kategorien prüfen.

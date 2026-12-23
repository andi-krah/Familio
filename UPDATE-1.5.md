# Familio 1.5 – International

Das Update baut auf Familio 1.4 auf. Bestehende Konten, Rollen, Termine, Rezepte, Finanzen und Siri-Codes bleiben erhalten. Die Zeitzone bleibt Europa/Berlin, die Währung bleibt Euro.

## 1. Supabase vorbereiten

1. Im richtigen Supabase-Projekt den SQL Editor öffnen und eine neue Abfrage anlegen.
2. Den vollständigen Inhalt von [supabase-1.5.sql](supabase-1.5.sql) einfügen und einmal ausführen.
3. Im Table Editor für `public.familio_language` prüfen, dass Row Level Security aktiv ist. Die Richtlinie `own_language` erlaubt angemeldeten Personen nur den Zugriff auf die eigene Zeile. Die Tabelle darf anfangs leer sein.

Die Migration betrifft ausschließlich die neue Einstellungstabelle. Es ist kein Import alter Daten erforderlich. Die Einstellung gehört zum persönlichen Konto und ist kein Bestandteil der gemeinsamen Familiensicherung.

## 2. App aktualisieren

Nach der Freigabe den vollständigen Stand der Version 1.5 zusammen über HTTPS veröffentlichen. Die bestehende Projektkonfiguration in `config.js` beibehalten. Neben den aktualisierten Dateien `index.html`, `app.js`, `scan.js`, `offline.html` und `familio-sw.js` werden `de.js`, `uk.js` und `i18n.js` im gleichen Verzeichnis benötigt. JavaScript-Dateien mit JavaScript-MIME-Typ ausliefern.

Familio auf jedem Gerät einmal online öffnen. Wenn noch 1.4 angezeigt wird, die App vollständig schließen und wieder öffnen. Der Service Worker aktualisiert den Offline-Cache automatisch. Websitedaten erhalten, damit lokale Sicherungen und noch nicht übertragene Einkaufshäkchen verfügbar bleiben.

Für Push muss die bestehende Push-Konfiguration eingerichtet sein. Auf dem iPhone Familio über den Home-Bildschirm öffnen. Unter **Einstellungen → Erinnerungen** die Berechtigung erteilen und die Testmeldung anfordern. Bei blockierten Mitteilungen die Gerätefreigabe prüfen.

## 3. Sprache auswählen

Unter **Einstellungen → Sprache & Region** zwischen **Deutsch** und **Українська** wechseln. Auf Ukrainisch heißt der Pfad **Налаштування → Мова й регіон**. Die Ansicht wechselt sofort. Beim ersten Start ohne gespeicherte Auswahl verwendet Familio für Ukrainisch die Gerätesprache und sonst Deutsch. Auf anderen Geräten wird die gespeicherte Wahl beim nächsten Start geladen.

Die Meldung „Nur lokal gespeichert“ weist auf ein Verbindungsproblem oder die fehlende Migration hin. Nach der Behebung Familio online erneut öffnen. Die App versucht, die ausstehende Wahl für dieses Konto zu übertragen. Offline-Anzeige und Push verwenden die zuletzt auf dem Gerät aktive Kontosprache.

Selbst geschriebene Texte bleiben erhalten. Die bestehenden Siri-Kurzbefehle und die deutsche Erkennung von gesprochenen Buchungen bleiben unverändert. Auch die Texterkennung für Belege und Rezepte verwendet weiterhin die vorhandenen Modelle.

## 4. Abnahme

- Zwei Testkonten mit unterschiedlichen Sprachen anmelden. Prüfen, dass jedes Konto nur die eigene Einstellungszeile lesen und ändern kann.
- In beiden Sprachen Termine, Aufgaben, Einkaufslisten und Rezepte öffnen. Einen eigenen Titel wie „Schule“ eingeben und die Sprache wechseln. Nur die Kategorie soll übersetzt werden.
- Beträge und Monatsansichten prüfen. Eine Siri-Buchung mit „35 Euro bei Lidl“ als Entwurf öffnen.
- Push-Test in beiden Sprachen auslösen. Offline öffnen, einen Testartikel abhaken und die Übertragung nach der Rückkehr ins Netz prüfen.
- Pastellansicht, automatischen Mitternachtsmodus und persönliche Menüanordnung kontrollieren.

Für lokale Tests im Projektverzeichnis `node tests/push.cjs` und `python tests/international.py` ausführen. Der Browsertest benötigt Python mit Playwright und Chromium. Er verwendet die Demo und simulierte Konten.

## Rückkehr zu 1.4

Bei Bedarf den vollständigen vorherigen Webstand einschließlich Service Worker wieder veröffentlichen und online öffnen. Die neue Tabelle kann bestehen bleiben. Familio 1.4 greift nicht darauf zu.

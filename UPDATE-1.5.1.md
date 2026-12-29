# Familio 1.5.1 – Stabilität und Qualität

## Vor dem Update

Familio 1.5 auf jedem Gerät mit ausstehenden Offline-Häkchen einmal online öffnen. Prüfen, ob die Artikel unter „Gekauft“ erscheinen. Version 1.5 hat die Offline-Daten ohne Kontokennung gespeichert. Version 1.5.1 ordnet solche alten Daten aus Datenschutzgründen keinem Konto automatisch zu. Die alten lokalen Schlüssel bleiben unberührt.

## Veröffentlichung

Nach Freigabe den vollständigen Stand gemeinsam veröffentlichen, einschließlich der neuen Datei `offline-store.js`. Für Installationen mit der Migration aus 1.5 ist kein weiteres SQL nötig. Bestehende Siri-Kurzbefehle und die Supabase-Konfiguration bleiben gültig.

Die App auf jedem Gerät einmal online öffnen, die Einkaufsliste laden und die Versionsnummer in den Einstellungen prüfen. Der Service Worker lädt den neuen Offline-Cache beim Update. Falls noch eine ältere Ansicht geöffnet ist, Familio schließen und erneut öffnen. Die Websitedaten müssen dafür nicht gelöscht werden.

## Prüfung

- Bei fehlender Verbindung einen Artikel abhaken und nach Wiederverbindung prüfen, ob der Haken übertragen wurde. Bei einem Fehler bleiben die Häkchen für den nächsten Versuch gespeichert.
- Mit einem zweiten Testkonto prüfen, dass die Offline-Liste nur die Daten des aktiven Kontos anzeigt. Konten mit Leserechten dürfen offline keine Häkchen setzen. Nach dem Abmelden soll die Liste nicht mehr sichtbar sein.
- In beiden Sprachen Einstellungen, Kalender, Aufgaben, Einkauf und Haushaltskasse prüfen. Auf dem iPhone zusätzlich den automatischen Mitternachtsmodus, die Tastatur und die Darstellung im Querformat kontrollieren.
- Lokale Tests mit `python tests/international.py` und `node tests/push.cjs` starten. Die Browserläufe verwenden Chromium mit simulierten Bildschirmbreiten und Konten. Ein echtes iPhone, produktive Datenbankrechte und Push-Zustellung sind separat zu prüfen.

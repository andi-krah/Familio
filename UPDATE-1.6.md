# Familio 1.6 – Geburtstage, Familienpinnwand und Benachrichtigungen

## Vor dem Merge

1. Im Supabase-Projekt eine aktuelle Datenbanksicherung anlegen. Die lokale Familio-Sicherung aus 1.5.1 deckt die neuen Tabellen nicht ab.
2. Im SQL Editor [supabase-1.6.sql](supabase-1.6.sql) ausführen. Voraussetzung sind die bisherigen Profile mit der Funktion `public.mein_profil()` und der Rolle `planen` für Schreibzugriff.
3. Unter Authentication → Users die Benutzer-IDs der gewünschten Familienmitglieder kopieren. Es zählen die Anmeldekonten, nicht die Farbprofile im Kalender.
4. Im SQL Editor das folgende Beispiel anpassen. Eine Zeile je Mitglied angeben und die Platzhalter ersetzen. Die Abfrage erzeugt eine gemeinsame Familien-ID für die angegebenen Konten. Ein bestehender Eintrag wird nicht überschrieben.

```sql
with familie as (select gen_random_uuid() as id)
insert into public.familio_members(user_id, family_id)
select mitglied.id, familie.id
from familie cross join (values
 ('ERSTE-BENUTZER-ID'::uuid),
 ('ZWEITE-BENUTZER-ID'::uuid)
) as mitglied(id)
on conflict (user_id) do nothing;
```

Für ein einzelnes Konto die zweite Zeile und das Komma nach der ersten entfernen. Weitere Konten derselben Familie später mit der vorhandenen Familien-ID eintragen. Dazu im Table Editor die Tabelle `familio_members` öffnen und die ID übernehmen. Pro Konto ist nur eine Familie möglich. Bei Austritt die Zuordnung entfernen, damit auch die neuen Abos dieses Kontos erlöschen. Die bisherigen Rechte für Kalender und Einkauf werden separat verwaltet.

Erst nach der Einrichtung den Pull Request zusammenführen. Anschließend Familio online öffnen und Version 1.6 in den Einstellungen prüfen. Keine alten Kalenderdaten werden automatisch umgewandelt.

## Bedienung

- **Geburtstage** auf der Startseite öffnen und Name und Geburtsdatum eingeben. Familio berechnet das Alter am nächsten Geburtstag. Der 29. Februar fällt in normalen Jahren auf den 28. Februar. Im Kalender erscheint ein rosa Punkt. Bestehende jährliche Termine bleiben separat.
- **Familienpinnwand** öffnen, eine Notiz erstellen und bei Bedarf oben anheften. Alle mit Planungsrechten in derselben Familie können die gemeinsamen Einträge bearbeiten und löschen. Andere Mitglieder können sie lesen. Notizen bleiben in ihrer Originalsprache. Die App aktualisiert offene Ansichten nach spätestens etwa einer Minute bei aktiver Verbindung. „Aktualisieren“ lädt die Einträge sofort.
- **Einstellungen → Benachrichtigungen** steuert die persönlichen Hinweise auf der Startseite. Geburtstage können ab sieben Tagen vorher, ab dem Vortag, nur am Geburtstag oder gar nicht angezeigt werden. Neue Notizen lassen sich gesammelt als gelesen markieren. Der Schalter für fällige Aufgaben und heutige Termine betrifft die Startseite. Der bestehende Geräte-Push für Termine und Aufgaben bleibt unter „Erinnerungen“ separat steuerbar.

## Optionaler Zusatzversand bei geschlossener App

Ohne diese Einrichtung funktionieren die Hinweise innerhalb der App. Für zusätzliche Push-Meldungen an geschlossene Apps ist ein eigener geplanter Aufruf erforderlich. Der alte Push-Dienst bleibt unverändert.

1. Im selben Supabase-Projekt die Edge Function [familio-notify](supabase/functions/familio-notify/index.ts) bereitstellen. Sie verwendet die automatisch bereitgestellten Variablen SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY.
2. Unter Edge Functions → Secrets die Werte `VAPID_PUBLIC_KEY` und `VAPID_PRIVATE_KEY` des bestehenden Push-Dienstes sowie `VAPID_SUBJECT` (z. B. eine mailto-Adresse) setzen. Das Schlüsselpaar muss zum bestehenden Abo passen. Zusätzlich `FAMILIO_CRON_SECRET` auf einen zufälligen, geheimen Wert von mindestens 32 Bytes setzen. Keine Geheimnisse im Repository, in der App oder im Chat hinterlegen.
3. Die Funktion prüft selbst den Header `x-familio-secret`. Nur für diese Funktion die integrierte JWT-Prüfung beim Deployment abschalten, beispielsweise mit `supabase functions deploy familio-notify --no-verify-jwt`. Ohne korrektes Geheimnis lehnt die Funktion Aufrufe ab.
4. In Supabase Cron einen POST-Aufruf an die bereitgestellte Funktion alle fünf Minuten einrichten. Den Header `x-familio-secret` mit dem geheimen Wert aus einem geschützten Speicher wie Vault senden. Leeres JSON-Objekt als Inhalt verwenden. Keine parallelen Jobs einrichten.
5. Auf dem iPhone Familio vom Home-Bildschirm öffnen. Unter Einstellungen → Erinnerungen das Gerät aktivieren. Dann unter Benachrichtigungen den Zusatzversand einschalten. Das ist auf jedem gewünschten Gerät einzeln erforderlich.

Die Funktion sendet ab 9 Uhr Berliner Zeit am Geburtstag und gegebenenfalls einmal am ausgewählten Vorwarntag. Neue ungelesene Notizen der letzten 24 Stunden werden pro Lauf zu einer Meldung gebündelt. Unterstützt sind die im Quellcode freigegebenen Apple-, Google- und Mozilla-Pushdienste. Auf dem Sperrbildschirm stehen weder Namen noch Notiztexte. Die Push-Zustellung ist von Gerät, Berechtigungen und Serverkonfiguration abhängig.

## Prüfung und Rückkehr

Zwei Mitglieder derselben Familie sowie ein getrenntes Konto testen. Lesekonten dürfen keine Beiträge ändern. Mit einem Testeintrag die Zustellung bei geschlossener App kontrollieren. Für die lokalen Tests dienen `python tests/international.py`, `node tests/push.cjs` und `node tests/family-sql.mjs` mit Playwright, Chromium und @electric-sql/pglite. Der SQL-Test verwendet eine leere lokale Datenbank mit nachgebildeten Rollen.

Zur Rückkehr den neuen Cronjob pausieren und den vollständigen Webstand 1.5.1 bereitstellen. Die neuen Tabellen können erhalten bleiben.

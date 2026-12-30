# Ernährungstagebuch für Android

[Neueste signierte APK](https://github.com/Schnielz87/Ern-hrungstagebuch/releases/latest/download/Ernaehrungstagebuch.apk) · [Versionen](https://github.com/Schnielz87/Ern-hrungstagebuch/releases)

## Persönliche Begrüßung

Die App heißt auf dem Android-Startbildschirm „Ernährungstagebuch“. Über dem Kalender steht „Hallo Gina“. Auch die tägliche Begrüßung beginnt mit „Hallo Gina“.

Unter **Einstellungen → Heutige Nachricht → Erneut anzeigen** kannst Du den heutigen Spruch mit seinem Bild beliebig oft nachlesen. Das geht auch nach einem Neustart. Das × oder die Zurücktaste bringt Dich wieder in die Einstellungen. Der nächste Spruch bleibt für den nächsten Nutzungstag reserviert.

Beim ersten Öffnen an einem Kalendertag erscheint eine von 366 selbst geschriebenen Tagesweisheiten mit einer von drei Landschaften. Sie sind mal derb und zweideutig, mal nachdenklich. Es handelt sich um eigene Sprüche. Das kleine × oben rechts oder die Android-Zurücktaste führt zum Tagebuch, auch bei einem noch offenen Entwurf.

Das Gerät speichert das zuletzt angezeigte lokale Datum und die nächste Position separat vom Tagebuch. Jeder neue Nutzungstag bringt einen neuen Spruch. Wer ein paar Tage aussetzt, verpasst keinen. Nach 366 Nutzungstagen geht es wieder von vorne los. Die Auswahl eines anderen Tages im Kalender löst keine Begrüßung aus. Texte und Grafiken sind in der APK enthalten.

## Eine Mahlzeit eintragen

1. Im Kalender den gewünschten Tag wählen. Die Pfeile wechseln die Woche, ein Tipp auf den Monat öffnet die Datumsauswahl.
2. Bei Frühstück, Mittagessen, Abendessen oder Zwischenmahlzeit auf die Kamera oder das Plus tippen. Mehrere Einträge pro Mahlzeit sind möglich.
3. Das erste Lebensmittel benennen, etwa „Brötchen“. Zutaten von Hand eintragen oder eine Zutatenliste fotografieren. Ein Bild aus der Galerie funktioniert ebenfalls.
4. Den Vorschlag mit dem Etikett vergleichen. Bei Bedarf „Ausschnitt wählen“ antippen und die Ecken um die Zutatenliste ziehen. Nach „Ausschnitt lesen“ lässt sich der neue Text korrigieren oder der vorherige wiederherstellen. „Übernehmen“ fügt Foto und Zutaten zum aktiven Lebensmittel hinzu. „Nur Foto“ speichert das Bild ohne Text.
5. Mit „+ Hinzufügen“ je einen Reiter für „Butter“ und „Marmelade“ anlegen. Jeder Reiter hat eigene Zutaten und Fotos. Über die Reiter lässt sich zwischen den Lebensmitteln wechseln.
6. Uhrzeit prüfen und bei „Reaktion“ **Noch offen**, **Nein** oder **Ja** wählen. Die Angabe gilt für die gesamte Mahlzeit. Bei „Ja“ können Beginn, Beschwerden und Stärke ergänzt werden. „Jetzt eintragen“ setzt die aktuelle Zeit.
7. Eintrag speichern. Zum Ändern oder Nachtragen auf den Eintrag tippen. Eine Reaktion an einem späteren Tag erscheint zusätzlich am Tag ihres Beginns.

## Tipps für die Zutatenliste

Die Zutaten möglichst nah, gerade und ohne Reflexionen fotografieren. Bei einer runden Dose können mehrere Bilder im selben Reiter helfen. Bei einem zweiten Foto lässt sich auswählen, ob die neuen Zutaten angehängt werden oder den bisherigen Text ersetzen. Ein Tipp auf ein gespeichertes Foto ermöglicht eine erneute Erkennung per Ausschnitt.

Die App sucht zuerst nach einer deutschen Zutatenliste. Sie filtert unter anderem Lagerung, Verpackung, Nährwertangaben und Spurenhinweise heraus. Erkennt sie keine plausible Liste, bleibt das Vorschlagsfeld leer. Bei unsicherer Erkennung kann die App Zutaten übersehen oder falsch lesen. Deshalb alle Vorschläge vor der Übernahme prüfen, auch bei fehlender Warnung. Für die spätere Auswertung einzelne Zutaten durch Kommas trennen.

Der Verlauf durchsucht auch Notizen und Beschwerden. Die Auswertung zählt jede gefundene Bezeichnung pro bewertetem Eintrag einmal. Schreibweisen, zusammengesetzte Produkte und Erkennungsfehler können das Ergebnis beeinflussen. Die App kann keine Unverträglichkeit feststellen. Bei Unklarheiten das Originaletikett prüfen.

## Daten und Updates

Die SQLite-Datenbank und die neu gespeicherten Fotokopien bleiben im privaten App-Speicher. Pro Eintrag sind bis zu 20 Lebensmittel mit jeweils bis zu sechs Fotos möglich. Beim Update von 1.0.0 bleiben bisherige Lebensmittel, Zutaten und Fotos zusammen im ersten Reiter. Bestehende Texte werden nicht automatisch neu ausgewertet oder überschrieben. Die Texterkennung nutzt das mitgelieferte lateinische Modell von ML Kit. Es gibt keinen Kontozwang und keine Synchronisierung von Tagebucheinträgen. Der optionale CSV-Export enthält Textdaten ohne Fotos. Er ist unverschlüsselt und dient der Auswertung, ein Rückimport ist nicht vorgesehen. Bei einer Deinstallation gehen die lokalen App-Daten verloren.

## Automatische Updateprüfung

Die Automatik ist standardmäßig eingeschaltet. Das Zahnrad öffnet die Einstellungen mit dem Schalter „Alle 24 Stunden automatisch prüfen“, dem Zeitpunkt der letzten erfolgreichen Prüfung und der manuellen Suche. Bestehende Einstellungen bleiben beim Update erhalten.

Nach jedem erfolgreichen Abruf plant die App die nächste Prüfung für 24 Stunden später. Ein Android-Hintergrundauftrag mit Netzwerkbedingung bleibt über einen Neustart des Handys hinweg erhalten. Android kann ihn bei Energiesparen oder fehlendem Netz verschieben. Bei einem Fehler wird die Prüfung wiederholt. Beim Öffnen oder während der Nutzung holt die App eine fällige Prüfung nach. Nach einem erzwungenen Stopp die App einmal wieder öffnen.

Eine neue Version erscheint als Hinweis in der App, bei geschlossener App beim nächsten Öffnen nach dem Tagesgruß. „Später“ unterdrückt weitere automatische Hinweise auf dieselbe Version für 24 Stunden. Eine neuere Version kann direkt angezeigt werden. Im Hintergrund werden nur die öffentlichen Versionsangaben von GitHub abgerufen. Es werden keine Tagebuchdaten übertragen.

Download und Installation benötigen jeweils eine Bestätigung. Der Updater prüft Quelle, Größe, sofern verfügbar den SHA-256-Wert des Release-Assets, Paketname, Versionsnummer und das Signaturzertifikat. Android kann zusätzlich eine Freigabe für die Installation aus dieser Quelle verlangen. Updates über die bestehende Installation erhalten die Daten.

## Entwicklung

* Android ab Version 9 (API 28). ARM64, ARMv7 und x86_64.
* JDK 17 oder 21, Android SDK 35 mit Build Tools 35.0.0, Node.js ab 20 für die Tests.
* Debug und Release verwenden verschiedene Paketnamen. Debug-Builds dienen ausschließlich zur Entwicklung.

```sh
node --test tests/*.test.cjs
./gradlew :app:testReleaseUnitTest :app:lintRelease :app:assembleRelease
./gradlew :app:connectedDebugAndroidTest
```

Der letzte Befehl setzt einen Testemulator voraus. Die Gerätetests prüfen manuelle Einträge, die lokale Texterkennung von Testetiketten und Ausschnitten sowie drei Lebensmittel mit eigenen Fotos nach Wiederherstellung eines Entwurfs und Speichern. Weitere Tests decken den ersten Start, den Tageswechsel, die Zurücktaste und das Schließen der Begrüßung ab. Der zusätzliche Release-Test installiert Version 1.0.0 auf einem frischen Emulator, erfasst ein Lebensmittel und aktualisiert auf die neue signierte APK.

## Eine neue Version veröffentlichen

In `app/build.gradle` die Version erhöhen. Für `1.2.3` gilt `versionCode = 1 * 10000 + 2 * 100 + 3`. Neben- und Patchversion liegen jeweils zwischen 0 und 99. Die Hinweise in `CHANGELOG.md` aktualisieren und den getesteten Stand auf `main` speichern.

Die private Signiersicherung außerhalb des Repositories ablegen. Der öffentliche Zertifikat-Fingerabdruck steht in `signing-cert.sha256`. Ein fremder Schlüssel ist für Updates ungeeignet.

```sh
export DIARY_SIGNING_DIR=/privater/pfad/zur/signierung
bash tools/release.sh
# Nach Freigabe mit angemeldeter GitHub CLI
bash tools/release.sh --publish
```

Die Ausgabe befindet sich in `app/build/distribution/`. Veröffentlicht wird die Datei `Ernaehrungstagebuch.apk` mit einem Tag wie `v1.3.2`. Alternativ kann der Workflow eine bereits lokal signierte APK aus einem eigenen Branch `apk/v1.3.2` veröffentlichen. Sein letzter Commit darf nur `distribution/` ergänzen. Dort liegen die APK (oder fortlaufende Teile `part-000`, `part-001` usw.) und die zugehörige `Ernaehrungstagebuch.apk.sha256`. Der Workflow prüft die Signatur vor der Veröffentlichung und setzt das Tag auf den Quellstand vor dem Auslieferungscommit. Es werden keine privaten Schlüssel im Repository benötigt.

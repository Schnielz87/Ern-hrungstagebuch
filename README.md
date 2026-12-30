# Ernährungstagebuch für Android

[Neueste signierte APK](https://github.com/Schnielz87/Ern-hrungstagebuch/releases/latest/download/Ernaehrungstagebuch.apk) · [Versionen](https://github.com/Schnielz87/Ern-hrungstagebuch/releases)

## Eine Mahlzeit eintragen

1. Im Kalender den gewünschten Tag wählen. Die Pfeile wechseln die Woche, ein Tipp auf den Monat öffnet die Datumsauswahl.
2. Bei Frühstück, Mittagessen, Abendessen oder Zwischenmahlzeit auf die Kamera oder das Plus tippen. Mehrere Einträge pro Mahlzeit sind möglich.
3. Das Etikett bei gutem Licht fotografieren, ein Bild auswählen oder das Essen selbst eintragen. Im Feld „Zutaten“ lässt sich der erkannte Text korrigieren. Für die spätere Auswertung einzelne Zutaten durch Kommas trennen.
4. Uhrzeit prüfen und bei „Reaktion“ **Noch offen**, **Nein** oder **Ja** wählen. Bei „Ja“ können Beginn, Beschwerden und Stärke ergänzt werden. „Jetzt eintragen“ setzt die aktuelle Zeit.
5. Speichern. Zum Ändern oder Nachtragen auf den Eintrag tippen. Eine Reaktion an einem späteren Tag erscheint zusätzlich am Tag ihres Beginns.

Der Verlauf durchsucht auch Notizen und Beschwerden. Die Auswertung zählt jede gefundene Bezeichnung pro bewertetem Eintrag einmal. Schreibweisen, zusammengesetzte Produkte und Erkennungsfehler können das Ergebnis beeinflussen. Die App kann keine Unverträglichkeit feststellen. Bei Unklarheiten das Originaletikett prüfen.

## Daten und Updates

Die SQLite-Datenbank und die neu gespeicherten Fotokopien bleiben im privaten App-Speicher. Eine erfasste Mahlzeit kann bis zu sechs Fotos enthalten. Die Texterkennung nutzt das mitgelieferte lateinische Modell von ML Kit. Es gibt keinen Kontozwang und keine Synchronisierung von Tagebucheinträgen. Der optionale CSV-Export enthält Textdaten ohne Fotos. Er ist unverschlüsselt und dient der Auswertung, ein Rückimport ist nicht vorgesehen. Bei einer Deinstallation gehen die lokalen App-Daten verloren.

Das Zahnrad öffnet die Einstellungen. Die App fragt bei aktivierter Automatik beim Start höchstens einmal am Tag nach einem erfolgreichen Abruf die neueste stabile GitHub-Version ab. Die Prüfung kann jederzeit manuell gestartet werden. Download und Installation benötigen jeweils eine Bestätigung. Der Updater prüft Quelle, Größe, sofern verfügbar den SHA-256-Wert des Release-Assets, Paketname, Versionsnummer und das Signaturzertifikat. Android kann zusätzlich eine Freigabe für die Installation aus dieser Quelle verlangen. Updates über die bestehende Installation erhalten die Daten.

## Entwicklung

* Android ab Version 9 (API 28). ARM64, ARMv7 und x86_64.
* JDK 17 oder 21, Android SDK 35 mit Build Tools 35.0.0, Node.js ab 20 für die Tests.
* Debug und Release verwenden verschiedene Paketnamen. Debug-Builds dienen ausschließlich zur Entwicklung.

```sh
node --test tests/*.test.cjs
./gradlew :app:testReleaseUnitTest :app:lintRelease :app:assembleRelease
./gradlew :app:connectedDebugAndroidTest
```

Der letzte Befehl setzt einen Testemulator voraus. Die Gerätetests prüfen den Erhalt eines manuellen Eintrags beim Neustart der Aktivität und die lokale Texterkennung eines Testetiketts über eine Content-URI.

## Eine neue Version veröffentlichen

In `app/build.gradle` die Version erhöhen. Für `1.2.3` gilt `versionCode = 1 * 10000 + 2 * 100 + 3`. Neben- und Patchversion liegen jeweils zwischen 0 und 99. Die Hinweise in `CHANGELOG.md` aktualisieren und den getesteten Stand auf `main` speichern.

Die private Signiersicherung außerhalb des Repositories ablegen. Der öffentliche Zertifikat-Fingerabdruck steht in `signing-cert.sha256`. Ein fremder Schlüssel ist für Updates ungeeignet.

```sh
export DIARY_SIGNING_DIR=/privater/pfad/zur/signierung
bash tools/release.sh
# Nach Freigabe mit angemeldeter GitHub CLI
bash tools/release.sh --publish
```

Die Ausgabe befindet sich in `app/build/distribution/`. Veröffentlicht wird die Datei `Ernaehrungstagebuch.apk` mit einem Tag wie `v1.0.0`. Alternativ kann der Workflow eine bereits lokal signierte APK aus einem eigenen Branch `apk/v1.0.0` veröffentlichen. Sein letzter Commit darf nur `distribution/` ergänzen. Dort liegen die APK (oder fortlaufende Teile `part-000`, `part-001` usw.) und die zugehörige `Ernaehrungstagebuch.apk.sha256`. Der Workflow prüft die Signatur vor der Veröffentlichung und setzt das Tag auf den Quellstand vor dem Auslieferungscommit. Es werden keine privaten Schlüssel im Repository benötigt.

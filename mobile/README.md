# DMS-App auf deinem Handy testen

Du brauchst **Docker Desktop**, **Node.js 24 LTS** und **Expo Go** auf deinem Android-Handy oder iPhone. Rechner und Handy müssen im selben lokalen Netzwerk sein.

## 1. Backend starten

Klone das Repository oder hole den neuesten Stand des Branches mit dem Ordner `mobile/`. Öffne **PowerShell im Hauptordner `DocumentManagementSystem`**, dort wo `docker-compose.yml` liegt.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build
docker compose ps
```

Für die **Gemini-Zusammenfassung** trägst du vor dem Start deinen eigenen Schlüssel in der `.env` unter `GEMINI_API_KEY` ein. Upload, Suche, PDF-Vorschau und Löschen kannst du auch mit dem Platzhalter testen. Die `.env` bleibt lokal.

## 2. App starten

Führe in derselben PowerShell aus:

```powershell
cd mobile
npm.cmd ci
npm.cmd start
```

Lass das Fenster offen. Scanne den QR-Code auf Android in **Expo Go**, auf dem iPhone mit der **Kamera**.

Führe am Rechner in einem zweiten Fenster `ipconfig` aus und suche die **IPv4-Adresse** unter dem aktiven WLAN- oder Ethernet-Adapter. Wenn sie zum Beispiel `192.168.0.50` lautet, gib in der App **`http://192.168.0.50:8080`** ein und tippe auf **Verbinden**. Verwende deine eigene IP-Adresse.

## 3. Funktionen ausprobieren

1. Tippe auf **PDF hochladen** und wähle ein kurzes Test-PDF mit gut lesbarem Text aus. Die Detailseite öffnet sich nach dem Upload automatisch.
2. Tippe auf **PDF öffnen**, um die Originaldatei anzusehen.
3. Warte kurz auf die OCR. Gehe zur Dokumentliste zurück und suche nach einem Wort aus dem PDF mit mindestens drei Zeichen.
4. Wenn Gemini konfiguriert ist, öffne die Details und tippe auf **Aktualisieren**. Unter **Zusammenfassung** erscheint der Text, sobald der Worker ihn gespeichert hat. Bei einem endgültig fehlgeschlagenen Gemini-Auftrag brauchst du für den nächsten Versuch einen neuen Upload.
5. Tippe beim Testdokument auf **Dokument löschen**, bestätige und prüfe, ob es aus der Liste verschwunden ist.

Für Tests mit aktivem Gemini nutze ein PDF ohne persönliche Daten. Der Worker sendet den erkannten Text an Google.

## Wenn etwas hängen bleibt

- **App verbindet sich nicht:** Öffne am Handy `http://<deine-ip>:8080/api/documents` im Browser. Wenn kein JSON erscheint, prüfe Docker, die IP, das gemeinsame Netzwerk und ob die Windows-Firewall Verbindungen auf Port 8080 im privaten Netzwerk zulässt.
- **QR-Code öffnet die App nicht:** Prüfe gemeinsames Netzwerk und Expo-Go-Version. Auf dem iPhone melde dich bei Bedarf in Expo Go und am Rechner mit demselben Expo-Konto an.
- **Zusammenfassung bleibt leer:** Führe im Hauptordner `docker compose logs --tail 80 ocrworker genai-worker rest` aus. Bei Gemini-HTTP-503 kannst du die übrigen Funktionen weiter testen.

## Lokale Code-Checks

```powershell
npm.cmd run typecheck
npm.cmd run lint
```

# Lookbook

Dein persönliches Outfit-Lookbook als App für das iPhone. Kein Konto, kein Server, keine laufenden Kosten. Fotos und Daten liegen nur auf deinem iPhone.

## Am Computer starten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.

```bash
npm install
```

```bash
npm run dev
```

Öffne danach die angezeigte Adresse, zum Beispiel `http://localhost:5173/lookbook/`.

## Veröffentlichen (GitHub Pages, kostenlos)

1. Lege auf GitHub ein **öffentliches** Repository mit dem Namen `lookbook` an. Im Gratis-Tarif funktioniert Pages nur mit öffentlichen Repositorys. Öffentlich ist nur der Programmcode, nie deine Fotos.
2. Öffne im Repository **Settings → Pages** und wähle bei **Source** den Eintrag **GitHub Actions**.
3. Lade den Code auf den Branch `main` hoch. Der Workflow testet, baut und veröffentlicht die App von selbst.
4. Deine Adresse lautet `https://DEIN-GITHUB-NAME.github.io/lookbook/`.

**Ändere diese Adresse danach nicht mehr.** Deine Daten hängen an ihr. Ein neuer Repository-Name, ein neuer GitHub-Name oder eine eigene Domain bedeuten für das iPhone eine neue, leere App. Falls es doch sein muss: vorher Backup erstellen, an der neuen Adresse wiederherstellen.

Updates: Lade neuen Code auf `main` hoch. Die App zeigt beim nächsten Öffnen „Neue Version bereit“. Deine Daten bleiben erhalten.

## Auf dem iPhone installieren

1. Öffne die Adresse in **Safari**.
2. Tippe auf **Teilen** und dann auf **Zum Home-Bildschirm**. Lass **Als Web-App öffnen** eingeschaltet, falls iOS das anzeigt.
3. Öffne Lookbook ab jetzt **nur über das Symbol** auf dem Home-Bildschirm. Safari und die installierte App haben getrennte Speicher.
4. Tippe oben auf die Wetterzeile und erlaube den Standort. Er wird auf etwa 10 km gerundet und nur an Open-Meteo geschickt.
5. Importiere 15 bis 20 Lieblingsoutfits.

Die Erinnerung (Montag bis Donnerstag, 6:30 Uhr) richtest du einmal in der App „Kurzbefehle“ ein. Die Anleitung steht in Lookbook unter **Mehr → Erinnerung einrichten**.

## Backup

**Löschst du die App vom Home-Bildschirm, löscht iOS auch alle Outfits.** Nur ein Backup schützt davor.

- **Sichern:** Mehr → Backup erstellen → In Dateien sichern → iCloud Drive. Nach 30 Tagen erinnert dich die Startseite.
- **Wiederherstellen:** Mehr → Aus Backup wiederherstellen → ZIP-Datei wählen. Vorhandene Daten werden nach einer Warnung ersetzt. Ist die Datei beschädigt, bleibt alles, wie es war.

Gib die ZIP-Datei unverändert zurück in die App, also nicht entpacken und neu packen. Sie enthält deine Fotos unverschlüsselt.

Fotos, die du direkt in Lookbook aufnimmst, landen nicht in der Fotos-App. Sie liegen nur in Lookbook und in deinen Backups.

## Für spätere Änderungen

| Was | Wo |
| --- | --- |
| Datenbank und Regeln für Updates ohne Datenverlust | `src/daten/db.ts` |
| Backup-Format | `src/daten/backup.ts` |
| Ansichten | `src/ansichten/` |
| Basispfad, App-Name, erlaubte Adressen | `vite.config.ts` |

Tests der Datenlogik:

```bash
npm test
```

Die Browsertests in `tests/e2e/` laufen gegen den fertigen Build (`npm run build`) und brauchen zusätzlich Playwright mit Chromium, zum Beispiel `node tests/e2e/backup.cjs`.

# Delta Dore Lifedomus

Steuern Sie Ihre **Delta Dore Lifedomus**-Box aus Gladys, vollständig in Ihrem Heimnetz (ohne Cloud).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Delta Dore Lifedomus** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Adresse der Box**: IP-Adresse oder Hostname der Box (die Integration nutzt HTTPS auf Port 8443, das Zertifikat der Box ist selbstsigniert und wird bei der ersten Verbindung gemerkt);
- **Benutzer**: der Spitzname eines Benutzers der Box (die Schaltfläche **Benutzer auflisten** zeigt sie an);
- **Passwort**: das Passwort dieses Benutzers.

Nutzen Sie **Verbindung testen** und speichern Sie: die Integration liest die Box und zeigt ihren Status.

## Geräte

Die Geräte der Box werden automatisch erkannt:

- **Lichter**: Ein/Aus, mit Helligkeit bei Dimmern (RGB-Streifen nur Ein/Aus);
- **Rollläden**: öffnen, schließen, stoppen und Position (100 % = offen in Gladys);
- **Melder**: Bewegung, Rauch, Öffnung und Leck, nur lesbar;
- **Taster**: werden aus Gladys gedrückt.

Die Zustände werden alle 15 Sekunden und nach jedem Befehl aktualisiert.

## Szenen und Dashboards

**Auslöser**

- _Melder ausgelöst_: ein Melder wechselt von Ruhe zu ausgelöst (Filter nach Melder; Variablen: Name des Melders und Raum);
- _Verbindung der Box geändert_: die Box geht offline oder ist wieder online.

**Aktionen**

- _Taster drücken_;
- _Rollladen steuern_: öffnen, schließen oder stoppen;
- _Geräte aktualisieren_: liefert die Anzahl der gefundenen Geräte.

**Widget**: _Lifedomus-Box_ zeigt die Verbindung, die eingeschalteten Lichter, die offenen Rollläden und die ausgelösten Melder, mit einer Schaltfläche zum Aktualisieren.

## Einschränkungen

Thermostate, Alarmanlage, Energiezähler und RGB-Farben der Home-Assistant-Integration werden noch nicht unterstützt. Echtzeit-Benachrichtigungen (SSH) werden nicht genutzt: die Box wird regelmäßig abgefragt.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-delta-dore-lifedomus/issues).

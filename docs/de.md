# Sendungsverfolgung (17TRACK, DHL)

Verfolge in Gladys deine Sendungen **aller Zusteller**, im Inland wie im Ausland: DHL, Deutsche Post, Hermes, GLS,
DPD, UPS, FedEx, Mondial Relay, die Postdienste der ganzen Welt, Sendungen aus China und mehr als 3.000 weitere, wie
die Apps zur Sendungsverfolgung.

> **Ohne 17TRACK- oder DHL-Konto entwickelt**: Die Antworten beider APIs wurden zuerst nach ihrer Dokumentation
> simuliert. Die Verfolgung über 17TRACK ist seitdem mit einem echten Konto getestet (Dezember 2026); DHL wartet noch
> auf erste Rückmeldungen. Rückmeldungen sind im [Gladys-Forum](https://community.gladysassistant.com/) willkommen.

Für deine **La-Poste-, Colissimo- und Chronopost**-Sendungen nimm lieber die Integration
[La Poste](https://github.com/guim31/gladys-laposte) (`guim31/gladys-laposte`), die die offizielle API von La Poste
liest.

Diese Integration ist weder mit den Zustellern noch mit 17TRACK verbunden.

## Was die Integration macht

- Du fügst deine Sendungen **im Widget „Meine Sendungen“** deines Dashboards hinzu, änderst und entfernst sie:
  Sendungsnummer, Postleitzahl der Lieferadresse, Zusteller und Name („Laufschuhe“). Auch die Aktion „Sendung verfolgen“
  der Konfiguration oder einer Szene fügt eine hinzu, zum Beispiel aus dem Betreff einer Mail.
- Der Zusteller wird an der Nummer erkannt oder aus einer Liste gewählt. Die Postleitzahl ist **Pflicht für Mondial
  Relay** und hilft bei GLS, DPD, Colis Privé, Geodis, Asendia, DHL Paket und Bpost.
- Zwei Quellen, jede mit ihrem kostenlosen Schlüssel:
  - **DHL** über seine offizielle API, für DHL- und Deutsche-Post-Nummern;
  - **17TRACK** für alles andere: Es erkennt den Zusteller und fasst die Schritte aller Zusteller der Strecke zu
    einem einzigen Verlauf zusammen.
- Der Status ist **für alle Zusteller gleich**: angekündigt, unterwegs, in Zustellung, abholbereit, Problem,
  zugestellt. Der Originaltext des Zustellers bleibt in den Details sichtbar.
- Jede Sendung wird ein **Gerät** in Gladys: Status, letzter Schritt, Ort, Datum, Zusteller und voraussichtliches
  Zustelldatum.
- Drei Szenen-Auslöser (in Zustellung, zugestellt, Sendung braucht dich) und drei Szenen-Aktionen (Sendung verfolgen,
  Sendung nicht mehr verfolgen, meine Sendungen lesen).
- Höchstens 10 verfolgte Sendungen. Eine zugestellte Sendung wird nach 7 Tagen von selbst archiviert (einstellbar).

## Voraussetzungen

- Gladys 5.2.0 oder neuer (die Formulare des Widgets), mit Internetzugang.
- Mindestens einer der beiden kostenlosen Schlüssel:
  - **17TRACK** (alle Zusteller): Lege ein Konto auf [api.17track.net](https://api.17track.net/en) an und kopiere
    den Schlüssel unter **Settings → Security → Access key**. Wenn du die IP-Freigabeliste aktivierst, trage die
    öffentliche Adresse deines Routers ein, sonst lehnt 17TRACK den Schlüssel ab.
  - **DHL** (DHL- und Deutsche-Post-Sendungen): Lege ein Konto auf [developer.dhl.com](https://developer.dhl.com/)
    an, erstelle eine App mit der API **Shipment Tracking - Unified** und kopiere ihren **API Key** (nicht das
    Secret).
- Beide zusammen geben das beste Ergebnis: DHL liest seine Sendungen direkt, 17TRACK erledigt den Rest.

## Konfiguration

Installiere die Integration über **Integrationen → Von GitHub installieren** mit der Adresse
`https://github.com/guim31/gladys-colis` und öffne dann ihre Konfiguration.

| Einstellung                    | Standard    | Zweck                                                                       |
| ------------------------------ | ----------- | --------------------------------------------------------------------------- |
| 17TRACK-API-Schlüssel          | (leer)      | Dein 17TRACK-Schlüssel. Er erscheint nie in den Protokollen.                |
| DHL-API-Schlüssel              | (leer)      | Der API Key deiner DHL-App. Er erscheint nie in den Protokollen.            |
| Zugestellte Sendungen behalten | 7 Tage      | Eine zugestellte Sendung wird nach dieser Frist archiviert (1 bis 30 Tage). |
| Sprache                        | Französisch | Sprache der Status, der Funktionsnamen neuer Geräte und der Meldungen.      |

Die Aktionen der Konfiguration:

- **Sendung verfolgen**: die Sendungsnummer (Leerzeichen, Punkte und Bindestriche sind erlaubt) und ein optionaler
  Name. Die Sendung wird sofort gelesen. Dieselbe Nummer mit einem anderen Namen benennt die Sendung um. Lege danach
  ihr Gerät im Tab **Entdecken** an.
- **Sendung nicht mehr verfolgen**: nach Name oder Nummer. Das Gerät bleibt in Gladys: Lösche es auf der Geräteseite.
- **Sendungen jetzt lesen**: liest sofort jede Sendung unterwegs, prüft die Schlüssel und zeigt das verbleibende
  17TRACK-Kontingent und die heute verbrauchten DHL-Abfragen.

„Sendung verfolgen“ hat weder Zusteller noch Postleitzahl: Für Mondial Relay nimm die Schaltfläche „Hinzufügen“
des Widgets.

## Kontingente und Lesetakt

Die Integration liest jede Sendung in einem Takt, der ihrem Status folgt, ohne je die kostenlosen Angebote zu
überschreiten:

| Status                      | Lesen                                                                  |
| --------------------------- | ---------------------------------------------------------------------- |
| Gerade hinzugefügt          | sofort, dann 2 Stunden lang alle 15 Minuten, solange sie unbekannt ist |
| In Zustellung               | alle 15 Minuten                                                        |
| Unterwegs, Problem          | jede Stunde                                                            |
| Abholbereit, noch unbekannt | alle 2 Stunden                                                         |
| Angekündigt                 | alle 3 Stunden                                                         |
| Zugestellt                  | nie wieder                                                             |

- **17TRACK** fragt die Zusteller selbst ab: Das erste Ergebnis kommt wenige Sekunden nach der Registrierung
  (manchmal nach mehr als 5 Minuten), danach fragt 17TRACK den Zusteller nur **alle 6 bis 12 Stunden** erneut (alle
  24 Stunden nach der Zustellung). Eine Sendung kann also mehrere Stunden „Noch unbekannt“ bleiben.
- **17TRACK-Kontingent**: Nur die **Registrierung** einer Nummer verbraucht Kontingent, einmal pro Sendung; die
  folgenden Abfragen sind kostenlos und gebündelt (40 Nummern pro Anfrage, höchstens 3 Anfragen pro Sekunde). Das
  kostenlose Angebot gibt eine begrenzte Zahl von Registrierungen: Laut dem Hilfe-Center von 17TRACK einmalig 200
  Nummern für seit Januar 2026 eröffnete Konten (100 pro Monat bei älteren Konten). Die Aktion „Sendungen jetzt
  lesen“ zeigt, was übrig ist.
- **„Bearbeiten“ und das Kontingent**: Nur den Zusteller zu ändern ist kostenlos (17TRACK ändert ihn an der
  Registrierung, höchstens 5-mal). Die Postleitzahl hinzuzufügen, zu ändern oder zu entfernen, zur automatischen
  Erkennung zurückzukehren oder ein Zustellerwechsel, den 17TRACK ablehnt, löscht die Nummer bei 17TRACK und
  registriert sie neu: **1 Nummer des Kontingents**.
- **DHL**: Das kostenlose Angebot erlaubt 250 Abfragen pro Tag und eine alle 5 Sekunden. Die Integration hört bei
  240 pro Tag auf, hält 5 Sekunden Abstand und verlangsamt den Takt, wenn sich viele DHL-Sendungen den Tag teilen.
  Sind die 240 Abfragen erreicht, warten die DHL-Sendungen bis zum nächsten Tag (Mitternacht UTC).

## Die Geräte

Ein Gerät pro Sendung, nach der Sendung benannt („Laufschuhe (00340434292135100186)“), im Tab **Entdecken**
anzulegen. Seine Funktionen, alle nur lesend:

| Funktion                    | Inhalt                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| Status                      | Nicht gelesen, Noch unbekannt, Angekündigt, Unterwegs, In Zustellung, Abholbereit, Problem, Zugestellt |
| Letzter Schritt             | Der Text des Zustellers, wie er ihn sendet                                                             |
| Ort                         | Der Ort des letzten Schritts                                                                           |
| Datum des Schritts          | Datum und Uhrzeit des letzten Schritts                                                                 |
| Zusteller                   | DHL Paket, Deutsche Post, UPS, Cainiao…                                                                |
| Voraussichtliche Zustellung | Das vom Zusteller angekündigte Datum, falls vorhanden                                                  |

Ein Strich (—) steht für eine Angabe, die der Zusteller nicht macht. Die Funktionsnamen nehmen die Sprache an, die
beim Anlegen des Geräts eingestellt ist.

Wird die Sendung archiviert, verlässt sie den Tab „Entdecken“, aber ihr Gerät bleibt mit seinen letzten Werten in
Gladys: Lösche es, wenn du es nicht mehr brauchst (Gladys lässt eine Integration kein Gerät löschen).

## Das Widget

Füge das Widget **Meine Sendungen** zu deinem Dashboard hinzu. Von oben nach unten:

- **Vier Kacheln**: die Sendungen zugestellt, abholbereit, in Zustellung und unterwegs. Die Einstellung
  **Sendungsübersicht** des Widgets blendet sie aus, damit alles andere Platz hat.
- **Die Liste**, höchstens 8 Sendungen: zuerst die abholbereiten, die mit Problem und die in Zustellung, dann die
  anderen. Jede Zeile zeigt „Name · Zusteller“, das Datum des letzten Schritts und ein farbiges Status-Abzeichen. Ein
  Tippen öffnet die Details: Zusteller, Nummer, erwartetes Lieferdatum, Verlauf der Schritte und ein Link zur
  Verfolgungsseite.
- **Eine Textzeile**: die Sendungen, die die Liste nicht zeigen kann, oder ein abgelehnter Schlüssel, ein erreichtes
  Kontingent, ein Dienst, der nicht antwortet.
- **Eine Zeile „Sendungen mit Problem“** mit ihrer Zahl, nur wenn es welche gibt.
- **Die Schaltflächen**:
  - **Hinzufügen**: Sendungsnummer, Postleitzahl der Lieferadresse, Zusteller (automatisch erkennen oder ein
    Zusteller der Liste: zuerst französische, dann europäische, dann Amazon, UPS, FedEx und DHL Express) und ein
    optionaler Name. Eine schon verfolgte Nummer änderst du mit „Bearbeiten“.
  - **Bearbeiten**: Wähle eine Sendung; dann erscheint 3 Minuten lang eine Schaltfläche **Bearbeiten: <Name>** mit
    ihrem schon ausgefüllten Formular: Postleitzahl, Zusteller, Name und das Feld **Diese Sendung nicht mehr
    verfolgen**.

Gladys begrenzt ein Widget auf 8 Elemente: Mit den Kacheln bleibt unter der Liste ein einziger Platz. Er geht in
dieser Reihenfolge an die Schaltfläche „Bearbeiten: <Name>“, an die Textzeile, wenn ein Schlüssel oder ein Kontingent
Probleme macht, an die Zeile „Sendungen mit Problem“, dann an die Zeile der nicht gezeigten Sendungen. Ohne die
Kacheln wird alles angezeigt.

Eine Sendung, deren Zusteller 17TRACK nicht erkennt, trägt das Abzeichen **Nicht erkannt** und die Zeile „Zusteller
unbekannt: siehe „Bearbeiten““: Wähle ihren Zusteller mit „Bearbeiten“, sie wird sofort neu registriert. Sonst
versucht es die Integration 24 Stunden später erneut.

## Szenen-Auslöser

| Auslöser                       | Wann                                                                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Eine Sendung ist in Zustellung | Der Fahrer hat die Sendung für die heutige Tour.                                                                                       |
| Eine Sendung ist zugestellt    | Der Zusteller meldet die Sendung als zugestellt (nicht bei einer beim Hinzufügen schon zugestellten).                                  |
| Eine Sendung braucht dich      | Die Sendung wartet an einer Abholstelle oder Packstation oder hat ein Problem (Zustellung gescheitert, Zoll, Verspätung, Rücksendung). |

Jeder Auslöser lässt sich auf eine Sendung beschränken (leer: alle Sendungen). „Eine Sendung braucht dich“ lässt sich
auch auf einen Grund beschränken: „Abholbereit“ oder „Problem“. Die an die Szenen-Aktionen übergebenen Angaben: Name
der Sendung, Nummer, Zusteller, Status, letzter Schritt, Ort und Verfolgungsseite (und der Grund).

Ein Auslöser feuert einmal pro Statuswechsel: Ein Neustart von Gladys oder der Integration löst ihn nicht erneut aus.

## Szenen-Aktionen

- **Sendung verfolgen**: fügt eine Sendung hinzu. Das Nummernfeld nimmt auch einen ganzen Text, etwa den Betreff
  einer Versandbestätigung: Die erste Sendungsnummer darin wird verwendet. Ergebnisse: Nummer, Name, Status,
  Zusteller und „Neue Sendung“ (1 oder 0).
- **Sendung nicht mehr verfolgen**: nach Name oder Nummer. Ergebnis „Entfernt“: 1, oder 0, wenn keine Sendung passt.
- **Meine Sendungen lesen**: ein Satz wie „Du hast 2 Sendungen unterwegs: Schuhe, heute in Zustellung; Buch,
  abholbereit.“ und die Zahl der Sendungen unterwegs, in Zustellung, abholbereit und mit Problem.

## Szenenbeispiele

- **Der Fahrer kommt**: Auslöser „Eine Sendung ist in Zustellung“, Aktion „Nachricht senden“: „Die Sendung {Name
  der Sendung} kommt heute ({Zusteller})“. Füge eine Anwesenheitsbedingung hinzu, um nur zu warnen, wenn niemand zu
  Hause ist.
- **An die Packstation denken**: Auslöser „Eine Sendung braucht dich“, Grund „Abholbereit“, dann eine Nachricht
  „{Name der Sendung} wartet auf dich: {letzter Schritt}“.
- **Überblick am Morgen**: Zeitauslöser um 8 Uhr, Aktion „Meine Sendungen lesen“, dann „Nur fortfahren, wenn“
  Sendungen unterwegs > 0, und eine Sprachansage des Satzes.
- **Automatische Verfolgung aus deinen Mails**: Gib mit einer Mail-Integration den Betreff der Versandmail an die
  Aktion „Sendung verfolgen“ weiter.

## Fehlerbehebung

- **„17TRACK lehnt den API-Schlüssel ab“**: Prüfe den Schlüssel (Settings → Security). Ist bei 17TRACK die
  IP-Freigabeliste aktiv, trage die öffentliche Adresse deines Routers ein oder schalte sie ab.
- **„DHL lehnt den API-Schlüssel ab“**: Kopiere den **API Key** der App (nicht das „API Secret“) und prüfe, dass die
  App die API „Shipment Tracking - Unified“ hat.
- **„Mondial Relay braucht die Postleitzahl der Lieferadresse“**: Mondial Relay gibt die Verfolgung nur mit der
  Postleitzahl der Lieferadresse heraus; trage sie im Formular ein.
- **Eine Sendung bleibt „Noch unbekannt“**: Der Absender hat das Etikett erstellt, die Sendung aber noch nicht
  übergeben, oder 17TRACK hat den Zusteller noch nicht abgefragt (alle 6 bis 12 Stunden). Die Integration versucht es
  weiter und archiviert die Nummer nach 30 Tagen.
- **Eine Sendung „Nicht erkannt“**: 17TRACK weiß nicht, welcher Zusteller es ist. Wähle ihn mit „Bearbeiten“, mit der
  Postleitzahl, wenn der Zusteller sie verlangt.
- **„17TRACK-Kontingent erreicht“**: Auf deinem Konto sind keine kostenlosen Registrierungen mehr übrig; schon
  verfolgte Sendungen werden weiter gelesen. Entferne die Sendungen, die du nicht mehr brauchst.
- **„DHL-Abfragen für heute aufgebraucht“**: Die 240 Abfragen des Tages sind gemacht; die DHL-Sendungen gehen um
  Mitternacht UTC weiter.
- **„Es werden schon 10 Sendungen verfolgt“**: Die älteste zugestellte Sendung macht von selbst Platz; ohne
  zugestellte Sendung entferne eine mit „Bearbeiten“.
- **Das Gerät zeigt nichts**: Lege es im Tab „Entdecken“ an und warte auf die nächste Abfrage oder nutze „Sendungen
  jetzt lesen“.
- Für mehr Details stelle die Protokollstufe auf `debug` (Variable `LOG_LEVEL=debug`): Jedes Lesen wird dort
  beschrieben, ohne je die Schlüssel zu zeigen.

## Grenzen

- DHL ist noch nicht mit einem echten Konto getestet: Seine Antworten sind nach seiner Dokumentation simuliert.
- Die DHL-Status „In Zustellung“ und „Abholbereit“ werden aus dem Text des Schritts abgeleitet (Englisch oder
  Deutsch): Eine neue Formulierung kann als „Unterwegs“ eingestuft bleiben.
- Die Texte der Schritte bleiben in der Sprache des Zustellers.
- Die Auslöser folgen dem Lesetakt und dem von 17TRACK: „in Zustellung“ kann mehrere Stunden nach der Übernahme durch
  den Fahrer kommen.
- Höchstens 10 verfolgte Sendungen. Ein Update von 1.0 archiviert die Sendungen über 10 (die zugestellten, dann die
  ältesten): Wenn du die Nummer erneut hinzufügst, kommt eine mit ihrem Verlauf zurück.
- UPS, FedEx und USPS haben auch offizielle APIs, sie verlangen aber ein Geschäftskonto und eine
  OAuth-Authentifizierung: Diese Zusteller laufen über 17TRACK.
- PostNL steht nicht in der Liste: 17TRACK verlangt dafür das Land zusätzlich zur Postleitzahl. Zusteller, die eine
  Telefonnummer verlangen, werden nicht unterstützt.

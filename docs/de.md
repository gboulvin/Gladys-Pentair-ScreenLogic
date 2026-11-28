# Pentair ScreenLogic

## Überblick

Diese Integration verbindet Gladys mit einem **Pentair ScreenLogic**-Gateway,
der Box, die die Pool- und Whirlpool-Steuerungen IntelliTouch, EasyTouch und
SunTouch mit dem Netzwerk verbindet. Gladys steuert und überwacht dann Ihren
Pool:

- **Kreise**: Jeder in der ScreenLogic-App angezeigte Kreis (Filterpumpe,
  Reiniger, Beleuchtung, Wasserfall, Düsen…) wird zu einem Gladys-Gerät, das
  Sie ein- und ausschalten können. Beleuchtungen werden als Lampen angelegt,
  die anderen Kreise als Schalter.
- **Pool und Whirlpool**: Wassertemperatur, Heiz-Sollwert, Heizmodus (aus,
  Solar, Solar bevorzugt, Heizung) und ob die Heizung läuft.
- **Lufttemperatur**, gemessen von der Steuerung.
- **Farbscheinwerfer** (IntelliBrite, SAm, SAL, MagicStream…): Shows und feste
  Farben, für alle Farbscheinwerfer gleichzeitig.
- **IntelliChem**: pH, Redox (ORP) und Sättigungsindex.
- **IntelliChlor**: Salzgehalt und Chlorproduktion für Pool und Whirlpool.
- **IntelliFlo-Pumpen**: Leistung und Drehzahl.

Außerdem ergänzt sie Gladys um:

- **Szenen-Auslöser**: Ein Kreis wird ein- oder ausgeschaltet (über Gladys, die
  Pentair-App, ein Bedienteil oder einen Zeitplan), die Heizung startet oder
  stoppt, der Frostschutz beginnt oder endet.
- **Szenen-Aktionen**: eine Lichtshow starten, den Wassertemperatur-Sollwert
  einstellen, den Heizmodus einstellen, die Elektrolyseleistung einstellen,
  den Poolstatus (Temperaturen, Chemie) lesen, um ihn in den folgenden Aktionen
  zu verwenden — zum Beispiel in einer Benachrichtigung.
- **Dashboard-Widgets**: eine Poolübersicht (Temperaturen, Heizung, Frostschutz,
  Kreise, Lichttasten) und ein Chemie-Widget (pH- und Redox-Anzeigen, Salz,
  Behälterstände, Wasserbalance).

Die Integration arbeitet **lokal** (direkte Verbindung zum Gateway in Ihrem
Netzwerk, empfohlen) und kann den **Pentair-Ferndienst** (den die
ScreenLogic-App unterwegs nutzt) als Ausweichlösung verwenden oder, wenn Sie
möchten, zuerst.

## Voraussetzungen

- Gladys Assistant 5.1 oder neuer.
- Ein Pentair ScreenLogic- oder ScreenLogic2-Gateway in Ihrem Netzwerk mit
  einer IntelliTouch-, EasyTouch- oder SunTouch-Steuerung.
- Für die lokale Verbindung: das Gateway im selben Netzwerk wie Gladys (oder
  über seine IP-Adresse erreichbar).
- Für den Ferndienst (optional): der Systemname („Pentair: XX-XX-XX“, auf dem
  Gateway aufgedruckt und in der App angezeigt) und das in der ScreenLogic-App
  festgelegte Fernzugriffspasswort.

## Konfiguration

1. Installieren Sie die Integration aus dem Gladys-Katalog.
2. In der Konfigurationsseite:
   - lassen Sie **Gateway-Adresse** leer und klicken Sie auf **Lokales
     Netzwerk durchsuchen**: Gladys listet die Gateways auf, die geantwortet
     haben. Sie können die Adresse leer lassen (Gladys findet das Gateway bei
     jedem Start) oder die angezeigte IP-Adresse eintragen, um sie festzulegen —
     besser, wenn Ihr Router dem Gateway eine feste Adresse gibt;
   - lassen Sie **Gateway-Port** auf 80, sofern Sie ihn nicht geändert haben;
   - optional: Füllen Sie **Systemname** und **Fernzugriffspasswort** aus, um
     den Pentair-Ferndienst zu erlauben;
   - **Lokale Verbindung bevorzugen** (standardmäßig aktiv) legt fest, welche
     Verbindung zuerst versucht wird. Schlägt die bevorzugte fehl und die andere
     funktioniert, zeigen die Geräte einen orangefarbenen Punkt an ihrem
     Verbindungsabzeichen.
3. Klicken Sie auf **Verbindung testen**: Das Ergebnis zeigt das gefundene
   System, seine Kreise und die verwendete Verbindung.
4. Öffnen Sie den Reiter **Entdeckung** und fügen Sie die gewünschten Geräte
   hinzu.
5. Fügen Sie die Widgets **Poolübersicht** und **Poolchemie** einem Dashboard
   hinzu und verwenden Sie die Auslöser und Aktionen in Ihren Szenen
   (Kategorie „Integrationen“).

Die Temperaturen folgen der Einheit Ihrer Steuerung (°C oder °F). Änderungen am
Bedienteil oder in der Pentair-App kommen in Echtzeit an; das
**Aktualisierungsintervall** (standardmäßig 60 Sekunden) bestimmt nur die
vollständigen Abfragen.

## Fehlerbehebung

- **„Kein ScreenLogic-Gateway hat im lokalen Netzwerk geantwortet“**: Prüfen
  Sie, ob das Gateway eingeschaltet und im selben Netzwerk wie Gladys ist, ob
  seine Netzwerk-LED leuchtet, und tragen Sie seine IP-Adresse ein, wenn
  Gladys in einem anderen Subnetz oder VLAN läuft.
- **„Das Gateway hat das Passwort abgelehnt“**: Prüfen Sie das
  Fernzugriffspasswort in der ScreenLogic-App. Lokal verlangen die meisten
  Gateways keines.
- **„Der Pentair-Dienst kennt diesen Systemnamen nicht“**: Prüfen Sie den Systemnamen
  einschließlich des Präfixes „Pentair: “ und ob der Fernzugriff in der App
  aktiviert ist.
- **Orangefarbener Punkt an den Geräten**: Die bevorzugte Verbindung ist
  fehlgeschlagen, die andere wird verwendet. Der Tooltip sagt, welche.
- **Eine Lichtshow wirkt nicht auf einen Scheinwerfer**: Das Protokoll steuert
  alle Farbscheinwerfer gemeinsam; ein an der Steuerung ausgeschalteter
  Scheinwerfer bleibt aus.
- Die Protokolle der Integration finden Sie unter **Einstellungen →
  Integrationen → Pentair ScreenLogic**. Passwörter werden dort nie
  geschrieben.

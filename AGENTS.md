# Kooijklok op de A10

De geteste installatie gebruikt één Android-app, `nl.kooijklok.app`. De app is het Android-startscherm. Ze toont de afgeschermde klok van https://kooijklok.nl/ en valt bij een offline start terug op een lokale klok. Beheer staat op [kooijklok.nl/beheer](https://kooijklok.nl/beheer/#tablet). Voor een volgende tablet blijven de server en de webhook zoals ze zijn.

## 1. Kies de juiste installatie

- **Update op dezelfde tablet** — gebruik de bestaande ondertekeningssleutel en installeer met `adb install -r`. Laat de appgegevens, koppeling en het ingestelde rooster intact. Verhoog bij een nieuwe release de versie in het manifest. Controleer na afloop stap 4.
- **Na een fabrieksreset of op een vervangende tablet** — volg alle stappen. Eén tablet tegelijk kan de klok bekijken. Koppel pas wanneer de oude tablet zijn toegang mag verliezen.
- De [Android-broncode](android/) hoort bij de website. Wijzigingen aan de Android-code vereisen een nieuwe APK en installatie op de tablet. De website wordt apart via aaPanel gepubliceerd.

### APK bouwen op macOS of Linux

Gebruik JDK 17, Android SDK Platform 34, Build Tools 34.0.0, Platform Tools en zip. Zet `JAVA_HOME` en `ANDROID_HOME` naar de lokale installaties. Gebruik de bestaande privésleutel en het bijbehorende wachtwoordbestand buiten de repository. Bewaar daarvan een beveiligde back-up. Upload ook geen koppelcodes, accountgegevens, apparaat-ID's of ondertekende builds.

Voer vanuit de hoofdmap van de repository uit. Pas de twee privépaden lokaal aan.

```sh
export KLOK_KEYSTORE="$HOME/.kooijklok/local.jks"
export KLOK_PASSFILE="$HOME/.kooijklok/pass"
export KLOK_OUT="$HOME/Kooijklok-build"
sh android/build.sh
```

Bij een afwijkende SDK-indeling kun je `ANDROID_JAR` en `BUILD_TOOLS` als absolute paden opgeven. Het script controleert de handtekening. Vergelijk vóór iedere update de certificaten van de geïnstalleerde APK en de nieuwe build. De oude installatie tot en met 1.7 had als SHA-256 `75b6f9086c2f1a50a8569c72dea645fa041e15fb24a4832f8fe2c33dc16bbfa6`. Voor de huidige A10 geldt de nieuwe vingerafdruk hieronder. Stop als de nieuwe APK anders is ondertekend dan de geïnstalleerde APK. Verwijder de bestaande app niet om een fout met de handtekening te verhelpen.

### Ondertekening na een nieuwe Mac-installatie

Bewaar de sleutel en het wachtwoordbestand buiten de repository en maak vóór ingebruikname een beveiligde back-up buiten de Mac. Controleer of de back-up terug te lezen is. Een APK bevat alleen het openbare certificaat. Een nieuwe privésleutel geeft geen toegang tot updates van eerder geïnstalleerde apps.

- Op 27 december 2026 is 1.7 met toestemming vervangen door 1.9 en opnieuw gekoppeld. Updates naar 1.10 en 1.11 behielden de koppeling. De huidige A10 gebruikt certificaat-SHA-256 `4d20203b99e571a54b1187934c86b513727aad415a5aa5f5f433a185719b76b7`. Gebruik deze alleen voor een nieuwe installatie of een update met hetzelfde certificaat. De ondertekende APK en sleutel staan buiten GitHub.
- Vergelijk bij een update altijd eerst het certificaat van de geïnstalleerde APK met dat van de nieuwe APK. Stop bij verschil. Verwijder geen bestaande klok of koppeling zonder uitdrukkelijke toestemming.
- Bij de geïntegreerde versie 1.8 regelt Kooijklok zelf het docklicht en, met toegang tot **Niet storen**, de meldingen. Test beide functies na installatie. Laat op oudere installaties een bestaande hulpapp **Docklicht uit** op **Allowed** staan totdat de ingebouwde regeling aantoonbaar werkt.

## 2. Installeren en koppelen

1. Stel wifi, automatische datum en tijd en tijdzone **Europe/Amsterdam** in. Sluit een oplader aan voor continu gebruik. Activeer ontwikkelaarsopties door zeven keer op het buildnummer te tikken. Schakel USB-foutopsporing in en sta de vertrouwde computer op de ontgrendelde tablet toe.
2. Voer `adb devices` uit. Kies de juiste regel met status `device`. Gebruik in dezelfde terminal het serienummer alleen lokaal.

```sh
export ANDROID_SERIAL='VUL_HIER_HET_SERIENUMMER_IN'
adb shell getprop ro.build.version.sdk
adb install --no-incremental -r "$KLOK_OUT/Kooijklok.apk"
adb shell cmd package set-home-activity nl.kooijklok.app/.Main
adb shell input keyevent KEYCODE_HOME
```

3. Sluit de eenmalige uitleg over volledig scherm met **Got it**. Open de app via Home zodat Android één klokvenster gebruikt. Bij twee klokvensters kan Beheer ten onrechte ‘App op achtergrond’ melden. Herstart dan de tablet.
4. Log op telefoon of laptop in bij [Beheer → Tablet](https://kooijklok.nl/beheer/#tablet). Kies **Koppelcode maken**. Typ de acht cijfers binnen vijf minuten op de tablet en kies **Koppelen**. De code is eenmalig. Gebruik op de beheertelefoon geen browserkoppeling. Controleer na circa tien seconden of de tablet online komt. Bij trage wifi kan de lokale klok eerst verschijnen.

### Geïnstalleerde versie op 27 december 2026

Versie 1.17 (versionCode 18) voegt in Beheer → Tablet → Wifi en netwerk de ADB-verbindingspoort toe. Gebruik de bestaande ondertekeningssleutel. Alleen bij geopend tabletoverzicht en ingeschakelde draadloze ADB probeert de app de lokale TLS-poort te lezen, met DNS-SD voor het eigen wifi-adres als tweede mogelijkheid. Geen koppelpoort of automatische activering. Controleer op de tablet tegen IP address & port, ook na herstart. Een gevonden poort bewijst geen bereikbaarheid via Tailscale. Bij ontbrekende meting blijft handmatige controle nodig.

Versie 1.16 (versionCode 17) volgt op 1.15 (versionCode 16). De blauwe indicator vanaf 1.9 toont dat de klok opstart en verdwijnt binnen tien seconden. Controleer de accustatus apart. Controleer vóór bouwen het manifest en de broncode.  Installeer geen oudere build over 1.11.

### Dockstatus vanaf 1.15

Op de A10 kan Smart tablet dock via bluetooth verbonden zijn terwijl de fabrikant voor de contactpinnen 0 rapporteert. Toon action_pogo_pin_connect_bluetooth_status en action_pogo_pin_connect_status afzonderlijk in Beheer en het app-logboek. Bij 1.14 beschrijft dockReady alleen de contacten. Op de geteste Caxilysh A10 laadt de tablet via het dock met axp2202-gpio/online=1, axp2202-usb/online=0 en USB-C no-power. Android rapporteert daarbij netstroom en de POGO-vlag kan 0 zijn. Leid in Beheer bij dit model dockvoeding af uit netstroom plus bluetooth van het dock of de POGO-vlag. Benoem de afleiding. Bij USB of alleen bluetooth geen dockvoeding aannemen. De melding Dockcontacten in het app-logboek van 1.15 betreft uitsluitend de POGO-vlag. Bluetooth bevestigt geen fysieke plaatsing of ledcontrole. Houd de aansturing van de leds gescheiden van deze status. Laat Phone calls uit en Media audio aan.

### Tabletgegevens en logboek vanaf 1.14

Beheer → Tablet toont voeding, wifi, systeem, dock, scherm en de laatste tabletpositie met meettijd en nauwkeurigheid. Op de A10 via ---+++ → Locatie en wifinaam eenmalig precieze locatie tijdens gebruik toestaan. Android-locatie moet aanstaan. Geen achtergrondtoegang. Alleen bij geopend tabletoverzicht wordt op de voorgrond een positie opgevraagd. Controleer de meettijd, de tablet kan een oude positie doorgeven. Intrekken via de Android-apprechten verwijdert de positie bij het volgende rapport. Deel geen coördinaten, SSID of apparaatrapporten in Git. Alleen de laatste positie staat in de privéstatus. Dit staat los van OwnTracks.

Het eigen logboek bewaart maximaal 500 gebeurtenissen vanaf installatie van 1.14. Zoek op tekst of download alles als txt. Test telefoonbreedte, beheerlogin, ingetrokken toestemming, appversie en overdracht na installatie. Sla geen Android-systeemlog, audio, beelden, wachtwoorden of positiegeschiedenis op in het logboek.

### Volumetoetsen vanaf 1.11

Druk zes keer kort op volume omhoog (+) of omlaag (-), met minder dan 1,8 seconde tussen de toetsen. Begin op de klok.

- `+-+-+-` opent beheer en sluit een geopend beheermenu.
- `+++---` opent Android-wifi.
- `---+++` opent technisch beheer met ADB en Tailscale.
- `++--++` toont batterij en voeding.
- `--++--` opent de babyfoonkeuze met afzonderlijke toestemming. Bij een actieve sessie verschijnt beheer met de stopknop.
- `+--++-` opent de schuifregelaars voor helderheid en mediavolume.

### Wifi toevoegen vanaf versie 1.10

Druk + − + − + − en kies **Wifi-netwerk toevoegen**. Kies in Android een zichtbaar netwerk of gebruik **Netwerk toevoegen** voor een verborgen netwerk. Voer het wachtwoord alleen in Android in. Ga met Terug naar de klok en controleer de blokkering. Het beheermenu sluit na 30 seconden.

## 3. Automatisch starten en alle schermranden blokkeren

**Beide instellingen zijn nodig op de A10 met Android 14.** De app blokkeert gewone aanrakingen zelf. De extra toegankelijkheidsdienst vangt ook de randgebaren af.

1. Druk kort **+ − + − + −**, telkens één volumeknop met ongeveer een halve seconde ertussen. Kies **Android-instellingen**.
2. Open **Background Manage** en zet **Kooijklok** en, indien geïnstalleerd, **Tailscale** en **Docklicht uit** op **Allowed**. Controleer de tekst onder de appnaam. Op deze A10 kan de fabrikant de dienst na een herstart tegenhouden als hier **Disallowed** staat. Rechtstreeks openen kan met `adb shell am start -n com.softwinner.awmanager/.AwManager`.
3. Ga naar **Instellingen → Toegankelijkheid → Kooijklok randgebaren** en schakel de dienst in. Behoud alle andere diensten. Deze dienst leest geen scherminhoud. Op Android ouder dan 14 is volledige randblokkering niet beschikbaar.
4. Voor direct opstarten op deze speciale kloktablet is met toestemming van de eigenaar de onbeveiligde Android-optie **Vegen** gewijzigd in **Geen**. Laat op andere apparaten een bestaande pincode, wachtwoord of patroon intact. Na een beveiligde start kan eerst ontgrendelen nodig zijn.
5. Zet bij iedere nieuwe A10 en na een fabrieksreset de verlichting van het dock uit. Open **Instellingen → AI dock mode** en scrol naar **Other → Dock settings**. Zet de schakelaar bij **Light effects** op **Uit** (grijs, schuifje links). Laat **Screen saver** en de overige opties ongemoeid. Open **AI dock mode** opnieuw en controleer dat de schakelaar uit blijft.
6. Ga terug naar Home. Vanaf versie 1.5 herstelt de blokkering automatisch bij het sluiten van het volumemenu, ook na Terug of na 30 seconden zonder keuze. Tijdens de zorgmodus blijven de randen geblokkeerd en blijft de zichtbare stopknop bedienbaar. Als extra stopmogelijkheid kun je in het volumemenu Babyfoon stoppen kiezen. De volumereeks opent bij vergrendeling het beheermenu. Dezelfde reeks sluit het menu en vergrendelt weer. Dit voorkomt onbedoelde aanrakingen. De volumereeks is geen geheim wachtwoord.

### Draadloze ADB en beheer via Tailscale

Op de A10 bleef wifi na een herstart bereikbaar terwijl draadloze foutopsporing uitstond. Android had Tailscale wegens geheugentekort gestopt en **Background Manage** stond voor Tailscale op **Disallowed**. Na herstel zijn ADB-opdrachten via zowel het lokale wifi-adres als het Tailscale-adres getest. Controleer beide routes afzonderlijk na elke herstart.

1. Installeer Tailscale op de tablet en de beheerderstoestellen (Mac en Pixel). Meld ze aan op hetzelfde privé-netwerk van Tailscale. Sta de VPN toe. Controleer op de A10 **Background Manage → Tailscale → Allowed** en **Settings → Network & internet → VPN → tandwiel bij Tailscale → Always-on VPN**. Laat **Block connections without VPN** uit zodat de klok bij VPN-uitval internet houdt.
2. Open **Developer options → Wireless debugging** op de A10. Schakel dit in. Kies **Always allow on this network** alleen op een vertrouwd, beheerd wifinetwerk. Controleer dit opnieuw op de uiteindelijke locatie. Stel geen ADB-poort open op internet.
3. Lees de huidige **verbindingspoort** af bij **IP address & port**. Op hetzelfde lokale netwerk toont `adb mdns services` die bij `_adb-tls-connect._tcp` als netwerkdetectie werkt. De poort kan veranderen. Lees het Tailscale-adres in de app en het lokale adres in de wifi-instellingen.
4. Koppel elk nieuw beheerderstoestel afzonderlijk via **Pair device with pairing code**. Gebruik op de Mac `adb pair ADRES:KOPPELPOORT` of op de Pixel **PAIR** in Bugjaeger. Voer de tijdelijke code in. Kies daarna **CONNECT** met de verbindingspoort. Bij een verlopen code open je het koppelvenster opnieuw. Bij een al gekoppeld toestel probeer je eerst rechtstreeks te verbinden.

Vervang de hoofdletters in de volgende opdrachten. Gebruik voor de lokale test het wifi-adres en voor de externe test het Tailscale-adres van de A10. Met `-s` test je de gekozen route ook als USB nog aangesloten is.

```sh
adb connect ADRES:VERBINDINGSPOORT
adb -s ADRES:VERBINDINGSPOORT shell getprop ro.product.model
adb -s ADRES:VERBINDINGSPOORT shell dumpsys battery
adb -s ADRES:VERBINDINGSPOORT shell am start -a android.intent.action.MAIN -c android.intent.category.HOME -n nl.kooijklok.app/.Main
```

Test op de Pixel ook met wifi uit en mobiele data aan. Laat wifi op de tablet aan. Gebruik in de Bugjaeger-shell `date` om een actuele reactie te controleren.

**Bij uitval na een herstart** controleer je eerst op de tablet of via USB of Tailscale verbonden is en draadloze foutopsporing nog aanstaat. Controleer de actuele poort vóór je opnieuw koppelt. Always-on VPN garandeert geen actieve ADB-verbinding. Als beide routes wegvallen, kan bediening op locatie nodig zijn. Bewaar IP-adressen, koppelcodes en apparaat-ID’s buiten Git.

Na uitval door een lege accu stond op deze A10 `adb_wifi_enabled` op 0. Ook na een gewone herstart was de oude poort onbereikbaar. Een recente accustand in Beheer of een online Tailscale-verbinding bewijst geen ADB-toegang. Controleer via USB met `adb shell settings get global adb_wifi_enabled`. Op het vertrouwde netwerk werkte `adb shell settings put global adb_wifi_enabled 1` via USB. Lees de nieuwe poort in Android af of zoek in `adb shell logcat -d -s adbd` naar de meest recente melding ‘adb wifi started on port’. Test wifi en Tailscale afzonderlijk. De bestaande koppeling bleef behouden. Automatisch herstel na een herstart is niet ingesteld.

### Meldingen uit op iedere A10

Stel dit in bij iedere installatie en na een fabrieksreset. Controleer het opnieuw na een update. Laat de klok, de randgebaren, de zorgmodus en de dockregeling actief. Verander het mediavolume niet.

1. Zet onder **Settings → Notifications** meldingen op het vergrendelscherm, bubbels en meldingsstippen uit. Schakel appmeldingen uit waar Android dat toestaat.
2. Zet **Do Not Disturb** aan tot handmatig uitschakelen. Kies **Display options for hidden notifications → No visuals or sound from notifications**. Controleer dat **Fully hidden** wordt weergegeven. Laat alleen alarmen en media door zodat klokgeluiden blijven werken.
3. Met één A10 aan USB kun je de basisinstellingen ook vanaf de Mac toepassen. Controleer daarna altijd de visuele optie in stap 2.

```sh
adb shell settings put global heads_up_notifications_enabled 0
adb shell settings put secure lock_screen_show_notifications 0
adb shell settings put secure notification_badging 0
adb shell settings put secure notification_bubbles 0
adb shell cmd notification set_dnd alarms
adb shell am start -a android.settings.ZEN_MODE_SETTINGS
```

Controleer na een herstart of **Niet storen** nog aanstaat en een gewone testmelding geen geluid, trilling, pop-up, pictogram of melding op het vergrendelscherm geeft. Android kan verplichte systeemwaarschuwingen blijven tonen. Laat noodwaarschuwingen en de privacy-indicatoren voor camera en microfoon ongemoeid.

### Opstartherstel vanaf versie 1.7

Controleer of de klok na een herstart dag, datum en wijzers toont. De app toont lokaal de tijd en datum totdat de webpagina de dag, datum en minutenwijzer heeft ingevuld. Zolang dat niet lukt, probeert de app elke 15 seconden opnieuw te laden. Een zwart scherm met een klein Android-icoon gold in eerdere versies soms ten onrechte als geladen. Handmatig herstellen kan met + − + − + − en **Klok vernieuwen**.

### Automatisch docklicht vanaf versie 1.6

**Alleen een echte, ingeschakelde taximelding mag de leds aanzetten.** Ook na stroomherstel of een herstart moeten ze donker blijven, zonder korte flits. Stuur bij herstel uitsluitend initialisatie- en uitcommando’s. Gebruik geen aan-uitcyclus, Ledproef of de knop **Test dockled**. Controleer de verlichting op het dock zelf. Als niemand kan kijken, vermeld dan dat de fysieke toestand onbekend is.

Op 26 december 2026 zag de gebruiker de leds branden terwijl het dock herhaaldelijk `030200fd` (uit) meldde. Bij een eenmalige proef stuurden we kort ‘aan’ en daarna tweemaal ‘uit’. De gemelde stand veranderde van uit naar aan en terug naar uit. Het fysieke resultaat is niet bevestigd. De tijdelijke testapp is verwijderd. Herhaal deze proef niet en bouw haar niet in als herstelactie.

Op de Caxilysh A10 met Android 14 stuurt de gekoppelde klok bij het herkennen van het dock het commando voor Light effects uit en herhaalt dit eenmalig na circa vijf seconden. Dit werkt via de normale fabrikanttoestemming `com.android.server.permission.POGO_PIN_SERVICE`. Bij een andere tablet eerst de ondersteuning controleren. De app stuurt op andere modellen geen dockcommando.

Controleer ook bij terugkeer van de netvoeding terwijl USB aangesloten blijft. De geïntegreerde versie 1.8 reageert op wijzigingen van de voedingsbron, herhaalt het uitcommando na 1,5 en 5 seconden en stuurt het tijdens de dockverbinding iedere 30 seconden opnieuw. Een flits bij het inschakelen blijft technisch mogelijk en geldt als een onopgelost probleem. Test bij voldoende acculading, zonder de klok geforceerd te stoppen.

Controleer na een herstart het licht op het station zelf. Het Android-menu kan nog een oude stand tonen. De tablet kan het licht pas uitschakelen zodra de klok draait en het dock herkend wordt. Controleer met `adb shell logcat -d -s KooijklokDock:I` of de app het verzoek heeft verstuurd. Op de geteste firmware meldt PogoPinService in het statusbericht `030200fd` voor uit en `030100fe` voor aan. Zet de handmatige schakelaar in stap 5 van sectie 3 alleen uit als hij aan staat. Vermijd geforceerd stoppen van de app omdat dat de dienst voor randgebaren kan uitschakelen.

Bij een korte stroomonderbreking kan Android verbonden blijven melden terwijl het dock steeds initialisatie vraagt (herhaald 0110 zonder 0111). Alleen ‘uit’ sturen helpt dan niet. Op de A10 met klok 1.7 gebruikt Docklicht uit 1.2 het lokale dockadres uit `Docklicht/assets/dock-address` (12 kleine hextekens, zonder scheidingstekens, privé houden). Bij uitblijven van een ledantwoord na 1,2 seconde met voeding en dockverbinding initialiseert de hulpapp de verbinding opnieuw en stuurt 400 ms later ‘uit’. Controleer na een korte én langere stroomonderbreking de fysieke led en de status 030200fd. Controleer bij vervanging van het dock het adres. Neem dit herstel eerst over in de geïntegreerde versie voordat de hulpapp vervalt.

### Blauwe dockled bij de taxi

Ga naar **Beheer → OwnTracks → Taximelding**. Kies **Blauwe dockled bij ‘Taxi dichtbij’** en druk op **Taximelding opslaan**. De led gebruikt dezelfde afstand, tijdvakken en verse meting als het belsignaal. Een nieuwe aankomst geeft drie blauwe pulsen van twee seconden met telkens drie seconden pauze. De led blijft uit bij nachtstand, babyfoon en een offline klok. Gebruik **Test dockled** niet. Deze knop activeert de pulsen ook als het vinkje uitstaat. Controleer het dock zelf.

De eerdere installatie met klok 1.7 gebruikte de gekoppelde hulpapp Docklicht uit 1.2. Die haalt uitsluitend een tijdelijk signaal op via HTTPS. De server bewaart de koppeling in klok-prive/dock-auth.json. Na vervanging van de gekoppelde klok vervalt die toegang. Voor nieuwe installaties met de geïntegreerde versie 1.8 loopt het signaal via tablet-pulse. Op de A10 bleef Docklicht uit 1.2 na de overstap geïnstalleerd voor herstel na stroomuitval. Laat alleen de klok taxipulsen regelen. Controleer mogelijke interferentie van periodieke uitcommando’s en verwijder de hulpapp pas als het herstel in de klok is getest. Zet voor een herinstallatie de sleutel en het wachtwoordbestand veilig apart.

## 4. Test na een echte herstart

Controleer ook [draadloze ADB en Tailscale](#draadloze-adb-en-beheer-via-tailscale) voordat je de tablet op locatie achterlaat.

```sh
adb reboot
adb wait-for-device
adb shell getprop sys.boot_completed
```

Wacht op de waarde `1` en geef wifi en de dienst daarna even tijd. Bevestig zo nodig de USB-melding op de tablet. Voor normaal gebruik kan de computer los.

```sh
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
adb shell dumpsys window | grep -E 'mCurrentFocus|mHoldScreenWindow'
adb shell dumpsys accessibility | grep -E 'Bound services:|Enabled services:'
```

- Controleer of Home naar `nl.kooijklok.app/.Main` wijst. De klok moet vanzelf vooraan staan en het scherm wakker houden. Bij **Bound services** moet **Kooijklok randgebaren** staan. Alleen een vermelding bij **Enabled services** is onvoldoende. Controleer bij problemen eerst **Background Manage**.
- Test op het apparaat met een vinger. Tik op het scherm en veeg vanaf boven, onder en beide zijkanten. Er mogen geen balken verschijnen. Controleer dat **+ − + − + −** het beheer opent en bij herhaling weer vergrendelt. Herhaal de veegtest. Deze combinatie is op de A10 na herstart getest.
- Controleer in **Beheer → Tablet** de actuele status, acculading en blokkering. Kies **Rooster volgen**. In **Beheer → Scherm** bepaalt de beheerder of het nachtinterval actief is. Behoud de gekozen tijden en aan/uit-instelling. Bij deze installatie stond het rooster uit met 22.00–07.00 als opgeslagen tijden. Overdag blijft de klok wakker. De nachtstand toont zwart op minimale helderheid en laat het paneel technisch aan.
- Test de babyfoon uitsluitend met passende toestemming en zorgafspraken. Start lokaal via het volumemenu. Kies daarna op de telefoon **Beheer → Babyfoon → Meekijken**. De rode stopknop blijft bereikbaar. De sessie stopt bij het verlaten van de app en bij nachtstand, met de hieronder beschreven uitzondering. Er is geen automatische camerastart.

### Beeld en geluid gedurende 48 uur (1.13)

Op de A10 bij **Settings → Connected devices → Smart tablet dock → tandwiel** moet **Phone calls uit** en **Media audio aan** staan. Controleer dit na opnieuw koppelen en bij beeld zonder geluid. Op 27 december 2026 viel de microfoon uit bij herhaald wisselen van de bluetoothroute. Na uitschakelen van Phone calls en lokaal herstarten van de babyfoon bevestigde de gebruiker geluid op de Pixel. Instellingen openen stopt de uitzending. Laat de gebruiker zelf lokaal opnieuw starten en controleer na een minuut met `cmd appops get nl.kooijklok.app RECORD_AUDIO` op `running`.

Kies lokaal via `--++--` de laatste optie **Beeld en geluid · 48 uur**. Bevestig alleen met toestemming voor camera en microfoon, ook tijdens de geplande nachtstand. Alleen deze keuze loopt door tijdens het nachtrooster. De klok wordt donker en de camerabalk en rode stopknop blijven zichtbaar. Handmatig donker zetten, stoppen, verlaten van de app en herstart beëindigen de sessie. Geen automatische camerastart. Zorg voor netvoeding. Controleer in Beheer de eindtijd. De tablet geeft `#video=2880` door en de server accepteert deze duur alleen voor de gekoppelde tablet. Versie 1.12 behoudt de oorspronkelijke limiet van 24 uur. Standaardvideo blijft maximaal 8 uur. Alleen geluid blijft afzonderlijk instelbaar.

### Zorgmodus met alleen geluid (versie 1.4)

Start uitsluitend op de tablet met de volumereeks, kies **Babyfoon starten → Alleen geluid** en kies 5 of 30 minuten of 1, 2, 4 of 8 uur, of **24 uur**. Bevestig ter plaatse met passende toestemming en zorgafspraken. Sta alleen de microfoon toe tijdens gebruik. Bij deze keuze wordt cameratoegang geweigerd. De sessie start nooit vanzelf bij het opstarten.

Open op een ander apparaat **Beheer → Babyfoon → Luisteren**. Gebruik **Terugpraten** als je je eigen microfoon wilt inschakelen. **Luisteren stoppen** stopt het luisteren en laat de lokale sessie beschikbaar. Zolang niemand is verbonden blijft de audiotrack gedempt. Zonder luisteraar verdwijnt de brede balk en staat rechtsonder een kleine knop met eindtijd en **Stoppen**. Tijdens het luisteren verschijnen de melding en de rode knop **Stop geluid**. Beide stopknoppen beëindigen de hele sessie. Controleer bij de installatie ook de eindtijd en het opnieuw verbinden. Verbindingsverlies wordt op de geopende beheerpagina gemeld. Bij korte onderbrekingen probeert Beheer alleen de actieve luisterverbinding te herstellen. Na bewust stoppen blijft de verbinding uit. Bij langdurige storing kan opnieuw starten op de tablet nodig zijn. Dit is geen alarmsysteem.

### Eenvoudig meekijken op de telefoon

- Gebruik de vaste link [kooijklok.nl/kijk/](https://kooijklok.nl/kijk/) in dezelfde gewone Safari-browser op de iPhone. Maak er een bladwijzer van. Geen beheerlogin en geen code bij elk bezoek.
- Kies in **Beheer → Babyfoon → Telefoons koppelen** een herkenbare naam per telefoon en **Kijkcode maken**. Voer de acht cijfers binnen tien minuten op de kijkpagina van die telefoon in. Na zes onjuiste pogingen is een nieuwe code nodig. Er is één openstaande code tegelijk. Maak de volgende pas nadat de vorige is gebruikt. Kies **Lijst vernieuwen** om de nieuwe koppeling te zien. Deel codes nooit in logs, URL’s of documentatie.
- Elke gekoppelde browser heeft een eigen HttpOnly-cookie voor maximaal een jaar. De oorspronkelijke koppeling blijft geldig als **Eerste telefoon**. Bij wissen van websitegegevens, een andere browser of verlopen toegang is opnieuw koppelen nodig. Trek oude koppelingen per naam in. **Toegang intrekken** verwijdert alleen de gekozen kijker. Een ongebruikte code intrekken kan apart.
- De kijkpagina ontvangt alleen. Ze geeft geen toegang tot Beheer, terugpraten of het starten van camera en microfoon. Eerst lokaal op de tablet starten met toestemming. Zonder uitzending wacht de geopende pagina. Bij alleen geluid is er geen beeld. Als automatisch geluid wordt geblokkeerd, tik op **Geluid aanzetten** of **Afspelen met geluid**. Stoppen of de pagina verbergen beëindigt het kijken. De tablet houdt de eigen stopknop.
- Bij een nieuw lokaal gestarte tabletsessie kunnen maximaal vier gekoppelde telefoons tegelijk via /kijk/ ontvangen, naast één beheerverbinding. Elke extra kijker kost upload en rekenkracht op de A10. Zorg voor toestemming voor alle kijkers. Op de tablet staat het aantal verbonden kijkers. Een oudere sessie moet lokaal opnieuw worden gestart om deze wijziging te laden. De verbinding gebruikt WebRTC met STUN. Er is geen TURN-server geïnstalleerd.
- Werkt Chrome op de Mac wel en de Pixel op dezelfde wifi niet? Controleer in Android 17 de machtiging **Lokaal netwerk** voor Chrome. Op de Pixel 9 Pro XL mislukten STUN-pakketten ondanks succesvolle signalering. Na toestemming voor Chrome werkte Meekijken in Beheer. Deze machtiging geldt voor heel Chrome. Test eerst zonder netwerk- of firewallwijzigingen.
- Techniek: kijk/index.html, kijk/kijk.js, api.php (kijk-*), beheer/beheer.js en privébestand klok-prive/kijk.json. Bescherm dit bestand bij back-ups. Controleer na publicatie dat een ongekoppelde browser geen sessiegegevens krijgt. De koppeling, intrekking en rechten zijn met testgegevens getest en automatisch videobeeld met een synthetische Chrome-stream. De echte iPhone is nog niet getest.

### Luisteren op de telefoon

Open https://kooijklok.nl/luister/ in dezelfde gekoppelde browser als /kijk/. Eén verbinding per gekoppelde browser. De tablet stuurt aan luisteraars uitsluitend audio, ook bij video. Start na de update lokaal een nieuwe babyfoonsessie met toestemming. Het aantal luisteraars staat op de tablet. De kijkpagina blijft alleen ontvangen en stopt bij verbergen. De luisterpagina kan bij actief afspelen doorgaan op de achtergrond. Android of iOS kan dit onderbreken. Sluit het tabblad of kies Stop luisteren om te stoppen.

Beheer → Babyfoon → Telefoons koppelen → Terugpraten toestaan per telefoon, standaard uit. Wijziging verbreekt de verbinding van die telefoon. Open /luister/ opnieuw. Alleen na tik op Terugpraten en microfoontoestemming wordt geluid teruggestuurd. Stop terugpraten, verbergen en verbreken sluiten de microfoon. Test ook audiomodus, intrekken van toegang en externe netwerken. Geen automatische start van de tablet en geen opnamen.

### Voorvertoning in Beheer

Vanaf appversie 1.1 toont **Beheer → Tablet** een afbeelding van het klokvenster zodra het tabblad zichtbaar is. Wacht bij de eerste keer tot circa 15 seconden. Controleer of het ontvangsttijdstip vervolgens om de paar seconden verandert en of **Vergroten** werkt. De app tekent uitsluitend het eigen klokvenster. Bij nachtstand of verlies van focus zie je een statusmelding. Vanaf versie 1.16 blijft tijdens een babyfoonsessie de gewone klokvoorvertoning beschikbaar. Teken uitsluitend de afzonderlijke klokweergave (of lokale klok), nooit het volledige venster, de camerabalk of het Android-scherm. Tijdens de babyfoon accepteert de server alleen als clockOnly gemarkeerde klokbeelden.

In hetzelfde tabblad verschijnt bij een actieve babyfoon een afzonderlijk paneel Live babyfoon. Meekijken of Luisteren start op verzoek de bestaande beheerverbinding, ook bij nachtstand met een actieve 48-uursuitzending. Er is één beheerverbinding naast de gekoppelde telefoons. Sluiten van het paneel of verbergen van de pagina stopt de beheerverbinding. Controleer dat de tablet blijft uitzenden en dat geluidssessies geen camerabeeld geven. Hiervoor is geen Android-schermdeling nodig.

De server bewaart alleen het laatste beeld in de afgeschermde tabletstatus in `klok-prive/tablet.json`. Neem dit tijdelijke bestand niet mee in back-ups. Het beeld wordt na 12 seconden niet meer getoond en bij een volgende statusupdate zonder kijker verwijderd. Houd de koppeling actief bij een app-update.

### Taxibel op iPhone

Gebruik **Beheer → OwnTracks → Taxibel op iPhone**. Eén ontvanger, geen beheerlogin op de iPhone. Open https://kooijklok.nl/taxi/ in Safari op iOS 16.4 of nieuwer, zet de webapp op het beginscherm en open het icoon. Maak in Beheer een eenmalige code (acht cijfers, tien minuten). Laat de ontvanger de code invullen en meldingen toestaan. Controleer met **Stuur testmelding** of de iPhone de melding toont. Acceptatie door Apple is geen ontvangstbevestiging. Afmelden kan in de app of via Beheer.

De server beoordeelt nieuwe OwnTracks-locatieberichten met de taxitijden en afstand uit arrivalState, onafhankelijk van de tablet en dockled. Eén verzendpoging per aankomst. Alleen de boodschap ‘Taxi dichtbij’ gaat naar de gekoppelde iPhone, zonder locatiegegevens. Focus of netwerkproblemen kunnen de weergave verhinderen.

Bewaar bij serverherstel klok-prive/phone.json en klok-prive/taxi-push/ inclusief vapid.json en composer.lock in een beveiligde back-up. Installeer bij herstel de vastgelegde PHP-afhankelijkheden met Composer (minishlink/web-push en guzzlehttp/guzzle) in die privémap. Deel geen abonnement, codes of privésleutels. Controleer dat de privémap via HTTP ontoegankelijk blijft.

### Terugritten van de dagopvang

**Beheer → OwnTracks → Terugritten** toont registratie, ritten en meetgaten. Het gaat alleen om gegevensverzameling voor een latere aankomstschatting. Een tabletupdate wijzigt dit niet. Laat de keuze van de beheerder intact. Nieuwe koppelingen beginnen zonder registratie. Alleen met passende toestemming activeren.

De server gebruikt de ingestelde taxitijdvakken in Europe/Amsterdam. Binnen dat venster vervangt hij het tijdelijke vertrekpunt door de laatste meting binnen de opvang. Na twee metingen ruim buiten de opvang met minstens vijf seconden verschil bewaart hij die punten en de volgende unieke, oplopende OwnTracks-metingen jonger dan twee minuten. Binnen 40 meter van het doel met gemelde nauwkeurigheid tot 60 meter of onbekende nauwkeurigheid eindigt de rit. De taxibel heeft een eigen afstand. Terugkeer, einde van een tijdvak, een onderbreking langer dan 15 minuten of gewijzigde instellingen kunnen een rit onvolledig maken. Gebruik voor toekomstige analyses uitsluitend geschikte ritten met status home en controleer de meetgaten. Interpoleer nooit ongemerkt.

De bestanden rides-state.json, rides-index.json en ride-*.json blijven uitsluitend onder klok-prive en horen nooit in Git, openbare logs of screenshots. Per punt staan GPS-tijd en ontvangsttijd in Unix-seconden, coördinaten, nauwkeurigheid en afstand tot het doel. Alleen de beheerder krijgt ritoverzichten. De registratie kan worden gepauzeerd. Loskoppelen stopt registratie. Bestaande ritten blijven bewaard tot de beheerder ze afzonderlijk wist. Houd ook back-ups privé.

## 5. Website en automatische publicatie

De openbare repository **gvdkooij/kooijklok.nl** is de bron. Wijzig `index.php` voor de opmaak. De klok gebruikt de lokale tijd van de tablet. De dagdelen beginnen om 00.00, 06.00, 12.00 en 18.00 uur. De gekoppelde tablet leest het bericht via de afgeschermde API. Gebruik Beheer → Scherm voor wijzigingen. Houd bericht.json leeg voor oude clients.

Publiceer geen privéberichten, wachtwoorden, sleutels, serienummers of webhook-URL's. Ook de Git-geschiedenis is openbaar. Een push naar main werkt de server bij. Een reeds geopende pagina haalt een nieuw bericht zelf op, maar voor gewijzigde HTML kies je **Beheer → Tablet → Klok vernieuwen**.

### Privégegevens beschermen

In de Nginx-serverconfiguratie voor dit domein moet **vóór ingebruikname of herstel** de regel `location ^~ /klok-prive/ { return 403; }` staan. Test dat een anonieme aanvraag naar zowel /klok-prive/account.json als /klok-prive/proef.jpg HTTP 403 oplevert. De API geeft zonder sessie 401 voor state, view, calendar, photo en signals. Activeer PHP 8.4 en controleer HTTPS. Zet nooit een kopie van klok-prive in Git of in een openbare back-up. Maak afzonderlijke beveiligde back-ups van deze map, ook vóór wijzigingen aan de serverkoppeling. Gebruik geen opruimcommando dat genegeerde bestanden verwijdert. Bij herstel zet je de bestaande privémap terug. De eenmalige inrichting is al uitgevoerd.


### Alleen bij herstel van de serverkoppeling

1. Open in aaPanel **Website → kooijklok.nl → Git Manager**. Controleer eerst de bestaande koppeling en maak een back-up van afwijkende serverbestanden. De site gebruikt PHP 8.4 met cURL, HTTPS en webmap `/www/wwwroot/kooijklok.nl`.
2. Bij een nieuwe koppeling kies je **Repository URL**, **Public**, `https://github.com/gvdkooij/kooijklok.nl.git`, branch **main**, **Test connection**, **Save & deploy**. Dit publiceert direct. Een GitHub-accounttoken is hiervoor niet nodig.
3. Onder **Script** staat **Kooijklok_main**. De bestaande server gebruikt de webgebruiker www. Controleer bij verhuizing het eigendom van de werkmap en .git. Het script accepteert main of de losse commit die aaPanel kan uitchecken. Alleen een fast-forward is toegestaan.

```sh
set -e
cd /www/wwwroot/kooijklok.nl
run_git() {
  if [ "$(id -u)" = 0 ]; then
    runuser -u www -- git "$@"
  else
    git "$@"
  fi
}
branch=$(run_git branch --show-current)
echo "Branch: $branch"
[ -z "$branch" ] || [ "$branch" = main ] || exit 1
run_git pull --ff-only https://github.com/gvdkooij/kooijklok.nl.git main
run_git rev-parse --short HEAD
```

4. Selecteer in **Git Manager → Webhook** het script **Kooijklok_main**. Kopieer de actuele HTTPS-webhook-URL uitsluitend naar het Payload URL-veld in GitHub. Laat de token buiten dit bestand en buiten logs die je deelt.
5. Open [GitHub → Settings → Webhooks](https://github.com/gvdkooij/kooijklok.nl/settings/hooks). Bewerk de bestaande koppeling. Maak alleen bij ontbreken een nieuwe aan. Kies **application/json**, **Enable SSL verification**, **Just the push event**, **Active**. GitHub kan voor wijzigingen om een passkey vragen. De GitHub-webhook ontvangt pushes van alle branches, het script haalt alleen main op. Er is geen GitHub Actions-workflow nodig.
6. Controleer na een echte push eerst **Recent Deliveries** in GitHub en daarna **Recent webhook requests** in aaPanel. Vergelijk de laatste korte commitcode in de uitvoer met main. Een succesvolle HTTP-status alleen bewijst nog geen publicatie. Controleer vanuit een actuele lokale kopie van main ook de live bestanden.

```sh
# Verwacht zonder tabletkoppeling HTTP 403, ook voor beheerders.
curl -s -o /dev/null -w '%{http_code}' https://kooijklok.nl/
for f in beheer/index.html clock.js; do
  curl -fsSL "https://kooijklok.nl/$f" | cmp - "$f" && echo "$f live"
done
```

Bij `dubious ownership` controleer je de uitvoerende gebruiker. Schakel de Git-eigenaarscontrole niet globaal uit. Bij een conflict eerst de lokale wijzigingen onderzoeken. Gebruik geen geforceerde reset. Na een correctie kun je dezelfde push via **Recent Deliveries → Redeliver** opnieuw aanbieden.

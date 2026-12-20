# Kooijklok op een Android-tablet

Gebruik dit draaiboek voor een volgende tablet. De website en de koppeling met GitHub zijn gedeeld. Voor een vervangende tablet hoef je niets aan aaPanel, GitHub of DNS te wijzigen. Het huidige beheer ondersteunt één gekoppelde privéklok. Vraag vóór vervanging of de bestaande tablet mag worden afgemeld.

## Snel bedienen zonder kabel

**Druk kort op volume + − + − + −** (drie keer harder en zachter). Begin met harder, laat elke knop los en houd ongeveer een halve seconde tussen de drukken. Druk ze niet tegelijk in. Bij een fout of lange pauze wacht je twee seconden en begin je opnieuw.

- Na het starten van `kloktouch clock` zijn aanrakingen geblokkeerd. De eerste reeks geeft het scherm vrij. Dezelfde reeks blokkeert het opnieuw.
- Fully blijft vastgezet. Om de app te verlaten volg je na het vrijgeven stap 5.
- De combinatie werkt zonder USB zolang de nieuwe helper draait. Na een herstart opent Fully vanzelf, maar moet je stap 4 opnieuw via ADB uitvoeren. Op de oorspronkelijke A10 kan dit met **Klok vastzetten.command**.

## 1. Tablet koppelen

Getest op een A10 met Android 14, arm64-v8a, 1280 × 800 in liggende stand en Fully Kiosk Browser 62-play. Gebruik de gratis modus. Koop geen PLUS en stel geen nieuwe schermcode in.

1. Verbind de tablet met wifi. Controleer automatische datum, tijd en tijdzone voor Nederland. Sluit een voeding aan die de accu bij permanent schermgebruik op peil houdt.
2. Installeer **Fully Kiosk Browser** van Fully Factory via Google Play. Het pakket is `de.ozerov.fully`. Gebruik niet Fully Single App Kiosk.
3. Tik in Android bij *Over de tablet* zeven keer op *Buildnummer* als ontwikkelaarsopties nog ontbreken. Zet USB-foutopsporing aan, gebruik een USB-datakabel en vertrouw uitsluitend de eigen beheercomputer.
4. Gebruik Android SDK Platform Tools op de Mac. Voer de blokken in dezelfde terminal uit. Selecteer expliciet het juiste serienummer uit de lijst. Publiceer het nummer niet.

```sh
export PATH="$HOME/platform-tools:$PATH"
adb devices -l
# Vervang de waarde hieronder. De status moet device zijn.
export ANDROID_SERIAL='VUL_HET_SERIENUMMER_IN'
adb get-state
adb shell getprop ro.product.model
adb shell getprop ro.build.version.release
adb shell getprop ro.product.cpu.abi
adb shell pm path de.ozerov.fully
adb shell settings get global stay_on_while_plugged_in
adb shell svc power stayon true
adb shell am start -n de.ozerov.fully/.FullyActivity
```

Noteer afwijkende oorspronkelijke instellingen lokaal. Gebruik bij een ander schermformaat de namen van menuopties en geen vaste tikcoördinaten.

## 2. Fully instellen en herstart testen

Veeg vanaf de linkerrand naar rechts en kies **Settings**. Vul bij de eerste configuratie dezelfde URL in.

| Menu | Instelling | Waarde |
| --- | --- | --- |
| Web Content Settings | Start URL | https://kooijklok.nl/ zonder poort 8000 |
| Device Management | Keep Screen On | Aan |
| Device Management | Screen Off Timer | 0 |
| Device Management | Unlock Screen | Aan zoals op de A10. Laat een bestaande beveiligde schermcode intact |
| Device Management | Launch on Boot | Aan |
| Kiosk Mode (PLUS) | Enable Kiosk Mode | Uit |

Geef voor opstarten via de Android-melding aan **Fully Kiosk Browser** toestemming voor weergave over andere apps. Deze toestemming laat de app andere schermen bedekken. De gratis opstelling gebruikt geen toegankelijkheidsdienst, gebruikstoegang, exacte alarmen of wijziging van de standaardlauncher. Laat de klok schermvullend zien via **Goto Start URL**.

Herstart de tablet vóór het vastzetten. Wacht tot Android en wifi klaar zijn, op de A10 circa twee minuten. Raak het scherm tijdens de test niet aan.

```sh
adb shell appops get de.ozerov.fully SYSTEM_ALERT_WINDOW
adb reboot
adb wait-for-device
adb shell 'until [ "$(getprop sys.boot_completed)" = 1 ]; do sleep 2; done'
adb shell dumpsys window | grep mCurrentFocus
adb shell dumpsys power | grep -E 'mStayOn=|SCREEN_BRIGHT_WAKE_LOCK'
```

Controleer op het scherm of Fully vanzelf verschijnt met links de analoge klok en rechts de juiste weekdag, het dagdeel en de datum. Bij vertraging de laatste twee controles herhalen. Controleer dat de minutenwijzer verspringt en het scherm aan blijft. Bij een beveiligd Android-vergrendelscherm kan eerst ontgrendelen nodig zijn.

### Beheer en koppeling vóór het vastzetten

Laat de bestaande koppeling intact als de klok al werkt. Bij eerste gebruik of na het wissen van cookies open je **https://kooijklok.nl/beheer/** in Fully op de bedoelde tablet. Log in en kies **Tablet → Deze browser als klok koppelen**. Bevestig alleen op de bedoelde tablet. De vorige koppeling vervalt. De beheersessie in deze browser wordt beëindigd en de klok opent. Zorg dat de Start URL op https://kooijklok.nl/ staat. Bewaar geen beheerwachtwoord op de tablet. De apparaatsleutel staat in een beveiligde cookie met een looptijd van één jaar. 

In **Scherm** kun je de dagelijkse nachtstand en de tekst van de blauwe balk instellen. **Agenda** accepteert een geheim Google iCal-adres voor alleen-lezen. Gebruik een aparte agenda, want ook de gekoppelde tablet heeft toegang tot de inhoud. Gebruik **Albums** voor meerdere foto's tegelijk en **Planning** om een album of foto te tonen. In **Account** kun je het wachtwoord wijzigen. De server levert de klok uitsluitend aan de gekoppelde browser. Een beheerlogin op zichzelf geeft geen toegang tot de klok.

### Fysieke nachtstand op de A10

Zonder helper toont de pagina tijdens de nacht alleen zwart. Met de helper verstuurt Android bij een roosterwisseling SLEEP of WAKEUP. De helper vraagt het rooster elke 25 seconden via HTTPS op, gebruikt Europe/Amsterdam en bewaart de laatste tijden in het geheugen. Controleer voor een hele nacht of de tablet vanzelf ontwaakt. Android kan achtergrondprocessen onderbreken. De helper is getest met een korte slaapcyclus. Na een herstart moet hij opnieuw worden gestart.

De bron staat in `tablet/nacht.go`. Het IP-adres in DialContext moet bij verhuizing van de server worden aangepast. De certificaatcontrole blijft op de domeinnaam staan. Het aparte bestand `nacht.key` geeft alleen toegang tot het rooster. Bewaar dit op de beheercomputer buiten de repository. Gebruik bij vervanging de bestaande lokale sleutel vanaf de Mac. Neem nooit wachtwoorden, koppelsleutels of privébestanden op in Git.

```sh
# Alleen voor Android arm64. Gebruik een tijdelijke map buiten Git.
binmap=$(mktemp -d)
GOOS=android GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o "$binmap/kloknacht" tablet/nacht.go
adb push "$binmap/kloknacht" /data/local/tmp/kloknacht
adb push "$PAD_NAAR_NACHTSLEUTEL" /data/local/tmp/nacht.key
adb shell 'cd /data/local/tmp && chmod 600 nacht.key && chmod 700 kloknacht && ./kloknacht test'
```

Controleer of de tijden kloppen en de test met `<nil>` eindigt. Start de helper met stap 4. De lokale Mac-snelkoppeling voor het eerste apparaat start de reeds geïnstalleerde helper ook.

## 3. Aanrakingen blokkeren zonder PLUS

Androids app-vastzetten houdt Fully op de voorgrond. De aparte helper hieronder blokkeert ook fysieke tikken en vegen, inclusief het linkermenu. Dit is bescherming tegen onbedoeld bedienen, geen beveiligde kiosk. De fysieke knoppen en ADB blijven werken. Iedereen die de combinatie kent kan de bediening vrijgeven. Er is geen pincode.

**Na elke herstart** opent Fully automatisch, maar de aanraakblokkering stopt. Herhaal dan alleen stap 4 als de helper nog op de tablet staat. Zonder Mac kun je de bediening herstellen door de tablet opnieuw op te starten.

Controleer eerst de hardware met `adb shell getevent -pl`. De geteste sensor heet **gslX680** en heeft BTN_TOUCH, ABS_MT_POSITION_X/Y en INPUT_PROP_DIRECT. De volumeknoppen verschijnen op de A10 als **sunxi-keyboard** met KEY_VOLUMEUP en KEY_VOLUMEDOWN. Controleer beide apparaatnamen. Het eventnummer kan veranderen. De helper zoekt op naam, leest geen aanrakingen en stopt bij een onbekende sensor. Bij andere hardware eerst de juiste sensor en architectuur vaststellen. Blokkeer nooit alle invoerapparaten. Bij geweigerde toegang geen root of aanpassing van SELinux toepassen.

Voer dit uit vanuit de repository met AGENTS.md. De bouwmap blijft buiten de website. Alleen voor arm64-v8a met de hierboven genoemde sensor. Python 3 met pip is nodig voor de lokale compiler.

```sh
build=$(mktemp -d)
awk '/^```c$/{p=1;next} /^```$/{p=0} p' AGENTS.md > "$build/kloktouch.c"
python3 -m pip install --target "$build/compiler" ziglang==0.13.0
"$build/compiler/ziglang/zig" cc -target aarch64-linux-musl -Os -static -s "$build/kloktouch.c" -o "$build/kloktouch"
adb push "$build/kloktouch" /data/local/tmp/kloktouch.new && adb shell '
cd /data/local/tmp || exit 1
chmod 700 kloktouch.new && ./kloktouch.new || exit 1
if pidof kloktouch >/dev/null; then killall kloktouch || exit 1; sleep 1; fi
mv kloktouch.new kloktouch && echo "Knopbediening geïnstalleerd"
'
```

Ga alleen verder als **Knopbediening geïnstalleerd** verschijnt. Zonder argument controleert de nieuwe helper of hij de sensor en de volumeknoppen kan openen en de knopstatus kan lezen. Hij sluit daarna stil af. Bij een fout blijft de oude versie staan. Stap 4 start de nieuwe versie. Houd stap 5 bij de hand.

## 4. Klok vastzetten

Open Fully schermvullend. Als de navigatiebalk blijft staan, gebruik stap 5 en breng Fully opnieuw naar de voorgrond. Voer daarna dit blok uit. Gebruik nooit een vast taaknummer.

```sh
adb shell settings put system lock_to_app_enabled 1
# Alleen op een speciale kloktablet zonder bestaande beveiligde schermcode
adb shell settings put secure lock_to_app_exit_locked 0
adb shell '
task=$(dumpsys activity activities | grep topResumedActivity | grep -F "de.ozerov.fully/.FullyActivity " | sed -n "s/.* t\([0-9]*\).*/\1/p" | head -1)
if [ -z "$task" ]; then echo "Open eerst de klok in Fully."; exit 1; fi
if ! dumpsys activity activities | grep -q mLockTaskModeState=PINNED; then am task lock "$task"; sleep 1; fi
dumpsys activity activities | grep -q mLockTaskModeState=PINNED || exit 1
if ! pidof kloknacht >/dev/null && [ -x /data/local/tmp/kloknacht ]; then
 nohup /data/local/tmp/kloknacht </dev/null >/dev/null 2>&1 &
fi
if ! pidof kloktouch >/dev/null; then
 nohup /data/local/tmp/kloktouch clock </dev/null >/dev/null 2>&1 &
 sleep 1
fi
pidof kloktouch >/dev/null || exit 1
echo "De klok staat vast. De knopbediening draait."
'
adb shell dumpsys activity activities | grep mLockTaskModeState
adb shell pidof kloktouch
```

Verwacht PINNED en een procesnummer. Een procesnummer geeft niet aan of de aanrakingen op dat moment geblokkeerd zijn.

### Praktijktest bij installatie

1. Wacht tot de melding van Android verdwijnt. Veeg fysiek vanaf de linkerrand. Bij een pas gestarte helper blijft het menu dicht.
2. Druk **+ − + − + −**. Veeg opnieuw vanaf links. Het Fully-menu moet nu openen. Sluit het door naast het menu te tikken.
3. Druk nogmaals **+ − + − + −**. Controleer dat het menu dicht blijft en de klok doorloopt. Test ook zonder USB. Laat de tablet uiteindelijk geblokkeerd achter.
4. Werkt de reeks niet, controleer beide apparaatnamen uit stap 3 en of de nieuwe helper draait. Gebruik echte knoppen en een echte vinger. ADB-invoer simuleert deze fysieke test niet.

Op de eerste A10 is het vrijgeven na zes fysieke drukken bevestigd met een sensortest. De meegeleverde logische test controleert twee opeenvolgende reeksen en te lange pauzes.

## 5. Bediening herstellen

Probeer eerst de volumeknoppen. Als dat niet lukt, kun je de helper stoppen met de volgende opdrachten. Verbind de vertrouwde Mac en selecteer opnieuw ANDROID_SERIAL als je een nieuwe terminal gebruikt.

```sh
adb shell 'if pidof kloktouch >/dev/null; then killall kloktouch; fi'
adb shell dumpsys activity activities | grep mLockTaskModeState
# Alleen als de klok nog PINNED is en je Fully wilt verlaten
adb shell am task lock stop
```

Je kunt na het herstellen van aanrakingen op de A10 ook vanaf onder omhoog vegen en Terug en Overzicht tegelijk vasthouden. Herstarten is de nooduitgang. Kopieer oude Mac-snelkoppelingen niet blind naar een volgende tablet. Die bevatten het serienummer van het eerste apparaat.

## 6. Website en automatische publicatie

De openbare repository **gvdkooij/kooijklok.nl** is de bron. Wijzig `index.php` voor de opmaak. De klok gebruikt de lokale tijd van de tablet. De dagdelen beginnen om 00.00, 06.00, 12.00 en 18.00 uur. De gekoppelde tablet leest het bericht via de afgeschermde API. Gebruik Beheer → Scherm voor wijzigingen. Houd bericht.json leeg voor oude clients.

Publiceer geen privéberichten, wachtwoorden, sleutels, serienummers of webhook-URL's. Ook de Git-geschiedenis is openbaar. Een push naar main werkt de server bij. Een reeds geopende pagina haalt een nieuw bericht zelf op, maar voor gewijzigde HTML moet je Fully herladen via **Goto Start URL** of de tablet herstarten en opnieuw vastzetten.

### Privégegevens beschermen

In de Nginx-serverconfiguratie voor dit domein moet **vóór ingebruikname of herstel** de regel `location ^~ /klok-prive/ { return 403; }` staan. Test dat een anonieme aanvraag naar zowel /klok-prive/account.json als /klok-prive/proef.jpg HTTP 403 oplevert. De API geeft zonder sessie 401 voor state, view, calendar, photo en signals. Activeer PHP 8.4 en controleer HTTPS. Zet nooit een kopie van klok-prive in Git of in een openbare back-up. Maak afzonderlijke beveiligde back-ups van deze map, ook vóór wijzigingen aan de serverkoppeling. Gebruik geen opruimcommando dat genegeerde bestanden verwijdert. Bij herstel zet je de bestaande privémap terug. De eenmalige inrichting is al uitgevoerd.

Voor een zichtbare liveverbinding via WebRTC opent de aanwezige bevoegde verzorger op de zender Chrome met **Beheer → Babyfoon**. Eerst toestemming en eventuele zorgafspraken regelen. Start lokaal en houd de pagina open. Verbind als kijker via een aparte beheersessie. Geen automatische start, geen opnames. Geen garantie op bereik buiten het eigen netwerk. Na gebruik stoppen, uitloggen, Fully openen en stap 4 herhalen.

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

## Broncode van de tijdelijke aanraakblokkering

De bouwstap hierboven haalt dit C-blok uit het document. Bewaar precies één C-blok. De kernel geeft de sensor vrij zodra het proces stopt.

```c
#include <linux/input.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <string.h>
#include <sys/ioctl.h>
#include <time.h>

struct gesture {int next,prev; long long last;};
static int toggle(struct gesture *g,int key,long long ms){
 if(key==g->prev)return 0;
 g->prev=key;
 if(!key)return 0;
 if(ms-g->last>1700)g->next=0;
 g->last=ms;
 int want=g->next%2?KEY_VOLUMEDOWN:KEY_VOLUMEUP;
 if(key!=want){g->next=key==KEY_VOLUMEUP;return 0;}
 if(++g->next<6)return 0;
 g->next=0;return 1;
}
#ifdef TEST
#include <assert.h>
int main(void){
 struct gesture g={0};
 for(int cycle=0;cycle<2;cycle++)for(int i=0;i<6;i++){
  int key=i%2?KEY_VOLUMEDOWN:KEY_VOLUMEUP;
  assert(toggle(&g,key,cycle*5000+i*500)==(i==5));
  assert(!toggle(&g,key,cycle*5000+i*500+100));
  assert(!toggle(&g,0,cycle*5000+i*500+200));
 }
 for(int i=0;i<12;i++){
  assert(!toggle(&g,i%2?KEY_VOLUMEDOWN:KEY_VOLUMEUP,12000+i*2000));
  toggle(&g,0,12100+i*2000);
 }
 puts("OK");
}
#else
static int device(const char *target){
 char path[64],name[128];
 for(int i=0;i<32;i++){
   snprintf(path,sizeof path,"/dev/input/event%d",i);
   int fd=open(path,O_RDONLY|O_CLOEXEC);
   if(fd<0)continue;
   if(ioctl(fd,EVIOCGNAME(sizeof name),name)>0 && !strcmp(name,target))return fd;
   close(fd);
 }
 return -1;
}
static int button(int fd){
 unsigned char bits[KEY_MAX/8+1]={0};
 if(ioctl(fd,EVIOCGKEY(sizeof bits),bits)<0)return -1;
 int a=bits[KEY_VOLUMEUP/8]&(1<<(KEY_VOLUMEUP%8));
 int b=bits[KEY_VOLUMEDOWN/8]&(1<<(KEY_VOLUMEDOWN%8));
 return a&&b?1:a?KEY_VOLUMEUP:b?KEY_VOLUMEDOWN:0;
}
int main(int argc,char **argv){
 int touch=device("gslX680"),keys=device("sunxi-keyboard");
 if(touch<0||keys<0||button(keys)<0){puts("Sensor of volumeknoppen niet beschikbaar");return 1;}
 if(argc!=2||strcmp(argv[1],"clock"))return 0;
 int locked=1;
 if(ioctl(touch,EVIOCGRAB,locked)<0)return 2;
 struct gesture g={0};
 for(;;){
   struct timespec t;
   clock_gettime(CLOCK_MONOTONIC,&t);
   int k=button(keys);
   if(k<0)return 3;
   if(toggle(&g,k,t.tv_sec*1000LL+t.tv_nsec/1000000)){
     locked=!locked;
     if(ioctl(touch,EVIOCGRAB,locked)<0)return 4;
   }
   usleep(30000);
 }
}
#endif
```

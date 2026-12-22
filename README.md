# Kooijklok

Dagklok-website ([kooijklok.nl](https://kooijklok.nl)) die op een Android-tablet aan de muur hangt en in één oogopslag laat zien welke dag het is, welk dagdeel het is en wat er op het programma staat.

## Wat het doet

- **Grote analoge klok** met wijzers, groot weergegeven op het tabletscherm.
- **Weekdag, dagdeel en datum in het Nederlands**, groot en goed leesbaar.
- **Berichtenbalk** bovenaan het scherm voor een eigen boodschap.
- **Geplande foto's op volledig scherm**, die af en toe over de klok heen worden getoond.
- **Agenda**: afspraken worden getoond vanuit een iCal-agenda.
- **Aankomst-countdown via OwnTracks**: laat zien hoe lang het nog duurt tot iemand thuiskomt, met een kaart en een opvallend scherm als de aankomst dichtbij is.
- **Nachtmodus**: 's nachts wordt het scherm donker.
- **Zorgmodus / babyfoon**: via het volumemenu op de tablet kan de klok tijdelijk worden gestopt (onder andere voor de babyfoon).

De klok is afgeschermd: alleen een gekoppelde tablet met een geldige inlogcookie krijgt de pagina te zien; anderen krijgen een foutmelding.

## Voor wie

Voor thuisgebruik als dagklok, bijvoorbeeld als geheugensteun in het dagelijks leven: wat voor dag is het, wat gebeurt er vandaag en wanneer komt iemand thuis.

## Gebruik

- **Klok bekijken**: de tablet toont de klok automatisch als startscherm. Bij een offline start valt de tablet terug op een lokale klok.
- **Instellingen**: via [kooijklok.nl/beheer](https://kooijklok.nl/beheer) — onder andere het bericht, de foto's, de agenda en de aankomst-instellingen. De tablet wordt daar gekoppeld met een eenmalige koppelcode van acht cijfers die binnen vijf minuten op de tablet moet worden ingetypt.

## Installatie en techniek

- **Website**: PHP en JavaScript, zonder database. De website wordt gepubliceerd via aaPanel. Instellingen en accountgegevens staan buiten de webroot (onder andere in `klok-prive/account.json`) en horen niet in deze repository.
- **Android-app**: de map `android/` bevat de broncode van de app `nl.kooijklok.app`, die als startscherm de klok toont en aanrakingen en randgebaren blokkeert. Bouwen en installeren gaat via het buildscript in `android/` en `adb`; zie `AGENTS.md` voor de volledige installatiehandleiding van de tablet (onder andere wifi, tijdzone Europe/Amsterdam en de toegankelijkheidsdienst voor randgebaren).
- **Vereisten voor de website**: een webserver met PHP. Er is geen aparte database nodig.

## Belangrijkste bestanden

| Bestand | Wat het is |
|---|---|
| `index.php` | De klokpagina zelf (analoge klok, dag/datum, berichtenbalk, foto's, aankomstbalk) |
| `clock.js`, `display.js` | Klok- en schermlogica in de browser |
| `agenda-lib.js` | Agenda (iCal) verwerken en tonen |
| `arrival.js`, `arrival.php`, `owntracks.php`, `ownlib.php` | Aankomst-countdown via OwnTracks |
| `api.php`, `routes.php`, `tablet-api.php` | API-eindpunten voor beheer en tablet |
| `bericht.json` | Het actuele bericht voor de berichtenbalk |
| `baby.php` | Babyfoon-/zorgmodus |
| `beheer/` | Beheeromgeving (`index.html`, `beheer.js`, `diagnose.js`, `baby.js`) |
| `android/` | Broncode van de Android-app (startscherm) |
| `AGENTS.md` | Uitgebreide installatie- en beheerinstructies voor de tablet |

## Opmerking

De tablet en de server horen bij elkaar: de app in `android/` en de website in deze repository worden apart bijgewerkt (de website via aaPanel, de app via een nieuwe APK).

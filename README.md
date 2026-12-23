# Můj OS

Osobní systém v prohlížeči: tréninky, plán roku, deník, poznámky a celý rok na jedné obrazovce. Běží na adrese **https://vitarada21.github.io/bezecky-denik/**.

## Moduly

- **Dnes** – pás aktuálního týdne, dnešní trénink, otázka dne do deníku, rychlá poznámka, cíle a týdenní revize. Pořadí karet se mění podle denní doby (ráno trénink, večer deník).
- **Tréninky** – původní Běžecký deník: tréninky z plánu Kiprun Pacer, zóny Z1–Z5, hlídání 80/20, vývoj po týdnech, odpočet do závodu.
  Ke každému tréninku vybereš boty (i víc párů s minutami v každém). Záložka Boty ukáže, kolik jsi v kterých naběhal za týden, měsíc, rok nebo vlastní období, a hlídá životnost bot. Seznam bot je v gistu v souboru `boty.json`.
- **Plán** – plánovač roku 2027: průvodce v 8 krocích, přehled cílů, revize a souhrn k tisku. Cíl může brát pokrok automaticky z dat (km za týden, tréninky za týden, km za rok, zápisy v deníku). Týdenní revize ukazuje i týden v systému: tréninky, deník a poznámky k roztřídění.
- **Deník** – na každý den jedna otázka (366 otázek, každý měsíc má své téma), volný text a energie 1–10. Přejetím prstem se přepíná mezi dny, režim psaní skryje vše ostatní.
- **Poznámky** – rychlý zápis odkudkoli (tlačítko +), štítky, vyhledávání, propojení s oblastmi a cíli, formátování a odkazy mezi poznámkami: `[[Název poznámky]]`. U každé poznámky vidíš, které poznámky na ni odkazují.
- **Rok** – velký kalendář: celý rok na jedné obrazovce, 12 řádků po 31 dnech, s událostmi (závody, dovolené, práce, rodina…), naběhanými km, zápisy v deníku a čtvrtletními revizemi. Nahoře „velká věc roku“. Dál mapa roku (heatmapa běhu a deníku) a rok v číslech.

## Data a synchronizace

Všechno se ukládá do prohlížeče a do jednoho soukromého (secret) gistu na tvém GitHubu, takže to vidíš na mobilu i na počítači.

- `bezecky-denik.json` – tréninky a cílový závod ve stejném formátu jako původní Běžecký deník.
- `muj-os-sifrovane.json` – plán, revize, deník, poznámky, události a velká věc roku, **zašifrované tvým heslem** (AES-GCM 256, klíč odvozený přes PBKDF2-SHA256 s 310 000 iteracemi). Bez hesla je nikdo nepřečte, ani GitHub.

Na každém zařízení jednou vložíš token (Nastavení, ozubené kolo) a zadáš heslo. Token vytvoříš na https://github.com/settings/tokens/new?scopes=gist (Classic token, zaškrtnuté jen „gist“).

### Zámek

Když je nastavené heslo, celá aplikace se při otevření zamkne. Odemkneš ji heslem, nebo Face ID či otiskem prstu (zapneš v Nastavení → Heslo a zámek, zvlášť na každém zařízení; funguje přes passkey, na iPhonu od iOS 18.4). Aplikace se zase zamkne, když z ní na 5 minut odejdeš nebo ji úplně zavřeš. Ručně ji zamkneš ikonou zámku vedle ozubeného kola.

Tréninky jsou za zámkem v aplikaci, ale uložené zůstávají nešifrované, aby fungovala i původní verze (`stary.html`).

**Heslo nejde obnovit.** Když ho zapomeneš, šifrovaná data zůstanou nečitelná. Tréninky šifrované nejsou, ty o heslo nepřijdou.

## Vzhled a offline

V Nastavení → Vzhled zvolíš světlý, tmavý nebo podle systému. Aplikace funguje i bez signálu: zobrazí se poslední načtená verze a změny se odešlou, až budeš online.

## Záloha

V Nastavení stáhneš zvlášť tréninky nebo celý systém jako JSON (celá záloha je nešifrovaná). Nahrát jde i záloha z původního Běžeckého deníku a záloha z aplikace Plán roku 2027 v Claude.

## Na plochu telefonu

V Safari zvol Sdílet → Přidat na plochu, v Chromu ⋮ → Přidat na plochu. Aplikace se pak otevírá jako samostatná appka.

## Původní verze

Původní Běžecký deník je dál na adrese `stary.html` a používá stejná data tréninků.

## Struktura

Statická stránka bez serveru: `index.html`, styly v `css/app.css`, moduly v `js/` (`core.js` ukládání, šifrování, synchronizace a navigace; `beh.js`, `plan.js`, `denik.js`, `poznamky.js`, `dnes.js`, `rok.js`; `otazky.js` otázky do deníku) a offline režim v `sw.js`.

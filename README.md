# Můj OS

Osobní systém v prohlížeči: tréninky, plán roku, deník, poznámky a celý rok na jedné obrazovce. Běží na adrese **https://vitarada21.github.io/bezecky-denik/**.

## Moduly

- **Dnes** – dny do závodu a km za týden, pás aktuálního týdne s tečkami (běh oranžová, plavání modrá, kolo zelená, posilovna žlutá, ostatní sporty šedá, deník fialová), karta Tvůj týden, otázka dne do deníku, rychlá poznámka a týdenní revize. Pořadí karet se mění podle denní doby.
- **Tréninky** – původní Běžecký deník: tréninky z plánu Kiprun Pacer, zóny Z1–Z5, hlídání 80/20, vývoj po týdnech, odpočet do závodu.
  Ke každému tréninku vybereš boty (i víc párů s minutami v každém). Záložka Boty ukáže, kolik jsi v kterých naběhal za týden, měsíc, období od 15. do 15., rok nebo vlastní období, a hlídá životnost bot. U bot zadáš cenu a předpokládaný nájezd, aplikace spočítá cenu za kilometr a za zvolené období, kolik si odložit na nové boty. Seznam bot je v gistu v souboru `boty.json`.
- **Posilovna** (Tréninky → Posilovna) – jednoduchý zápis posilování: cviky, série, kg a opakování, vedle toho čísla z minula, pauza mezi sériemi, rutiny, rekordy a vývoj u každého cviku. Data jsou v šifrované části.
- **Plán** – plánovač roku 2027: průvodce v 8 krocích, přehled cílů, revize a souhrn k tisku. Cíl může brát pokrok automaticky z dat (km za týden, tréninky za týden, km za rok, zápisy v deníku). Týdenní revize ukazuje i týden v systému: tréninky, deník a poznámky k roztřídění.
- **Deník** – úvodní stránka s dnešní otázkou, týdnem, vzpomínkou a posledními zápisy; na každý den jedna otázka (366 otázek, každý měsíc má své téma; otázku jde pro daný den skrýt tlačítkem Psát bez otázky), volný text a energie 1–10. Přejetím prstem se přepíná mezi dny, režim psaní skryje vše ostatní.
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

V Nastavení → Vzhled zvolíš světlý, tmavý nebo podle systému. Aplikace se otevře i bez internetu a všechno v ní zapíšeš. Zápisy zůstanou v zařízení a do gistu se odešlou samy, jakmile bude aplikace otevřená a online. Bez internetu nefunguje jen Strava. Na každém zařízení je potřeba aplikaci jednou otevřít online.

## Strava (volitelné)

Strava vydá přístup jen s tajným klíčem a ten nesmí být ve stránce. Proto je potřeba malý server ze složky `strava/`, který běží zdarma na Cloudflare Workers. K vytvoření API aplikace vyžaduje Strava aktivní předplatné.

**A. Server na Cloudflare**

1. Přihlas se na https://dash.cloudflare.com, otevři Workers & Pages → Create application → Start with Hello World!, pojmenuj Worker `muj-os-strava` a klikni na Deploy.
2. Klikni na Edit code, smaž ukázkový kód, vlož celý obsah souboru [`strava/worker.js`](strava/worker.js) a klikni na Deploy.
3. Otevři adresu Workeru (`https://muj-os-strava.….workers.dev`). Uvidíš stav serveru a doménu pro Stravu.

**B. Aplikace na Stravě**

4. Na https://www.strava.com/settings/api vytvoř aplikaci. Website: `https://vitarada21.github.io`. Authorization Callback Domain: adresa Workeru bez `https://` a bez lomítka na konci.
5. Opiš si Client ID a Client Secret.

**C. Klíče na server**

6. Ve Workeru otevři Settings → Variables and Secrets → Add a přidej `STRAVA_CLIENT_ID` a `STRAVA_CLIENT_SECRET`, oboje jako typ Secret. Klikni na Deploy.
7. Obnov adresu Workeru, u obou klíčů má být „nastaveno“.

**D. Připojení**

8. V aplikaci otevři Nastavení → Strava, vlož adresu Workeru s `https://`, klikni na Připojit Stravu a na Stravě nech zaškrtnutá všechna oprávnění.

Nepovinné proměnné: `ALLOWED_ORIGIN` (když aplikace běží jinde) a `STRAVA_API` (základ adresy API). Strava adresu API mění a stará skončí 1. 6. 2027, do té doby stačí nastavit `STRAVA_API` na novou.

Pravidla Strava API dovolují držet stažená data v mezipaměti nejvýš 7 dní, deník je ale ukládá natrvalo.

Seznam aktivit se obnoví při otevření aplikace a při návratu do ní (nejvýš jednou za 15 minut) nebo tlačítkem Obnovit. Na nové aktivity upozorní obrazovka Dnes. Do deníku se nic neuloží samo.

Pak v Tréninky → Strava zaškrtneš aktivity, které chceš uložit do deníku. Běhy se doplní k naplánovaným tréninkům toho dne, nebo se založí nové, a uloží se i s úseky, kilometrovými splity, tepem a minutami v zónách. V detailu tréninku pak úseky sjednotíš a přiřadíš jim boty. Ostatní sporty (kolo, plavání, tenis…) se uloží jako souhrn a nepočítají se do běžeckých km. V detailu tréninku je i graf tempa a tepu pod sebou se společným ukazatelem. Stahuje se ze Stravy při otevření a nechává se v prohlížeči nejvýš 7 dní, do gistu se neukládá. Tokeny Stravy zůstávají jen v daném prohlížeči, na každém zařízení se připojíš zvlášť. Tajný klíč je jen na Cloudflare, nikdy v tomto repozitáři.

Místo webového rozhraní jde použít i `npx wrangler deploy` ve složce `strava/` (konfigurace je v `wrangler.toml`) a `npx wrangler secret put STRAVA_CLIENT_SECRET`.

## Záloha

V Nastavení stáhneš zvlášť tréninky nebo celý systém jako JSON (celá záloha je nešifrovaná). Nahrát jde i záloha z původního Běžeckého deníku a záloha z aplikace Plán roku 2027 v Claude.

## Export deníku

Na úvodní stránce Deníku je pod kalendářem Exportovat deník: datum jako nadpis a pod ním zápis, za zvolené období. Jde zkopírovat, stáhnout jako Word nebo jako text. Stažený soubor není šifrovaný.

## Na plochu telefonu

V Safari zvol Sdílet → Přidat na plochu, v Chromu ⋮ → Přidat na plochu. Aplikace se pak otevírá jako samostatná appka.

## Původní verze

Původní Běžecký deník je dál na adrese `stary.html` a používá stejná data tréninků.

## Struktura

Statická stránka bez serveru: `index.html`, styly v `css/app.css`, moduly v `js/` (`core.js` ukládání, šifrování, synchronizace a navigace; `beh.js`, `posilovna.js`, `plan.js`, `denik.js`, `export.js`, `poznamky.js`, `dnes.js`, `rok.js`, `strava.js`, `workout.js`; `otazky.js` otázky do deníku) offline režim v `sw.js` a Strava server ve `strava/`.

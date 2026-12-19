# Můj OS

Osobní systém v prohlížeči: tréninky, plán roku, deník a poznámky v jedné aplikaci. Běží na adrese **https://vitarada21.github.io/bezecky-denik/**.

## Moduly

- **Dnes** – dnešní trénink a objem týdne, otázka dne do deníku, rychlá poznámka a poslední poznámky.
- **Tréninky** – původní Běžecký deník: tréninky z plánu Kiprun Pacer, zóny Z1–Z5, hlídání 80/20, vývoj po týdnech a odpočet do závodu.
- **Plán** – plánovač roku 2027 podle vědecky podložených principů: průvodce v 8 krocích, přehled cílů, týdenní, měsíční a čtvrtletní revize a souhrn k tisku.
- **Deník** – na každý den roku jedna otázka (366 otázek, každý měsíc má své téma) a volný text. Kalendář, vyhledávání a „tento den před rokem“.
- **Poznámky** – rychlý zápis z mobilu, štítky, vyhledávání, propojení s oblastmi a cíli z plánu a formátování (nadpisy, seznamy, úkoly se zaškrtávátky, odkazy).

## Data a synchronizace

Všechno se ukládá do prohlížeče a do jednoho soukromého (secret) gistu na tvém GitHubu, takže to vidíš na mobilu i na počítači.

- `bezecky-denik.json` – tréninky a cílový závod ve stejném formátu jako původní Běžecký deník.
- `muj-os-sifrovane.json` – plán, revize, deník a poznámky, **zašifrované tvým heslem** (AES-GCM 256, klíč odvozený přes PBKDF2-SHA256 s 310 000 iteracemi). Bez hesla je nikdo nepřečte, ani GitHub.

Na každém zařízení jednou vložíš token (Nastavení, ozubené kolo vpravo nahoře) a zadáš heslo. Token vytvoříš na https://github.com/settings/tokens/new?scopes=gist (Classic token, zaškrtnuté jen „gist“).

**Heslo nejde obnovit.** Když ho zapomeneš, šifrovaná data zůstanou nečitelná. Tréninky šifrované nejsou, ty o heslo nepřijdou.

## Záloha

V Nastavení stáhneš zvlášť tréninky nebo celý systém jako JSON (celá záloha je nešifrovaná). Nahrát jde i záloha z původního Běžeckého deníku a záloha z aplikace Plán roku 2027 v Claude.

## Na plochu telefonu

V Safari zvol Sdílet → Přidat na plochu, v Chromu ⋮ → Přidat na plochu. Aplikace se pak otevírá jako samostatná appka.

## Původní verze

Původní Běžecký deník je dál na adrese `stary.html` a používá stejná data tréninků.

## Struktura

Statická stránka bez serveru: `index.html`, styly v `css/app.css`, moduly v `js/` (`core.js` ukládání, šifrování a synchronizace; `beh.js`, `plan.js`, `denik.js`, `poznamky.js`, `dnes.js`; `otazky.js` otázky do deníku).

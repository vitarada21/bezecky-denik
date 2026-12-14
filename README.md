# Běžecký deník

Jednoduchá webová aplikace pro zapisování běžeckých tréninků: týdenní objem proti plánu, minuty v zónách Z1–Z5, hlídání pravidla 80/20, vývoj po týdnech a odpočet do závodu.

Celá aplikace je jeden soubor `index.html` a nepotřebuje žádný server.

## Zveřejnění na GitHub Pages

1. Na GitHubu vytvoř nový repozitář, např. `bezecky-denik` (Public, protože GitHub Pages zdarma funguje jen pro veřejné repozitáře).
2. Nahraj do něj soubor `index.html` (Add file → Upload files → Commit changes).
3. Otevři Settings → Pages. U „Source“ vyber „Deploy from a branch“, větev `main` a složku `/ (root)`, pak Save.
4. Asi do minuty bude aplikace na adrese `https://TVOJE-JMENO.github.io/bezecky-denik/`.

Veřejný je jen kód aplikace. Tvoje tréninky v repozitáři nejsou.

## Synchronizace mezi zařízeními

Data se ukládají do prohlížeče a navíc do soukromého (secret) gistu na tvém GitHubu.

1. Vytvoř token: https://github.com/settings/tokens/new?scopes=gist&description=Bezecky%20denik
   (Classic token, zaškrtnuté jen „gist“).
2. V aplikaci klikni na **Synchronizace**, vlož token a dej **Připojit**.
   Aplikace si sama najde svůj gist, nebo ho při prvním připojení vytvoří.
3. Na dalším zařízení udělej totéž se stejným tokenem.

Synchronizace proběhne při každé změně a při každém návratu do aplikace.

Upozornění:
- Token je uložený jen v prohlížeči daného zařízení. Nikomu ho neposílej.
- Secret gist se nikde nezobrazuje, ale není šifrovaný. Kdo zná jeho přesnou adresu, může ho přečíst.

## Záloha

V okně Synchronizace stáhneš zálohu jako JSON a stejně ji nahraješ zpět.

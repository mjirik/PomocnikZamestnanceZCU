# Přenos dovolené ZČU

Nástroj přenáší schválenou dovolenou z Personálního portálu ZČU do
[Evidence pracovní doby](https://home.zcu.cz/~fialar/evidence/). Projekt obsahuje
rozšíření pro Chrome ve složce `zcu-helper-chrome` a samostatný uživatelský
skript pro Tampermonkey ve složce `zcu-dovolena-tampermonkey`. Obě varianty
ukládají data pouze lokálně v prohlížeči.

Postup instalace rozšíření Chrome je v [samostatném návodu](zcu-helper-chrome/INSTALACE.md).
Zpracování údajů popisují [zásady ochrany soukromí](docs/soukromi.md).

## Instalace

1. Nainstalujte do prohlížeče rozšíření Tampermonkey.
2. Vytvořte nový uživatelský skript a nahraďte jeho obsah souborem
   `zcu-dovolena-tampermonkey/zcu-dovolena.user.js`.
3. Skript uložte a ponechte zapnutý.

## Použití

1. Otevřete v Personálním portálu stránku **Žádanky o pracovní volno** a nechte
   načíst tabulku.
2. Vpravo dole klikněte na **Načíst dovolenou**. Skript čte pouze právě viditelné
   řádky, proto předem zrušte příliš úzký filtr a případně projděte další stránky
   tabulky. Potom použijte tlačítko **Přejít do evidence pracovní doby**.
3. Otevřete Evidenci pracovní doby. Pokud jste dovolenou ještě nenačetli, panel
   nabídne tlačítko **Přejít na evidenci dovolené** a stručný postup. Po načtení
   nabídne přímo u výběru měsíce akce **Zpracovat MM/RRRR**.
   Měsíce starší než dva roky jsou dostupné po rozbalení zvláštního seznamu.
   Jméno doplní automaticky. U známých čísel pracovišť automaticky vybere
   odpovídající možnost v Evidenci (například `52240 → NTIS`). Neznámé pracoviště
   stačí při prvním použití vybrat ručně;
   skript si je při kliknutí na **Spočítat** uloží pro příští měsíce. Pamatuje si
   také standardní pracovní dobu i případné odlišné nastavení pro jednotlivé dny.
   Výši úvazku
   odvodí z poměru hodin a pracovních dnů ve více žádankách; například 20 hodin
   za 5 dnů znamená 4 hodiny denně, tedy 0,5 FTE.
4. Zkontrolujte běžné nastavení a klikněte na **Zpracovat MM/RRRR**. Skript vybere
   měsíc a automaticky spustí **Spočítat**. Po návratu jsou měsíce otevřené během
   posledních deseti minut zobrazené světleji.
5. Na výsledné stránce se dovolená automaticky doplní do prázdných polí. Zeleně
   jsou označené doplněné dny; oranžově konflikty s již zadanou nepřítomností,
   které skript nepřepisuje. Pokud nevznikne konflikt, skript automaticky spustí
   také **Přepočítat**. Při konfliktu zůstane přepočet ruční. Výsledek vždy
   zkontrolujte; pro další měsíc je nahoře zkratka zpět k nastavení.

Skript nikdy sám neodesílá výkaz. Přenáší pouze schválené žádanky a ignoruje
svátky a nepracovní dny. První a poslední půlden převádí na volbu
`dovolená ½ dne`.

Rozšíření pro Chrome si pamatuje přesný čas posledního načtení. Pokud byla data
načtena dnes, zvýrazní cestu do evidence a ruční obnovení nabídne jen jako
nenápadnou šipku. U starších dat zvýrazní tlačítko pro nové načtení. Při otevření
Evidence pracovní doby se navíc pokusí data jednou denně obnovit na pozadí přes
existující přihlášení k ZČU; při neúspěchu nabídne ruční přechod.

## Ikony rozšíření

Zdroj vybraného loga je `branding/zcu-helper-icon.svg`. Rozšíření používá PNG
soubory `zcu-helper-chrome/icons/icon-{16,32,48,128}.png`, na které odkazuje
jeho `manifest.json`. Stejné velikosti jsou také v `branding/icons` jako společný
zdroj pro případné další balíčky. SVG přímo v manifestu Chrome použít nelze.

Po úpravě SVG lze ikony znovu vygenerovat a zkopírovat do rozšíření:

```powershell
npm install
npm run icons
```

Pokud vznikne samostatná složka dalšího rozšíření s vlastním `manifest.json`,
stačí její název předat skriptu, například `npm run icons -- zcu-helper-edge`.
Skript vloží soubory do její složky `icons`. Chrome a Edge mohou při místním
vývoji používat i stejný balíček rozšíření; samostatná kopie ikon kvůli Edge
není nutná. Po změně ikon v načteném rozšíření je potřeba rozšíření obnovit
na stránce správy rozšíření prohlížeče.

## Známá omezení prototypu

- Čtení tabulky bylo ověřeno proti uložené stránce s 27 skutečnými datovými
  řádky. Případnou budoucí změnu HTML Personálního portálu bude nutné promítnout
  do selektorů skriptu.
- Skript přenáší řádky, které jsou v okamžiku stisku tlačítka vykreslené. U více
  stran nebo virtuálního posunu je potřeba načtení zopakovat po zobrazení dalších
  řádků; pozdější načtení aktuálně nahradí dřívější sadu.
- Screenshot lze doplnit jako záložní vstup, ale čtení přímo z tabulky je
  přesnější, lépe rozpozná půldny a neposílá obraz s osobními údaji do OCR služby.
- Personální portál na stránce žádanek neobsahuje pracoviště jako samostatnou
  hodnotu. Skript přiřazuje číslo z pracovního poměru k možnostem v Evidenci
  podle seznamu středisek ZČU k 16. 9. 2026. Pokud přiřazení není jednoznačné,
  pracoviště se vybere ručně a skript si je uloží pro další použití.

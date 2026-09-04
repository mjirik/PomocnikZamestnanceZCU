# Přenos dovolené ZČU

První prototyp odstraňuje ruční opisování dovolené z Personálního portálu do
[Evidence pracovní doby](https://home.zcu.cz/~fialar/evidence/). Funguje jako
uživatelský skript pro Tampermonkey a data ukládá pouze lokálně v prohlížeči.

Pro Google Chrome je připraven také balíček `zcu-dovolena-chrome.zip`. Po jeho
rozbalení postupujte podle souboru `INSTALACE.md` uvnitř složky. Tato varianta
nevyžaduje Tampermonkey.

## Instalace

1. Nainstalujte do prohlížeče rozšíření Tampermonkey.
2. Vytvořte nový uživatelský skript a nahraďte jeho obsah souborem
   `zcu-dovolena.user.js`.
3. Skript uložte a ponechte zapnutý.

## Použití

1. Otevřete v Personálním portálu stránku **Žádanky o pracovní volno** a nechte
   načíst tabulku.
2. Vpravo dole klikněte na **Načíst dovolenou**. Skript čte pouze právě viditelné
   řádky, proto předem zrušte příliš úzký filtr a případně projděte další stránky
   tabulky. Potom použijte tlačítko **Přejít do evidence pracovní doby** nebo
   přímý textový odkaz pod ním.
3. Otevřete Evidenci pracovní doby. Pokud jste dovolenou ještě nenačetli, panel
   nabídne tlačítko **Přejít na evidenci dovolené**, přímý textový odkaz a stručný
   postup. Po načtení nabídne měsíce nalezené v dovolené.
   Jméno doplní automaticky. U pracovního poměru `52240` automaticky vybere
   pracoviště `NTIS`. Neznámé pracoviště stačí při prvním použití vybrat ručně;
   skript si je při kliknutí na **Spočítat** uloží pro příští měsíce. Výši úvazku
   odvodí z poměru hodin a pracovních dnů ve více žádankách; například 20 hodin
   za 5 dnů znamená 4 hodiny denně, tedy 0,5 FTE.
4. Vyberte měsíc, zkontrolujte běžné nastavení a klikněte na **Spočítat**.
5. Na výsledné stránce klikněte na **Doplnit dovolenou**, zkontrolujte označené
   dny a teprve potom použijte **Přepočítat**.

Skript nikdy sám neodesílá výkaz. Přenáší pouze schválené žádanky a ignoruje
svátky a nepracovní dny. První a poslední půlden převádí na volbu
`dovolená ½ dne`.

Rozšíření pro Chrome si pamatuje přesný čas posledního načtení. Pokud byla data
načtena dnes, zvýrazní cestu do evidence a ruční obnovení nabídne jen jako
nenápadnou šipku. U starších dat zvýrazní tlačítko pro nové načtení. Při otevření
Evidence pracovní doby se navíc pokusí data jednou denně obnovit na pozadí přes
existující přihlášení k ZČU; při neúspěchu nabídne ruční přechod.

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
  hodnotu. Skript používá potvrzené mapování pracovního poměru `52240 → NTIS`.
  U dosud neznámého kódu se pracoviště naučí z prvního ručního výběru.

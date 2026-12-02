# Instalace v Google Chrome

1. V Chromu otevřete adresu `chrome://extensions`.
2. Vpravo nahoře zapněte **Režim pro vývojáře**.
3. Klikněte na **Načíst rozbalené**.
4. Vyberte složku `zcu-helper-chrome`, která obsahuje soubor `manifest.json`.

Pokud jste dříve používali variantu pro Tampermonkey, vypněte ji, aby na stránce
neběžely obě varianty současně.

Rozšíření přenáší údaje mezi stránkou žádanek Personálního portálu ZČU a
Evidencí pracovní doby. Data ukládá lokálně v úložišti rozšíření.
Před prvním načtením zobrazí souhlas s tímto zpracováním. V panelu doplňku lze
kdykoli použít **Odstranit všechna uložená data**; smaže dovolenou, předvyplněné
údaje i uložené nastavení pracovní doby z tohoto prohlížeče.

Při vstupu do Evidence pracovní doby se rozšíření pokusí jednou denně načíst
dovolenou na pozadí pomocí aktuálního přihlášení k ZČU. Pro dokončení jednotného
přihlášení krátce otevře neaktivní kartu Personálního portálu, přečte z ní
tabulku a kartu zase zavře. Pokud se zobrazí přihlašovací formulář ZČU,
rozšíření vyzve k přihlášení. Při neúspěšné obnově zvýrazní odkaz
**Načíst data z Personálního portálu**. Měsíce z uložených dat zůstanou
dostupné jako vedlejší tlačítka.

## Použití

1. Otevřete stránku **Žádanky o pracovní volno** a klikněte na
   **Načíst dovolenou**.
2. Klikněte na **Přejít do evidence pracovní doby**.
3. Zkontrolujte doplněné jméno, pracoviště a výši úvazku a klikněte na
   **Zpracovat MM/RRRR**. Rozšíření vybere měsíc a spustí **Spočítat**. Typ
   pracovní doby (rovnoměrná/pružná) rozšíření nemění.
4. Ve výkazu se dovolená automaticky doplní do prázdných polí. Již zadanou jinou
   nepřítomnost rozšíření nepřepíše, ale označí jako konflikt. Bez konfliktů se
   automaticky spustí také **Přepočítat**; při konfliktu zůstane ruční.
   Zkontrolujte výsledek. Pro další měsíc použijte tlačítko zpět k výběru měsíce
   nad tabulkou.

Rozšíření výkaz nikdy samo neodesílá.
Nastavená pracovní doba včetně případných výjimek pro jednotlivé dny se ukládá
lokálně a při příštím otevření Evidence se předvyplní.

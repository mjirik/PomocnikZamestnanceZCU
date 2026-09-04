# Instalace v Google Chrome

1. Rozbalte soubor `zcu-dovolena-chrome.zip` do samostatné složky.
2. V Chromu otevřete adresu `chrome://extensions`.
3. Vpravo nahoře zapněte **Režim pro vývojáře**.
4. Klikněte na **Načíst rozbalené**.
5. Vyberte rozbalenou složku `zcu-dovolena-chrome` obsahující soubor
   `manifest.json`.

Pokud jste dříve používali variantu pro Tampermonkey, vypněte ji, aby na stránce
neběžely obě varianty současně.

Rozšíření se spouští pouze na stránce žádanek Personálního portálu ZČU a na
stránce Evidence pracovní doby. Data ukládá lokálně v úložišti rozšíření.

Při vstupu do Evidence pracovní doby se rozšíření pokusí jednou denně načíst
dovolenou na pozadí pomocí aktuálního přihlášení k ZČU. Pokud přihlášení takový
požadavek nepovolí, zobrazí tlačítko a odkaz pro ruční otevření portálu.

## Použití

1. Otevřete stránku **Žádanky o pracovní volno** a klikněte na
   **Načíst dovolenou**.
2. Klikněte na **Přejít do evidence pracovní doby**.
3. Zkontrolujte doplněné jméno, pracoviště, výši úvazku a měsíc a klikněte na
   **Spočítat**. Typ pracovní doby (rovnoměrná/pružná) rozšíření nemění.
4. Ve výkazu klikněte na **Doplnit dovolenou**, vše zkontrolujte a použijte
   **Přepočítat**.

Rozšíření výkaz nikdy samo neodesílá.

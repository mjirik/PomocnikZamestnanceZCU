// ==UserScript==
// @name         ZČU – přenos dovolené do evidence práce
// @namespace    https://zcu.cz/
// @version      1.0.0
// @description  Přenese schválenou dovolenou z Personálního portálu do Evidence pracovní doby.
// @match        https://cp.zcu.cz/PersonalniPortal/ZadankaOPracovniVolno*
// @match        https://home.zcu.cz/~fialar/evidence/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const STORAGE_KEY = 'zcu-vacation-records-v1';
  const SETTINGS_KEY = 'zcu-evidence-settings-v1';
  const CP_HOST = 'cp.zcu.cz';
  const EVIDENCE_HOST = 'home.zcu.cz';
  const VACATION_PORTAL_URL = 'https://cp.zcu.cz/PersonalniPortal/ZadankaOPracovniVolno';
  const WORK_EVIDENCE_URL = 'https://home.zcu.cz/~fialar/evidence/';
  const WORKPLACE_BY_EMPLOYMENT_CODE = {
    '52240': 'NTIS',
  };

  async function storageGet(key, fallbackValue) {
    if (typeof GM_getValue === 'function') {
      return GM_getValue(key, fallbackValue);
    }
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const stored = await chrome.storage.local.get(key);
      return Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] : fallbackValue;
    }
    return fallbackValue;
  }

  async function storageSet(key, value) {
    if (typeof GM_setValue === 'function') {
      return GM_setValue(key, value);
    }
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [key]: value });
    }
  }

  const normalize = (value) => String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  function parseCzechDate(value) {
    const match = String(value).match(/(\d{1,2})\s*[.]\s*(\d{1,2})\s*[.]\s*(\d{4})/);
    if (!match) return null;
    const [, day, month, year] = match.map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }
    return formatDate(date);
  }

  function parseDecimal(value) {
    const match = String(value).replace(/\s+/g, '').replace(',', '.').match(/-?\d+(?:[.]\d+)?/);
    return match ? Number(match[0]) : NaN;
  }

  function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function parseStoredDate(value) {
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  function readBooleanCell(cell) {
    const checkbox = cell.querySelector('input[type="checkbox"]');
    if (checkbox) return checkbox.checked;
    const ariaChecked = cell.querySelector('[aria-checked="true"]');
    if (ariaChecked) return true;
    // DevExpress na této stránce vykresluje readonly boolean pouze jako span.
    // Selektor je záměrně ohraničen podtržítky, aby neodpovídal třídě Unchecked.
    if (cell.querySelector('[class*="_edtCheckBoxChecked_"]')) return true;
    const description = normalize([
      cell.textContent,
      ...Array.from(cell.querySelectorAll('[alt], [title]')).flatMap((node) => [node.alt, node.title]),
    ].join(' '));
    return /^(ano|true|1|x|pul dne|1\/2)$/.test(description) || description.includes('zaskrtnuto');
  }

  function isUsableVacation(type, status) {
    const normalizedType = normalize(type);
    const normalizedStatus = normalize(status);
    if (!normalizedType.includes('dovolen')) return false;
    return normalizedStatus.includes('schvaleno');
  }

  function readVacationRows(root = document) {
    const table = root.querySelector('#gridView_DXMainTable');
    if (!table) return { records: [], visibleRows: 0 };

    const rows = Array.from(table.querySelectorAll('tr')).filter((row) => {
      const className = row.className || '';
      return row.id.includes('DXDataRow') || /dxgvDataRow/i.test(className);
    });

    const records = rows.flatMap((row) => {
      const cells = Array.from(row.children).filter((cell) => cell.tagName === 'TD');
      if (cells.length < 10) return [];

      const type = cells[1].textContent.trim();
      const status = cells[9].textContent.trim();
      const start = parseCzechDate(cells[2].textContent);
      const end = parseCzechDate(cells[4].textContent);
      if (!start || !end || !isUsableVacation(type, status)) return [];

      return [{
        start,
        end,
        halfFirst: readBooleanCell(cells[3]),
        halfLast: readBooleanCell(cells[5]),
        type,
        status,
        sourceId: cells[0].textContent.trim(),
        workingDays: parseDecimal(cells[6].textContent),
        workingHours: parseDecimal(cells[7].textContent),
      }];
    });

    const unique = Array.from(new Map(records.map((record) => [
      [record.start, record.end, record.halfFirst, record.halfLast, record.sourceId].join('|'),
      record,
    ])).values());

    return { records: unique, visibleRows: rows.length };
  }

  function readPersonalProfile(root = document) {
    const loggedInName = root.querySelector('#lbNazevPrihlaseneOsoby')?.textContent.trim() || '';
    const selectedEmployee = root.querySelector('#cbZamestnanec_I')?.value.trim() || '';
    const personalNumber = root.querySelector('#lbOsobniCislo')?.textContent.trim() || '';
    const firstDataRow = root.querySelector('#gridView_DXMainTable tr[id*="DXDataRow"]');
    const employmentDescription = firstDataRow?.children?.[8]?.textContent.trim() || '';
    const employmentCode = employmentDescription.match(/(?:^|,\s*)(\d{5,})\s*$/)?.[1] || '';
    return {
      // Pro běžné použití je jméno přihlášené osoby již ve správném pořadí.
      name: loggedInName || selectedEmployee.replace(/,.*$/, '').trim(),
      selectedEmployee,
      personalNumber,
      employmentDescription,
      employmentCode,
      workplace: WORKPLACE_BY_EMPLOYMENT_CODE[employmentCode] || '',
    };
  }

  function inferDailyHours(records) {
    const values = records
      .map((record) => Number(record.workingHours) / Number(record.workingDays))
      .filter((value) => Number.isFinite(value) && value > 0 && value <= 12)
      .sort((a, b) => a - b);
    if (!values.length) return null;
    const middle = Math.floor(values.length / 2);
    const median = values.length % 2
      ? values[middle]
      : (values[middle - 1] + values[middle]) / 2;
    return Math.round(median * 100) / 100;
  }

  function monthLabel(year, month) {
    return `${String(month).padStart(2, '0')}/${year}`;
  }

  function recordMonths(records) {
    const result = new Map();
    for (const record of records) {
      const start = parseStoredDate(record.start);
      const end = parseStoredDate(record.end);
      if (!start || !end) continue;
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      const last = new Date(end.getFullYear(), end.getMonth(), 1);
      while (cursor <= last) {
        const key = `${cursor.getFullYear()}-${cursor.getMonth() + 1}`;
        result.set(key, monthLabel(cursor.getFullYear(), cursor.getMonth() + 1));
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }
    return Array.from(result.entries()).sort(([a], [b]) => a.localeCompare(b));
  }

  function wasLoadedToday(savedAt) {
    if (!savedAt) return false;
    const loaded = new Date(savedAt);
    if (Number.isNaN(loaded.getTime())) return false;
    const now = new Date();
    return loaded.getFullYear() === now.getFullYear() &&
      loaded.getMonth() === now.getMonth() &&
      loaded.getDate() === now.getDate();
  }

  function formatLoadedAt(savedAt) {
    if (!savedAt) return 'dosud nenačteno';
    const loaded = new Date(savedAt);
    if (Number.isNaN(loaded.getTime())) return 'neznámý čas';
    return new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(loaded);
  }

  async function saveVacationData(root = document) {
    const { records, visibleRows } = readVacationRows(root);
    if (!visibleRows) return { ok: false, records: [], visibleRows: 0 };
    const profile = readPersonalProfile(root);
    profile.dailyHours = inferDailyHours(records);
    profile.fte = profile.dailyHours ? Math.round((profile.dailyHours / 8) * 10000) / 10000 : null;
    const savedAt = new Date().toISOString();
    await storageSet(STORAGE_KEY, { records, profile, savedAt });
    return { ok: true, records, profile, savedAt, visibleRows };
  }

  function addStyles() {
    if (document.querySelector('#zcu-vacation-sync-style')) return;
    const style = document.createElement('style');
    style.id = 'zcu-vacation-sync-style';
    style.textContent = `
      #zcu-vacation-sync {
        position: fixed; right: 20px; bottom: 20px; z-index: 2147483647;
        width: min(360px, calc(100vw - 40px)); box-sizing: border-box;
        padding: 16px; border: 1px solid #b8c7d9; border-radius: 10px;
        background: #fff; color: #18212b; box-shadow: 0 10px 30px rgba(19, 44, 73, .22);
        font: 14px/1.45 Arial, sans-serif;
      }
      #zcu-vacation-sync strong { display: block; margin-bottom: 6px; font-size: 16px; }
      #zcu-vacation-sync p { margin: 6px 0 12px; }
      #zcu-vacation-sync button {
        min-height: 38px; margin: 4px 6px 0 0; padding: 8px 13px; border: 0;
        border-radius: 6px; background: #075a9c; color: #fff; cursor: pointer;
        font: bold 14px Arial, sans-serif;
      }
      #zcu-vacation-sync a.zcu-link { color: #075a9c; text-decoration: underline; }
      #zcu-vacation-sync a.zcu-link:hover,
      #zcu-vacation-sync a.zcu-link:focus { color: #064b82; }
      #zcu-vacation-sync button.secondary { background: #e8eef5; color: #183b59; }
      #zcu-vacation-sync button.refresh {
        width: 38px; padding: 5px; border: 1px solid #9bb0c5;
        background: transparent; color: #075a9c; font-size: 23px;
        font-weight: normal; line-height: 1;
      }
      #zcu-vacation-sync button.refresh:hover,
      #zcu-vacation-sync button.refresh:focus { background: #edf4fa; border-color: #075a9c; }
      #zcu-vacation-sync .zcu-note { color: #53677a; font-size: 13px; }
      #zcu-vacation-sync .zcu-success { color: #17663a; font-weight: bold; }
      #zcu-vacation-sync .zcu-warning { color: #8a4f00; }
    `;
    document.head.appendChild(style);
  }

  function createPanel(title) {
    document.querySelector('#zcu-vacation-sync')?.remove();
    const panel = document.createElement('section');
    panel.id = 'zcu-vacation-sync';
    panel.setAttribute('aria-live', 'polite');
    const heading = document.createElement('strong');
    heading.textContent = title;
    panel.appendChild(heading);
    document.body.appendChild(panel);
    return panel;
  }

  function addText(panel, text, className = '') {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    if (className) paragraph.className = className;
    panel.appendChild(paragraph);
    return paragraph;
  }

  function addButton(panel, label, onClick, secondary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (secondary) button.className = 'secondary';
    button.addEventListener('click', onClick);
    panel.appendChild(button);
    return button;
  }

  function addRefreshButton(panel, onClick) {
    const button = addButton(panel, '↻', onClick);
    button.className = 'refresh';
    button.title = 'Znovu načíst dovolenou';
    button.setAttribute('aria-label', 'Znovu načíst dovolenou');
    return button;
  }

  function addVacationPortalHelp(panel) {
    addButton(panel, 'Přejít na evidenci dovolené', () => {
      const openedWindow = window.open(VACATION_PORTAL_URL, '_blank');
      if (openedWindow) openedWindow.opener = null;
    });

    const directLinkLine = document.createElement('p');
    directLinkLine.className = 'zcu-note';
    directLinkLine.append('Přímý odkaz: ');
    const link = document.createElement('a');
    link.className = 'zcu-link';
    link.href = VACATION_PORTAL_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Žádanky o pracovní volno';
    link.title = 'Otevře Žádanky o pracovní volno v Personálním portálu ZČU';
    directLinkLine.appendChild(link);
    panel.appendChild(directLinkLine);
    addText(
      panel,
      'Na otevřené stránce klikněte v panelu Přenos dovolené na Načíst dovolenou a potom se vraťte sem.',
      'zcu-note'
    );
  }

  function addWorkEvidenceButton(panel) {
    return addButton(panel, 'Přejít do evidence pracovní doby', () => {
      const openedWindow = window.open(WORK_EVIDENCE_URL, '_blank');
      if (openedWindow) openedWindow.opener = null;
    });
  }

  function addWorkEvidenceTextLink(panel) {
    const directLinkLine = document.createElement('p');
    directLinkLine.className = 'zcu-note';
    directLinkLine.append('Přímý odkaz: ');
    const link = document.createElement('a');
    link.className = 'zcu-link';
    link.href = WORK_EVIDENCE_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Evidence pracovní doby';
    directLinkLine.appendChild(link);
    panel.appendChild(directLinkLine);
  }

  async function setupPersonalPortal() {
    addStyles();
    const stored = await getStoredData();
    const loadedToday = wasLoadedToday(stored.savedAt);
    const panel = createPanel('Přenos dovolené');
    const status = addText(
      panel,
      loadedToday
        ? `Dovolená byla načtena dnes v ${new Intl.DateTimeFormat('cs-CZ', { timeStyle: 'short' }).format(new Date(stored.savedAt))}.`
        : `Poslední načtení: ${formatLoadedAt(stored.savedAt)}. Data je vhodné obnovit.`
    );

    const load = async () => {
      const result = await saveVacationData();
      if (!result.ok) {
        status.textContent = 'V tabulce nejsou žádné načtené řádky. Zkontrolujte filtr nebo počkejte na načtení stránky.';
        status.className = 'zcu-warning';
        return;
      }
      await setupPersonalPortal();
    };

    if (loadedToday) {
      addWorkEvidenceButton(panel);
      addRefreshButton(panel, load);
    } else {
      addButton(panel, 'Načíst dovolenou', load);
    }
    addText(panel, 'Přenášejí se pouze schválené žádanky. Data zůstávají pouze v tomto prohlížeči.', 'zcu-note');
    addWorkEvidenceTextLink(panel);
  }

  async function getStoredData() {
    const stored = await storageGet(STORAGE_KEY, { records: [], profile: {} });
    return {
      records: Array.isArray(stored?.records) ? stored.records : [],
      profile: stored?.profile && typeof stored.profile === 'object' ? stored.profile : {},
      savedAt: stored?.savedAt || '',
    };
  }

  async function refreshVacationInBackground() {
    if (typeof chrome === 'undefined' || !chrome.runtime?.id) return null;
    try {
      const response = await chrome.runtime.sendMessage({ type: 'fetch-vacation-page' });
      if (!response?.ok || !response.html) return null;
      const parsed = new DOMParser().parseFromString(response.html, 'text/html');
      const result = await saveVacationData(parsed);
      return result.ok ? result : null;
    } catch (_error) {
      return null;
    }
  }

  async function fillAndRememberEvidenceSettings(profile) {
    const nameInput = document.querySelector('input[name="jmeno"]');
    const workplaceSelect = document.querySelector('select[name="pracoviste"]');
    const workloadSelect = document.querySelector('select[name="uvazek"]');
    const customFteInput = document.querySelector('input[name="uvazek_fte"]');
    const settings = await storageGet(SETTINGS_KEY, {});
    const workplace = profile.workplace || settings.workplace || '';

    if (nameInput && !nameInput.value && profile.name) {
      nameInput.value = profile.name;
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (workplaceSelect && workplace &&
        Array.from(workplaceSelect.options).some((option) => option.value === workplace)) {
      workplaceSelect.value = workplace;
      workplaceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    let workloadFilled = false;
    const isEmployment = normalize(profile.employmentDescription).startsWith('pp,');
    if (isEmployment && profile.dailyHours && workloadSelect) {
      const matchingOption = Array.from(workloadSelect.options).find((option) =>
        Number(option.value) === Number(profile.dailyHours)
      );
      if (matchingOption) {
        workloadSelect.value = matchingOption.value;
        workloadSelect.dispatchEvent(new Event('change', { bubbles: true }));
        if (customFteInput) customFteInput.value = '';
        workloadFilled = true;
      } else if (customFteInput && profile.fte) {
        customFteInput.value = String(profile.fte).replace('.', ',');
        customFteInput.dispatchEvent(new Event('input', { bubbles: true }));
        customFteInput.dispatchEvent(new Event('change', { bubbles: true }));
        workloadFilled = true;
      }
    }

    document.querySelector('input[name="btn_spocitat"]')?.addEventListener('click', () => {
      void storageSet(SETTINGS_KEY, {
        workplace: workplaceSelect?.value || '',
      });
    });

    return {
      nameFilled: Boolean(nameInput?.value),
      workplaceFilled: Boolean(workplace),
      workplaceFromPortal: Boolean(profile.workplace),
      workloadFilled,
      dailyHours: profile.dailyHours || null,
      fte: profile.fte || null,
    };
  }

  async function setupEvidenceSettings(records, profile, refreshMessage = '') {
    const filled = await fillAndRememberEvidenceSettings(profile);
    const panel = createPanel('Dovolená z Personálního portálu');
    if (refreshMessage) addText(panel, refreshMessage, refreshMessage.startsWith('Automaticky') ? 'zcu-success' : 'zcu-warning');
    const months = recordMonths(records);
    if (!months.length) {
      addText(panel, 'Nejdříve načtěte schválenou dovolenou z Personálního portálu.', 'zcu-warning');
      addVacationPortalHelp(panel);
      return;
    }

    const profileMessage = filled.nameFilled ? ' Jméno je doplněné.' : '';
    const workplaceMessage = filled.workplaceFromPortal
      ? ' Pracoviště bylo doplněno podle pracovního poměru.'
      : filled.workplaceFilled
      ? ' Pracoviště bylo obnoveno z minulého použití.'
      : ' Pracoviště vyberte poprvé ručně; po kliknutí na Spočítat si je skript zapamatuje.';
    const workloadMessage = filled.workloadFilled
      ? ` Úvazek byl odvozen jako ${String(filled.dailyHours).replace('.', ',')} h denně (${String(filled.fte).replace('.', ',')} FTE).`
      : ' Výši úvazku se z načtených záznamů nepodařilo spolehlivě určit.';
    addText(panel, `Načteno ${records.length} záznamů.${profileMessage}${workplaceMessage}${workloadMessage}`);
    const monthSelect = document.querySelector('select[name="mesic"]');
    for (const [key, label] of months) {
      addButton(panel, label, () => {
        if (!monthSelect) return;
        const [year, month] = key.split('-');
        monthSelect.value = `${Number(month)}_${year}`;
        monthSelect.dispatchEvent(new Event('change', { bubbles: true }));
        monthSelect.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, true);
    }
    addVacationPortalHelp(panel);
  }

  function vacationForDay(records, date) {
    const time = date.getTime();
    for (const record of records) {
      const start = parseStoredDate(record.start);
      const end = parseStoredDate(record.end);
      if (!start || !end || time < start.getTime() || time > end.getTime()) continue;
      const isFirst = time === start.getTime();
      const isLast = time === end.getTime();
      return (isFirst && record.halfFirst) || (isLast && record.halfLast) ? 'puldov' : 'dovolena';
    }
    return null;
  }

  function applyVacation(records) {
    const month = Number(document.querySelector('input[name="mesic"]')?.value);
    const year = Number(document.querySelector('input[name="rok"]')?.value);
    if (!month || !year) return { changed: 0, skipped: 0 };

    let changed = 0;
    let skipped = 0;
    for (const select of document.querySelectorAll('select')) {
      const match = select.name.match(/^d\[(\d+)]\[neprit_duvod]$/);
      if (!match) continue;
      const day = Number(match[1]);
      const value = vacationForDay(records, new Date(year, month - 1, day));
      if (!value) continue;

      const working = document.querySelector(`input[name="d[${day}][pracovni]"]`)?.value === '1';
      const holiday = document.querySelector(`input[name="d[${day}][svatek]"]`)?.value === '1';
      if (!working || holiday) {
        skipped += 1;
        continue;
      }

      select.value = value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      changed += 1;
    }
    return { changed, skipped };
  }

  function setupEvidenceResult(records, refreshMessage = '') {
    const panel = createPanel('Dovolená z Personálního portálu');
    if (refreshMessage) addText(panel, refreshMessage, refreshMessage.startsWith('Automaticky') ? 'zcu-success' : 'zcu-warning');
    const status = addText(panel, `Připraveno ${records.length} záznamů. Doplnění samo formulář neodešle.`);
    addButton(panel, 'Doplnit dovolenou', () => {
      const { changed, skipped } = applyVacation(records);
      if (!changed) {
        status.textContent = 'Pro tento měsíc nebyl nalezen žádný pracovní den dovolené.';
        status.className = 'zcu-warning';
        return;
      }
      status.textContent = `Doplněno ${changed} pracovních dnů${skipped ? `, ${skipped} svátků nebo víkendů přeskočeno` : ''}. Zkontrolujte tabulku a klikněte na Přepočítat.`;
      status.className = 'zcu-success';
      document.querySelector('input[name="btn_prepocitat"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    addText(panel, 'Před přepočtem můžete kterýkoli den ručně upravit.', 'zcu-note');
    addVacationPortalHelp(panel);
  }

  async function setupEvidence() {
    addStyles();
    let stored = await getStoredData();
    let refreshMessage = '';
    if (!wasLoadedToday(stored.savedAt) && typeof chrome !== 'undefined' && chrome.runtime?.id) {
      const loadingPanel = createPanel('Dovolená z Personálního portálu');
      addText(loadingPanel, 'Kontroluji aktuální dovolenou na Personálním portálu…');
      const refreshed = await refreshVacationInBackground();
      if (refreshed) {
        stored = await getStoredData();
        refreshMessage = `Automaticky načteno ${stored.records.length} záznamů dnes v ${new Intl.DateTimeFormat('cs-CZ', { timeStyle: 'short' }).format(new Date(stored.savedAt))}.`;
      } else {
        refreshMessage = 'Automatické načtení se nepodařilo. Otevřete Personální portál pomocí odkazu níže.';
      }
    }
    const { records, profile } = stored;
    if (document.querySelector('select[name="mesic"]')) {
      await setupEvidenceSettings(records, profile, refreshMessage);
    } else if (document.querySelector('input[name="rok"]') && document.querySelector('select[name^="d["]')) {
      setupEvidenceResult(records, refreshMessage);
    }
  }

  if (location.hostname === CP_HOST) void setupPersonalPortal();
  if (location.hostname === EVIDENCE_HOST) void setupEvidence();
})();

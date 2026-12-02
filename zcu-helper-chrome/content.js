// ==UserScript==
// @name         Pomocník zaměstnance ZČU – přenos dovolené
// @namespace    https://zcu.cz/
// @version      1.2.9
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
  const MONTH_VISITS_KEY = 'zcu-evidence-month-visits-v1';
  const CONSENT_KEY = 'zcu-vacation-consent-v1';
  const MONTH_VISIT_TTL_MS = 10 * 60 * 1000;
  const AUTO_RECALC_MARKER_KEY = 'zcu-evidence-auto-recalc-v1';
  const AUTO_RECALC_MARKER_TTL_MS = 2 * 60 * 1000;
  const CP_HOST = 'cp.zcu.cz';
  const EVIDENCE_HOST = 'home.zcu.cz';
  const VACATION_PORTAL_URL = 'https://cp.zcu.cz/PersonalniPortal/ZadankaOPracovniVolno';
  const WORK_EVIDENCE_URL = 'https://home.zcu.cz/~fialar/evidence/';
  const CONTACT_EMAIL = 'miroslav.jirik@gmail.com';
  // Čísla středisek ZČU
  const WORKPLACE_BY_EMPLOYMENT_CODE = {
    '21130': 'KTO',
    '21140': 'KKS',
    '21150': 'KKE',
    '21170': 'KMM',
    '21180': 'KPV',
    '21200': 'RTI',
    '21800': 'DFST',
    '22130': 'KET',
    '22150': 'KEE',
    '22160': 'KEV',
    '22180': 'KEP',
    '22190': 'RICE',
    '22200': 'KEI',
    '22800': 'DFEL',
    '32110': 'KTP',
    '32120': 'KPD',
    '32130': 'KPO',
    '32140': 'KTR',
    '32150': 'KOP',
    '32160': 'KPP',
    '32170': 'KUP',
    '32190': 'KSP',
    '32300': 'KSR',
    '32410': 'KFP',
    '32420': 'KMP',
    '33110': 'KAR',
    '33130': 'KSA',
    '33150': 'KFI',
    '33160': 'KAP',
    '33170': 'KBS',
    '33200': 'KSS',
    '33210': 'KHV',
    '33800': 'DFF',
    '41100': 'KAU',
    '41200': 'KDU',
    '41300': 'KGI',
    '41400': 'KVU',
    '41500': 'KTD',
    '41800': 'DDU',
    '42220': 'KPS',
    '42230': 'KHK',
    '42240': 'KVK',
    '42250': 'KTV',
    '42270': 'KVD',
    '42310': 'KČJ',
    '42320': 'KAN',
    '42330': 'KNJ',
    '42340': 'KRF',
    '42350': 'KHI',
    '42360': 'KPG',
    '42420': 'KMT',
    '42430': 'KCH',
    '42460': 'CBG',
    '51110': 'KEM',
    '51120': 'KFU',
    '51130': 'KMO',
    '51160': 'KPM',
    '51170': 'KGE',
    '51800': 'DFEK',
    '51830': 'SPA',
    '52110': 'KFY',
    '52120': 'KME',
    '52130': 'KMA',
    '52140': 'KKY',
    '52150': 'KIV',
    '52160': 'KGM',
    '52200': 'NTIS',
    '52210': 'NTIS',
    '52220': 'NTIS',
    '52230': 'NTIS',
    '52240': 'NTIS',
    '52250': 'NTIS',
    '52260': 'NTIS',
    '52800': 'DAV',
    '53110': 'KAZ',
    '53130': 'KFE',
    '53140': 'KOS',
    '53800': 'DFZ',
    '61800': 'SVC',
    '61910': 'IEP',
    '61920': 'CPB',
    '61930': 'IRT',
    '61940': 'MST',
    '61950': 'HBM',
    '61960': 'RAM',
    '63100': 'UJP-S',
    '63200': 'OAJ',
    '63300': 'ONJ',
    '63400': 'ORJ',
    '63500': 'OSJ',
    '65000': 'UTS',
    '90110': 'KR',
    '90120': 'OPR',
    '90130': 'IA',
    '90140': 'IO',
    '90320': 'STUD',
    '90340': 'OCV',
    '90380': 'U3V',
    '90420': 'VVT',
    '90520': 'STR',
    '90740': 'EO',
    '91300': 'PC-S',
    '91400': 'PC-OAP',
    '91600': 'PC-ORP',
    '94100': 'UK-S',
    '94200': 'UK-AZ',
    '94300': 'UK-PED',
    '94400': 'UK-PRA',
    '94500': 'UK-BOR',
    '94600': 'UK-EKO',
    '94800': 'UK-VYD',
    '98100': 'OUP',
    '98200': 'CIV-S',
    '98600': 'OIS',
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
      #zcu-vacation-sync.zcu-inline {
        position: relative; right: auto; bottom: auto; z-index: auto;
        width: auto; max-width: 720px; margin: 12px 0;
        box-shadow: 0 4px 14px rgba(19, 44, 73, .14);
      }
      #zcu-vacation-sync strong { display: block; margin-bottom: 6px; font-size: 16px; }
      #zcu-vacation-sync .zcu-panel-heading {
        display: flex; align-items: center; gap: 8px; padding-right: 28px;
      }
      #zcu-vacation-sync .zcu-panel-heading img {
        position: absolute; top: 12px; right: 12px;
        display: block; width: 20px; height: 20px; flex: none;
      }
      #zcu-vacation-sync .zcu-contact {
        position: absolute; right: 10px; bottom: 10px;
      }
      #zcu-vacation-sync > :nth-last-child(2) { margin-right: 38px; }
      #zcu-vacation-sync .zcu-contact a {
        display: flex; align-items: center; justify-content: center;
        width: 26px; height: 26px; border-radius: 4px;
        color: #53677a; text-decoration: none;
      }
      #zcu-vacation-sync .zcu-contact a:hover,
      #zcu-vacation-sync .zcu-contact a:focus {
        color: #075a9c; background: #edf4fa;
      }
      #zcu-vacation-sync .zcu-contact svg { width: 18px; height: 18px; }
      #zcu-vacation-sync p { margin: 6px 0 12px; }
      #zcu-vacation-sync button,
      #zcu-vacation-sync .zcu-portal-link {
        min-height: 38px; margin: 4px 6px 0 0; padding: 8px 13px; border: 0;
        border-radius: 6px; background: #075a9c; color: #fff; cursor: pointer;
        font: bold 14px Arial, sans-serif;
      }
      #zcu-vacation-sync .zcu-portal-link {
        display: inline-flex; align-items: center; box-sizing: border-box;
        text-decoration: underline;
      }
      #zcu-vacation-sync button.secondary,
      #zcu-vacation-sync .zcu-portal-link.secondary { background: #e8eef5; color: #183b59; }
      #zcu-vacation-sync button.zcu-month-visited {
        background: #dce8f2; color: #607487; font-weight: normal;
      }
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
      #zcu-vacation-sync .zcu-month-list { margin: 4px 0 8px; }
      select.zcu-autofilled { outline: 2px solid #4b9b68; background: #edf8f0; }
      select.zcu-conflict { outline: 2px solid #c47a13; background: #fff4df; }
    `;
    document.head.appendChild(style);
  }

  function createPanel(title, anchor = null, placement = 'after') {
    document.querySelector('#zcu-vacation-sync')?.remove();
    const panel = document.createElement('section');
    panel.id = 'zcu-vacation-sync';
    panel.setAttribute('aria-live', 'polite');
    if (anchor?.parentNode) panel.className = 'zcu-inline';
    const heading = document.createElement('strong');
    heading.className = 'zcu-panel-heading';
    const icon = document.createElement('img');
    icon.src = chrome.runtime.getURL('icons/icon-32.png');
    icon.alt = '';
    heading.append(icon, document.createTextNode(title));
    panel.appendChild(heading);
    const footer = document.createElement('div');
    footer.className = 'zcu-contact';
    const contactLink = document.createElement('a');
    contactLink.href = `mailto:${CONTACT_EMAIL}`;
    contactLink.title = 'Kontaktovat autora';
    contactLink.setAttribute('aria-label', 'Kontaktovat autora');
    const envelope = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    envelope.setAttribute('viewBox', '0 0 24 24');
    envelope.setAttribute('fill', 'none');
    envelope.setAttribute('stroke', 'currentColor');
    envelope.setAttribute('stroke-width', '1.8');
    envelope.setAttribute('stroke-linecap', 'round');
    envelope.setAttribute('stroke-linejoin', 'round');
    envelope.setAttribute('aria-hidden', 'true');
    const outline = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    outline.setAttribute('x', '2.5');
    outline.setAttribute('y', '5');
    outline.setAttribute('width', '19');
    outline.setAttribute('height', '14');
    outline.setAttribute('rx', '2');
    const flap = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    flap.setAttribute('d', 'm3 6 9 7 9-7');
    envelope.append(outline, flap);
    contactLink.appendChild(envelope);
    footer.appendChild(contactLink);
    panel.appendChild(footer);
    if (anchor?.parentNode && placement === 'before') {
      anchor.parentNode.insertBefore(panel, anchor);
    } else if (anchor?.parentNode) {
      anchor.parentNode.insertBefore(panel, anchor.nextSibling);
    } else {
      document.body.appendChild(panel);
    }
    return panel;
  }

  function appendPanelContent(target, element) {
    target.insertBefore(element, target.querySelector(':scope > .zcu-contact'));
    return element;
  }

  function addText(panel, text, className = '') {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    if (className) paragraph.className = className;
    return appendPanelContent(panel, paragraph);
  }

  function addButton(panel, label, onClick, secondary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (secondary) button.className = 'secondary';
    button.addEventListener('click', onClick);
    return appendPanelContent(panel, button);
  }

  function addDataRemovalControl(panel) {
    addButton(panel, 'Odstranit všechna uložená data', async () => {
      const confirmed = window.confirm(
        'Opravdu odstranit všechny údaje uložené doplňkem v tomto prohlížeči? '
        + 'Budete znovu potvrzovat souhlas a případně vyplníte nastavení pracovní doby.'
      );
      if (!confirmed) return;
      await clearStoredExtensionData();
      if (location.hostname === CP_HOST) void setupPersonalPortal();
      if (location.hostname === EVIDENCE_HOST) void setupEvidence();
    }, true);
  }

  async function ensureConsent(anchor = null) {
    const consent = await storageGet(CONSENT_KEY, null);
    if (consent?.acceptedAt) return true;

    const panel = createPanel('Soukromí a ukládání údajů', anchor);
    addText(
      panel,
      'Doplněk pro přenos dovolené přečte v samostatné neaktivní kartě prohlížeče z Personálního portálu schválené žádanky '
      + '(termíny, rozsah a stav), jméno a služební údaje potřebné k předvyplnění Evidence. '
      + 'Ukládá je pouze lokálně v úložišti tohoto prohlížeče; neodesílá je autorovi ani třetím stranám.'
    );
    addText(
      panel,
      'Údaje slouží výhradně k předvyplnění Evidence pracovní doby. Kdykoli je můžete '
      + 'smazat tlačítkem „Odstranit všechna uložená data“.',
      'zcu-note'
    );
    const status = addText(panel, '', 'zcu-warning');
    addButton(panel, 'Souhlasím a pokračovat', async () => {
      await storageSet(CONSENT_KEY, { acceptedAt: new Date().toISOString() });
      if (location.hostname === CP_HOST) void setupPersonalPortal();
      if (location.hostname === EVIDENCE_HOST) void setupEvidence();
    });
    addButton(panel, 'Nesouhlasím', async () => {
      await clearStoredExtensionData();
      status.textContent = 'Bez souhlasu doplněk žádné údaje nenačítá ani neukládá.';
    }, true);
    return false;
  }

  function addRefreshButton(panel, onClick) {
    const button = addButton(panel, '↻', onClick);
    button.className = 'refresh';
    button.title = 'Znovu načíst dovolenou';
    button.setAttribute('aria-label', 'Znovu načíst dovolenou');
    return button;
  }

  function addVacationPortalHelp(panel, showInstructions = true) {
    const line = addText(panel, '');
    const link = document.createElement('a');
    link.className = showInstructions ? 'zcu-portal-link' : 'zcu-portal-link secondary';
    link.href = VACATION_PORTAL_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Načíst data z Personálního portálu';
    line.appendChild(link);
    if (showInstructions) {
      addText(
        panel,
        'V portálu se podle potřeby přihlaste. V panelu Přenos dovolené klikněte na Načíst dovolenou a potom na Přejít do evidence pracovní doby.',
        'zcu-note'
      );
    }
  }

  function addEvidenceRefreshStatus(panel, refreshStatus) {
    if (!refreshStatus) return;
    addText(panel, refreshStatus.text, refreshStatus.failed ? 'zcu-warning' : 'zcu-success');
    if (refreshStatus.failed) addVacationPortalHelp(panel);
  }

  function addWorkEvidenceButton(panel) {
    return addButton(panel, 'Přejít do evidence pracovní doby', () => {
      const openedWindow = window.open(WORK_EVIDENCE_URL, '_blank');
      if (openedWindow) openedWindow.opener = null;
    });
  }

  async function setupPersonalPortal() {
    addStyles();
    if (!await ensureConsent()) return;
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
    addDataRemovalControl(panel);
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
      return await chrome.runtime.sendMessage({ type: 'refresh-vacation-in-hidden-tab' });
    } catch (_error) {
      return null;
    }
  }

  async function clearStoredExtensionData() {
    const keys = [STORAGE_KEY, SETTINGS_KEY, MONTH_VISITS_KEY, CONSENT_KEY];
    if (typeof GM_deleteValue === 'function') {
      await Promise.all(keys.map((key) => GM_deleteValue(key)));
    } else if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      // Úložiště náleží pouze tomuto rozšíření, proto lze smazat i případné
      // budoucí lokálně uložené údaje bez zásahu do jiného doplňku.
      await chrome.storage.local.clear();
    }
    clearAutoRecalcMarker();
  }

  const WORK_SCHEDULE_FIELD_NAMES = [
    's[prac_od]', 's[prac_do]', 's[prest_od]', 's[prest_do]',
    ...Array.from({ length: 5 }, (_value, index) => index + 1).flatMap((day) => [
      `${day}[prac_od]`, `${day}[prac_do]`, `${day}[prest_od]`, `${day}[prest_do]`,
    ]),
  ];

  function scheduleInput(name) {
    return Array.from(document.querySelectorAll('input[name]')).find((input) => input.name === name) || null;
  }

  function readWorkSchedule() {
    return Object.fromEntries(WORK_SCHEDULE_FIELD_NAMES.map((name) => [
      name,
      scheduleInput(name)?.value || '',
    ]));
  }

  function restoreWorkSchedule(schedule) {
    if (!schedule || typeof schedule !== 'object') return;
    for (const name of WORK_SCHEDULE_FIELD_NAMES) {
      if (!Object.prototype.hasOwnProperty.call(schedule, name)) continue;
      const input = scheduleInput(name);
      const value = String(schedule[name] ?? '');
      if (!input || input.value === value) continue;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  async function getRecentMonthVisits() {
    const stored = await storageGet(MONTH_VISITS_KEY, {});
    const now = Date.now();
    const recent = Object.fromEntries(Object.entries(stored || {}).filter(([, timestamp]) =>
      Number.isFinite(Number(timestamp)) && now - Number(timestamp) < MONTH_VISIT_TTL_MS
    ));
    if (Object.keys(recent).length !== Object.keys(stored || {}).length) {
      await storageSet(MONTH_VISITS_KEY, recent);
    }
    return recent;
  }

  async function markMonthVisited(year, month) {
    const recent = await getRecentMonthVisits();
    recent[`${Number(year)}-${Number(month)}`] = Date.now();
    await storageSet(MONTH_VISITS_KEY, recent);
  }

  function readAutoRecalcMarker() {
    try {
      const marker = JSON.parse(sessionStorage.getItem(AUTO_RECALC_MARKER_KEY) || 'null');
      if (!marker || Date.now() - Number(marker.createdAt) >= AUTO_RECALC_MARKER_TTL_MS) {
        sessionStorage.removeItem(AUTO_RECALC_MARKER_KEY);
        return null;
      }
      return marker;
    } catch (_error) {
      return null;
    }
  }

  function setAutoRecalcMarker(monthKey) {
    try {
      sessionStorage.setItem(AUTO_RECALC_MARKER_KEY, JSON.stringify({
        monthKey,
        createdAt: Date.now(),
      }));
      return true;
    } catch (_error) {
      return false;
    }
  }

  function clearAutoRecalcMarker() {
    try {
      sessionStorage.removeItem(AUTO_RECALC_MARKER_KEY);
    } catch (_error) {
      // Není potřeba hlásit chybu; značka sama vyprší.
    }
  }

  async function fillAndRememberEvidenceSettings(profile) {
    const nameInput = document.querySelector('input[name="jmeno"]');
    const workplaceSelect = document.querySelector('select[name="pracoviste"]');
    const workloadSelect = document.querySelector('select[name="uvazek"]');
    const customFteInput = document.querySelector('input[name="uvazek_fte"]');
    const settings = await storageGet(SETTINGS_KEY, {});
    const workplace = profile.workplace || settings.workplace || '';
    restoreWorkSchedule(settings.workSchedule);

    if (nameInput && !nameInput.value && profile.name) {
      nameInput.value = profile.name;
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const workplaceOption = workplaceSelect && Array.from(workplaceSelect.options)
      .find((option) => option.value === workplace);
    if (workplaceOption) {
      workplaceSelect.value = workplace;
      workplaceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (workplaceSelect && !workplace && workplaceSelect.selectedIndex === 0) {
      // Evidence jinak předvolí CIV-S i pro člověka, jehož pracoviště neznáme.
      workplaceSelect.selectedIndex = -1;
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

    const rememberSettings = () => storageSet(SETTINGS_KEY, {
        workplace: workplaceSelect?.value || '',
        workSchedule: readWorkSchedule(),
      });
    for (const name of WORK_SCHEDULE_FIELD_NAMES) {
      const input = scheduleInput(name);
      input?.addEventListener('input', () => void rememberSettings());
      input?.addEventListener('change', () => void rememberSettings());
    }
    document.querySelector('input[name="btn_spocitat"]')?.addEventListener('click', () => void rememberSettings());

    return {
      nameFilled: Boolean(nameInput?.value),
      workplaceFilled: Boolean(workplaceOption),
      workplaceFromPortal: Boolean(workplaceOption && profile.workplace === workplace),
      workloadFilled,
      dailyHours: profile.dailyHours || null,
      fte: profile.fte || null,
      rememberSettings,
    };
  }

  async function setupEvidenceSettings(records, profile, refreshStatus) {
    const filled = await fillAndRememberEvidenceSettings(profile);
    const recentMonthVisits = await getRecentMonthVisits();
    const monthSelect = document.querySelector('select[name="mesic"]');
    const panel = createPanel('Dovolená z Personálního portálu', monthSelect);
    addEvidenceRefreshStatus(panel, refreshStatus);
    const months = recordMonths(records);
    if (!months.length) {
      if (!refreshStatus?.failed) {
        addText(panel, 'Nejdříve načtěte schválenou dovolenou z Personálního portálu.', 'zcu-warning');
        addVacationPortalHelp(panel);
      }
      addDataRemovalControl(panel);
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
    const actionStatus = addText(panel, 'Vyberte měsíc, který chcete připravit.', 'zcu-note');
    const submitButton = document.querySelector('input[name="btn_spocitat"]');
    const form = monthSelect?.closest('form');

    const processMonth = async (key) => {
      if (!monthSelect || !submitButton || !form) {
        actionStatus.textContent = 'Formulář Evidence se nepodařilo rozpoznat.';
        actionStatus.className = 'zcu-warning';
        return;
      }
      const [year, month] = key.split('-');
      const optionValue = `${Number(month)}_${year}`;
      if (!Array.from(monthSelect.options).some((option) => option.value === optionValue)) {
        actionStatus.textContent = 'Tento starší měsíc už aktuální formulář Evidence nenabízí.';
        actionStatus.className = 'zcu-warning';
        return;
      }
      monthSelect.value = optionValue;
      monthSelect.dispatchEvent(new Event('change', { bubbles: true }));

      const nameInput = document.querySelector('input[name="jmeno"]');
      const workplaceSelect = document.querySelector('select[name="pracoviste"]');
      const missing = !nameInput?.value.trim()
        ? { element: nameInput, message: 'Nejdříve vyplňte jméno.' }
        : !workplaceSelect?.value
        ? { element: workplaceSelect, message: 'Nejdříve vyberte pracoviště.' }
        : null;
      if (missing) {
        actionStatus.textContent = missing.message;
        actionStatus.className = 'zcu-warning';
        missing.element?.focus();
        missing.element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      actionStatus.textContent = `Připravuji ${monthLabel(Number(year), Number(month))}…`;
      actionStatus.className = 'zcu-success';
      await filled.rememberSettings();
      if (typeof form.requestSubmit === 'function') form.requestSubmit(submitButton);
      else submitButton.click();
    };

    const addMonthActions = (target, entries) => {
      for (const [key, label] of entries) {
        const button = addButton(target, `Zpracovat ${label}`, () => void processMonth(key), refreshStatus?.failed);
        const [year, month] = key.split('-').map(Number);
        const description = describeVacationDays(records, year, month);
        button.title = description;
        button.setAttribute('aria-description', description);
        if (recentMonthVisits[key]) {
          button.classList.add('zcu-month-visited');
          button.title = `${description} Tento měsíc byl otevřen během posledních 10 minut.`;
          const remaining = MONTH_VISIT_TTL_MS - (Date.now() - Number(recentMonthVisits[key]));
          setTimeout(() => {
            button.classList.remove('zcu-month-visited');
            button.title = description;
          }, Math.max(0, remaining));
        }
      }
    };

    const newestFirst = [...months].reverse();
    const oldestVisibleYear = new Date().getFullYear() - 2;
    const recentMonths = newestFirst.filter(([key]) => Number(key.slice(0, 4)) >= oldestVisibleYear);
    const olderMonths = newestFirst.filter(([key]) => Number(key.slice(0, 4)) < oldestVisibleYear);
    const recentContainer = document.createElement('div');
    recentContainer.className = 'zcu-month-list';
    appendPanelContent(panel, recentContainer);
    addMonthActions(recentContainer, recentMonths);

    if (olderMonths.length) {
      const olderContainer = document.createElement('div');
      olderContainer.className = 'zcu-month-list';
      olderContainer.hidden = true;
      const toggle = addButton(panel, `Zobrazit starší měsíce (${olderMonths.length})`, () => {
        olderContainer.hidden = !olderContainer.hidden;
        toggle.textContent = olderContainer.hidden
          ? `Zobrazit starší měsíce (${olderMonths.length})`
          : 'Skrýt starší měsíce';
      }, true);
      appendPanelContent(panel, olderContainer);
      addMonthActions(olderContainer, olderMonths);
    }
    if (!refreshStatus?.failed) addVacationPortalHelp(panel, false);
    addDataRemovalControl(panel);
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

  function easterSunday(year) {
    // Oudinův výpočet pro gregoriánský kalendář (US Naval Observatory).
    const century = Math.trunc(year / 100);
    const goldenNumber = year % 19;
    const lunarCorrection = Math.trunc((century - 17) / 25);
    const epact = (century - Math.trunc(century / 4) -
      Math.trunc((century - lunarCorrection) / 3) + 19 * goldenNumber + 15) % 30;
    const correctedEpact = epact - Math.trunc(epact / 28) *
      (1 - Math.trunc(epact / 28) * Math.trunc(29 / (epact + 1)) * Math.trunc((21 - goldenNumber) / 11));
    const weekday = (year + Math.trunc(year / 4) + correctedEpact + 2 - century + Math.trunc(century / 4)) % 7;
    const offset = correctedEpact - weekday;
    return new Date(year, 2, 28 + offset);
  }

  function describeVacationDays(records, year, month) {
    const holidays = new Set([
      '1-1', '5-1', '5-8', '7-5', '7-6', '9-28', '10-28', '11-17', '12-24', '12-25', '12-26',
    ]);
    const easter = easterSunday(year);
    const goodFriday = new Date(year, easter.getMonth(), easter.getDate() - 2);
    const easterMonday = new Date(year, easter.getMonth(), easter.getDate() + 1);
    for (const date of [goodFriday, easterMonday]) {
      holidays.add(`${date.getMonth() + 1}-${date.getDate()}`);
    }

    let total = 0;
    for (const date = new Date(year, month - 1, 1); date.getMonth() === month - 1; date.setDate(date.getDate() + 1)) {
      if (date.getDay() === 0 || date.getDay() === 6 || holidays.has(`${month}-${date.getDate()}`)) continue;
      const vacation = vacationForDay(records, date);
      if (vacation) total += vacation === 'puldov' ? 0.5 : 1;
    }

    const unit = !Number.isInteger(total) ? 'dne' : total === 1 ? 'den' : total >= 2 && total <= 4 ? 'dny' : 'dnů';
    return `Načtená dovolená: ${total.toLocaleString('cs-CZ')} ${unit}.`;
  }

  function applyVacation(records) {
    const month = Number(document.querySelector('input[name="mesic"]')?.value);
    const year = Number(document.querySelector('input[name="rok"]')?.value);
    if (!month || !year) return { changed: 0, skipped: 0 };

    let changed = 0;
    let skipped = 0;
    let conflicts = 0;
    let alreadySet = 0;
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

      if (select.value === value) {
        select.classList.add('zcu-autofilled');
        alreadySet += 1;
        continue;
      }
      if (select.value) {
        select.classList.add('zcu-conflict');
        conflicts += 1;
        continue;
      }

      select.value = value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      select.classList.add('zcu-autofilled');
      changed += 1;
    }
    return { changed, skipped, conflicts, alreadySet };
  }

  async function setupEvidenceResult(records, refreshStatus) {
    const resultTable = document.querySelector('select[name^="d["]')?.closest('table');
    const panel = createPanel('Dovolená z Personálního portálu', resultTable, 'before');
    addEvidenceRefreshStatus(panel, refreshStatus);
    const month = Number(document.querySelector('input[name="mesic"]')?.value);
    const year = Number(document.querySelector('input[name="rok"]')?.value);
    if (month && year) await markMonthVisited(year, month);
    const monthKey = `${year}-${month}`;
    const marker = readAutoRecalcMarker();
    const returnedFromAutoRecalc = marker?.monthKey === monthKey;
    if (returnedFromAutoRecalc) clearAutoRecalcMarker();
    const { changed, skipped, conflicts, alreadySet } = applyVacation(records);
    const statusParts = [];
    if (changed) statusParts.push(`automaticky doplněno ${changed} pracovních dnů`);
    if (alreadySet) statusParts.push(`${alreadySet} dnů již bylo nastaveno stejně`);
    if (skipped) statusParts.push(`${skipped} svátků nebo nepracovních dnů přeskočeno`);
    if (conflicts) statusParts.push(`${conflicts} konfliktů nepřepsáno`);
    const recalculateButton = document.querySelector('input[name="btn_prepocitat"]');
    const canAutoRecalculate = Boolean(
      changed > 0 && conflicts === 0 && recalculateButton && !returnedFromAutoRecalc &&
      setAutoRecalcMarker(monthKey)
    );
    let statusMessage;
    if (returnedFromAutoRecalc) {
      statusMessage = statusParts.length
        ? `${statusParts.join(', ')}. Formulář byl automaticky přepočítán; zkontrolujte výsledek.`
        : 'Formulář byl automaticky přepočítán; zkontrolujte výsledek.';
    } else if (canAutoRecalculate) {
      statusMessage = `${statusParts.join(', ')}. Automaticky spouštím Přepočítat…`;
    } else if (statusParts.length) {
      statusMessage = `${statusParts.join(', ')}. Zkontrolujte zvýrazněná pole a klikněte na Přepočítat.`;
    } else {
      statusMessage = 'Pro tento měsíc nebyl nalezen žádný pracovní den dovolené.';
    }
    addText(panel, statusMessage, conflicts || !statusParts.length ? 'zcu-warning' : 'zcu-success');
    if (conflicts) {
      addText(panel, 'Oranžová pole už obsahují jiný druh nepřítomnosti a doplněk je záměrně nezměnil.', 'zcu-warning');
    }
    addText(
      panel,
      conflicts
        ? 'Po vyřešení konfliktů spusťte Přepočítat ručně.'
        : 'Zelená pole byla doplněna. Tisk ani export doplněk nikdy nespouští automaticky.',
      'zcu-note'
    );
    const backButton = document.querySelector('input[name="btn_nastaveni"]');
    if (backButton) addButton(panel, '← Zpět k výběru měsíce', () => backButton.click(), true);
    addDataRemovalControl(panel);

    if (canAutoRecalculate) {
      setTimeout(() => recalculateButton.click(), 0);
    }
  }

  async function setupEvidence() {
    addStyles();
    const consentAnchor = document.querySelector('select[name="mesic"]') ||
      document.querySelector('select[name^="d["]')?.closest('table');
    if (!await ensureConsent(consentAnchor)) return;
    let stored = await getStoredData();
    let refreshStatus;
    if (!wasLoadedToday(stored.savedAt) && typeof chrome !== 'undefined' && chrome.runtime?.id) {
      const loadingPanel = createPanel('Dovolená z Personálního portálu');
      addText(loadingPanel, 'Kontroluji aktuální dovolenou na Personálním portálu…');
      const refreshed = await refreshVacationInBackground();
      if (refreshed?.ok) {
        stored = await getStoredData();
        refreshStatus = {
          text: `Automaticky načteno ${stored.records.length} záznamů dnes v ${new Intl.DateTimeFormat('cs-CZ', { timeStyle: 'short' }).format(new Date(stored.savedAt))}.`,
        };
      } else {
        const message = refreshed?.requiresSignIn
          ? 'Pro načtení dovolené se přihlaste k ZČU.'
          : 'Automatické načtení dovolené se nepodařilo.';
        const cachedMessage = stored.records.length ? ' Níže jsou dříve uložené údaje o dovolené.' : '';
        refreshStatus = { failed: true, text: message + cachedMessage };
      }
    }
    const { records, profile } = stored;
    if (document.querySelector('select[name="mesic"]')) {
      await setupEvidenceSettings(records, profile, refreshStatus);
    } else if (document.querySelector('input[name="rok"]') && document.querySelector('select[name^="d["]')) {
      await setupEvidenceResult(records, refreshStatus);
    }
  }

  if (location.hostname === CP_HOST) {
    chrome.runtime?.onMessage?.addListener((message, _sender, sendResponse) => {
      if (message?.type !== 'extract-vacation-data') return false;
      void saveVacationData().then((result) => sendResponse({
        ok: result.ok,
        records: result.records.length,
        visibleRows: result.visibleRows,
      }));
      return true;
    });
    void setupPersonalPortal();
  }
  if (location.hostname === EVIDENCE_HOST) void setupEvidence();
})();

const VACATION_PORTAL_URL = 'https://cp.zcu.cz/PersonalniPortal/ZadankaOPracovniVolno';
const REFRESH_TIMEOUT_MS = 30000;
const RETRY_DELAY_MS = 500;

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function refreshVacationInHiddenTab() {
  let tabId;
  try {
    const tab = await chrome.tabs.create({ url: VACATION_PORTAL_URL, active: false });
    tabId = tab.id;
    if (typeof tabId !== 'number') {
      return { ok: false, error: 'Nepodařilo se otevřít kartu Personálního portálu.' };
    }

    const deadline = Date.now() + REFRESH_TIMEOUT_MS;
    while (Date.now() < deadline) {
      try {
        const response = await chrome.tabs.sendMessage(tabId, { type: 'extract-vacation-data' });
        if (response?.ok || response?.requiresSignIn) return response;
      } catch (_error) {
        // Karta je ještě v SSO přesměrování nebo se content script dosud nenačetl.
      }
      await wait(RETRY_DELAY_MS);
    }
    return { ok: false, error: 'Přihlášení nebo načtení tabulky Personálního portálu trvalo příliš dlouho.' };
  } catch (error) {
    return { ok: false, error: error?.message || 'Načtení se nezdařilo.' };
  } finally {
    if (typeof tabId === 'number') {
      await chrome.tabs.remove(tabId).catch(() => undefined);
    }
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'refresh-vacation-in-hidden-tab') return false;

  void refreshVacationInHiddenTab().then(sendResponse);
  return true;
});

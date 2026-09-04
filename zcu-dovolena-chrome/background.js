const VACATION_PORTAL_URL = 'https://cp.zcu.cz/PersonalniPortal/ZadankaOPracovniVolno';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'fetch-vacation-page') return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  fetch(VACATION_PORTAL_URL, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    redirect: 'follow',
    signal: controller.signal,
  })
    .then(async (response) => {
      const html = await response.text();
      sendResponse({
        ok: response.ok && html.includes('gridView_DXMainTable'),
        status: response.status,
        html,
      });
    })
    .catch((error) => {
      sendResponse({ ok: false, error: error?.message || 'Načtení se nezdařilo.' });
    })
    .finally(() => clearTimeout(timeout));

  return true;
});

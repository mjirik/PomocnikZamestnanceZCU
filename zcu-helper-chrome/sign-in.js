chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'extract-vacation-data') return;

  if (document.querySelector('form input[type="password"]')) {
    sendResponse({ ok: false, requiresSignIn: true });
  }
});

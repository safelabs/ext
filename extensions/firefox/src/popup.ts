import { MESSAGE_TYPES } from '@safelabs/browser-adapter';
import browser from 'webextension-polyfill';

const reportBtn = document.getElementById('report-page');
const status = document.getElementById('status');

reportBtn?.addEventListener('click', async () => {
  if (status) status.textContent = 'Opening report…';
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');

    await browser.tabs.sendMessage(tab.id, {
      type: MESSAGE_TYPES.OPEN_REPORT,
      payload: { reportType: 'page' },
    });
    if (status) status.textContent = 'Report overlay opened on page.';
    window.close();
  } catch {
    if (status) status.textContent = 'Could not open report. Try refreshing the page.';
  }
});

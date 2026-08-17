const SITE_LABELS = {
  "nytimes": "The New York Times",
  "reuters": "Reuters",
  "inquirer": "The Philadelphia Inquirer",
  "wsj": "The Wall Street Journal",
  "washpost": "The Washington Post",
  "ap": "Associated Press",
  "cnn": "CNN",
  "nbc": "NBC News",
  "cbs": "CBS News",
  "abc": "ABC News",
  "npr": "NPR",
  "usatoday": "USA Today",
  "fox": "Fox News"
};

document.addEventListener('DOMContentLoaded', async () => {
  const master = document.getElementById('allSitesEnabled');
  const siteList = document.getElementById('site-list');
  const status = document.getElementById('status');

  const defaults = {
    allSitesEnabled: true,
    sites: Object.fromEntries(
      Object.keys(SITE_LABELS).map(key => [key, true])
    )
  };

  const state = await chrome.storage.local.get(defaults);

  master.checked = state.allSitesEnabled !== false;

  for (const [key, label] of Object.entries(SITE_LABELS)) {
    const row = document.createElement('label');
    row.className = 'site';

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.site = key;
    box.checked = state.sites?.[key] !== false;

    const text = document.createElement('span');
    text.textContent = label;

    row.append(box, text);
    siteList.appendChild(row);

    box.addEventListener('change', saveSites);
  }

  master.addEventListener('change', async () => {
    await chrome.storage.local.set({
      allSitesEnabled: master.checked
    });

    showSaved();
  });

  async function saveSites() {
    const sites = {};

    siteList.querySelectorAll('input[data-site]').forEach(box => {
      sites[box.dataset.site] = box.checked;
    });

    await chrome.storage.local.set({ sites });
    showSaved();
  }

  function showSaved() {
    status.textContent = 'Saved.';
    setTimeout(() => {
      status.textContent = '';
    }, 1200);
  }
});

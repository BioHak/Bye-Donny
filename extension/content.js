(() => {
  'use strict';

  const BUTTON_ID = 'bye-donny-button';
  const HIDDEN_CLASS = 'bye-donny-hidden';
  const ORIGINAL_DISPLAY_ATTR = 'data-bye-donny-original-display';

  const trumpRegex =
    /\b(?:donald\s+j\.?\s+trump|donald\s+trump|president\s+trump|mr\.?\s+trump|trump)\b/i;

  const SITE_CONFIG = {
  "nytimes": {
    "label": "The New York Times",
    "hosts": [
      "nytimes.com",
      "www.nytimes.com"
    ]
  },
  "reuters": {
    "label": "Reuters",
    "hosts": [
      "reuters.com",
      "www.reuters.com"
    ]
  },
  "inquirer": {
    "label": "The Philadelphia Inquirer",
    "hosts": [
      "inquirer.com",
      "www.inquirer.com",
      "philly.com",
      "www.philly.com"
    ]
  },
  "wsj": {
    "label": "The Wall Street Journal",
    "hosts": [
      "wsj.com",
      "www.wsj.com"
    ]
  },
  "washpost": {
    "label": "The Washington Post",
    "hosts": [
      "washingtonpost.com",
      "www.washingtonpost.com"
    ]
  },
  "ap": {
    "label": "Associated Press",
    "hosts": [
      "apnews.com",
      "www.apnews.com"
    ]
  },
  "cnn": {
    "label": "CNN",
    "hosts": [
      "cnn.com",
      "www.cnn.com"
    ]
  },
  "nbc": {
    "label": "NBC News",
    "hosts": [
      "nbcnews.com",
      "www.nbcnews.com"
    ]
  },
  "cbs": {
    "label": "CBS News",
    "hosts": [
      "cbsnews.com",
      "www.cbsnews.com"
    ]
  },
  "abc": {
    "label": "ABC News",
    "hosts": [
      "abcnews.go.com"
    ]
  },
  "npr": {
    "label": "NPR",
    "hosts": [
      "npr.org",
      "www.npr.org"
    ]
  },
  "usatoday": {
    "label": "USA Today",
    "hosts": [
      "usatoday.com",
      "www.usatoday.com"
    ]
  },
  "fox": {
    "label": "Fox News",
    "hosts": [
      "foxnews.com",
      "www.foxnews.com"
    ]
  }
};

  let enabled = false;
  let allSitesEnabled = true;
  let siteSettings = {};
  let debounceTimer = null;

  function currentSiteKey() {
    const host = location.hostname.toLowerCase();
    return Object.keys(SITE_CONFIG).find(
      key => SITE_CONFIG[key].hosts.includes(host)
    ) || null;
  }

  function siteIsEnabled() {
    const key = currentSiteKey();
    if (!key) return false;
    if (!allSitesEnabled) return siteSettings[key] !== false;
    return siteSettings[key] !== false;
  }

  function getCandidateElements() {
    return document.querySelectorAll(
      'h1, h2, h3, h4, h5, [role="heading"], ' +
      '[data-testid*="headline"], [data-testid*="Headline"], ' +
      '[class*="headline"], [class*="Headline"], a[href]'
    );
  }

  function isLikelyArticlePage() {
    const site = currentSiteKey();

    if (site === 'nytimes') {
      return /^\/\d{4}\/\d{2}\/\d{2}\//.test(location.pathname);
    }

    const article = document.querySelector('main article, article[role="article"]');
    const h1 = document.querySelector('main h1, article h1');
    const bodyText = article ? (article.innerText || '').trim() : '';

    return Boolean(article && h1 && bodyText.length > 1800);
  }

  function scoreAncestor(node) {
    const text = (node.innerText || '').trim();
    if (text.length < 20 || text.length > 4000) return -1;

    const rect = node.getBoundingClientRect();
    if (
      rect.width < 160 ||
      rect.width > 1800 ||
      rect.height < 35 ||
      rect.height > 1200
    ) return -1;

    const headingCount =
      node.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]').length;
    const linkCount = node.querySelectorAll('a[href]').length;
    const imageCount = node.querySelectorAll('img,picture,video').length;

    let score = 0;
    if (headingCount >= 1) score += 4;
    if (imageCount >= 1) score += 3;
    if (linkCount >= 1) score += 1;
    if (linkCount >= 2) score += 1;
    if (text.length <= 1200) score += 2;
    if (text.length <= 600) score += 1;

    return score;
  }


  function countIndependentHeadlines(node) {
    const headings = Array.from(
      node.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]')
    ).filter(h => {
      const text = (h.innerText || h.textContent || '').trim();
      return text.length >= 12;
    });

    return headings.length;
  }

  function findCompactSingleStoryContainer(el) {
    if (!(el instanceof Element)) return null;

    let node = el.parentElement;
    let best = null;
    let bestScore = -1;

    for (let depth = 0; node && depth < 6; depth++, node = node.parentElement) {
      if (node === document.body || node === document.documentElement) break;

      const text = (node.innerText || '').trim();
      const rect = node.getBoundingClientRect();
      const headlineCount = countIndependentHeadlines(node);
      const imageCount = node.querySelectorAll('img,picture,video').length;
      const linkCount = node.querySelectorAll('a[href]').length;

      // CNN/CBS often wrap several stories in one module. Never hide a
      // container that appears to hold multiple independent headlines.
      if (headlineCount > 1) continue;

      const saneSize =
        text.length >= 20 &&
        text.length <= 1800 &&
        rect.width >= 150 &&
        rect.width <= 1100 &&
        rect.height >= 35 &&
        rect.height <= 750;

      if (!saneSize) continue;

      let score = 0;
      if (headlineCount === 1) score += 5;
      if (imageCount >= 1) score += 2;
      if (linkCount >= 1) score += 1;
      if (text.length <= 900) score += 2;
      if (text.length <= 450) score += 1;

      if (score > bestScore) {
        best = node;
        bestScore = score;
      }

      if (score >= 8) return node;
    }

    return best;
  }

  function findBestStoryContainer(el) {
    if (!(el instanceof Element)) return null;

    const site = currentSiteKey();

    if (site === 'cnn' || site === 'cbs') {
      const compact = findCompactSingleStoryContainer(el);
      if (compact) return compact;
    }

    const semantic = el.closest(
      'article, li, [role="article"], ' +
      '[data-testid*="story"], [data-testid*="Story"], ' +
      '[data-testid*="card"], [data-testid*="Card"], ' +
      '[class*="story"], [class*="Story"], ' +
      '[class*="card"], [class*="Card"], ' +
      '[class*="promo"], [class*="Promo"], ' +
      '[class*="teaser"], [class*="Teaser"]'
    );

    if (semantic && scoreAncestor(semantic) >= 4) {
      return semantic;
    }

    let node = el.parentElement;
    let best = null;
    let bestScore = -1;

    for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
      if (node === document.body || node === document.documentElement) break;

      const score = scoreAncestor(node);
      if (score > bestScore) {
        best = node;
        bestScore = score;
      }

      // Good-enough early exit for a compact full story card.
      if (score >= 8) return node;
    }

    return best || el.closest('div');
  }

  function looksLikeStoryContainer(container) {
    if (!container) return false;

    const text = (container.innerText || '').trim();
    if (text.length < 20 || text.length > 4000) return false;

    const button = document.getElementById(BUTTON_ID);
    if (
      container.id === BUTTON_ID ||
      (button && container.contains(button))
    ) return false;

    const site = currentSiteKey();

    // Conservative mode for CNN/CBS: if a candidate contains more than one
    // real headline, it is probably a section/module rather than a story card.
    if (
      (site === 'cnn' || site === 'cbs') &&
      countIndependentHeadlines(container) > 1
    ) {
      return false;
    }

    return true;
  }

  function isTrumpCentric(el, container) {
    const elementText = (el.innerText || el.textContent || '').trim();
    if (!trumpRegex.test(elementText)) return false;

    if (/^H[1-5]$/.test(el.tagName)) return true;
    if (el.getAttribute('role') === 'heading') return true;

    if (
      el.tagName === 'A' &&
      elementText.length >= 12 &&
      elementText.length <= 280
    ) {
      return true;
    }

    const containerText = (container.innerText || '').trim();
    const matches = containerText.match(
      /\b(?:donald\s+j\.?\s+trump|donald\s+trump|president\s+trump|mr\.?\s+trump|trump)\b/gi
    );

    return Boolean(matches && matches.length >= 2);
  }

  function hideStory(container) {
    if (!container || container.classList.contains(HIDDEN_CLASS)) return;

    container.setAttribute(
      ORIGINAL_DISPLAY_ATTR,
      container.style.display || ''
    );

    container.classList.add(HIDDEN_CLASS);
    container.style.setProperty('display', 'none', 'important');
  }

  function restoreStories() {
    document.querySelectorAll('.' + HIDDEN_CLASS).forEach(container => {
      const originalDisplay =
        container.getAttribute(ORIGINAL_DISPLAY_ATTR) || '';

      container.style.removeProperty('display');

      if (originalDisplay) {
        container.style.display = originalDisplay;
      }

      container.classList.remove(HIDDEN_CLASS);
      container.removeAttribute(ORIGINAL_DISPLAY_ATTR);
    });

    updateButton();
  }

  function hiddenCount() {
    return document.querySelectorAll('.' + HIDDEN_CLASS).length;
  }

  function filterStories() {
    if (!enabled || !siteIsEnabled() || isLikelyArticlePage()) {
      updateButton();
      return;
    }

    const seen = new Set();

    getCandidateElements().forEach(el => {
      const text = (el.innerText || el.textContent || '').trim();
      if (!text || !trumpRegex.test(text)) return;

      const container = findBestStoryContainer(el);
      if (!container || seen.has(container)) return;

      seen.add(container);

      if (!looksLikeStoryContainer(container)) return;

      if (isTrumpCentric(el, container)) {
        hideStory(container);
      }
    });

    updateButton();
  }

  function updateButton() {
    const button = document.getElementById(BUTTON_ID);
    if (!button) return;

    if (!siteIsEnabled()) {
      button.textContent = 'Bye, Donny! — disabled here';
      button.title = 'Enable this site in Bye, Donny! settings';
      button.disabled = true;
      return;
    }

    button.disabled = false;

    if (enabled) {
      const count = hiddenCount();

      button.textContent = count > 0
        ? `Donny's Gone... · ${count} hidden`
        : `Donny's Gone...`;

      button.title = 'Show hidden Trump stories';
      button.setAttribute('aria-pressed', 'true');
    } else {
      button.textContent = 'Bye, Donny! 👋';
      button.title = 'Hide Trump-centric stories';
      button.setAttribute('aria-pressed', 'false');
    }
  }

  function createButton() {
    if (!document.body || document.getElementById(BUTTON_ID)) return;

    const button = document.createElement('button');

    button.id = BUTTON_ID;
    button.type = 'button';
    button.textContent = 'Bye, Donny! 👋';

    button.style.cssText = `
      position: fixed !important;
      top: 92px !important;
      right: 24px !important;
      z-index: 2147483647 !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      padding: 14px 22px !important;
      border: 2px solid #111 !important;
      border-radius: 999px !important;
      background: #fff !important;
      color: #111 !important;
      font-family: Arial, Helvetica, sans-serif !important;
      font-size: 22px !important;
      font-weight: 700 !important;
      line-height: 1.15 !important;
      cursor: pointer !important;
      box-shadow: 0 4px 14px rgba(0,0,0,.28) !important;
    `;

    button.addEventListener('click', async () => {
      if (!siteIsEnabled()) return;

      enabled = !enabled;
      await chrome.storage.local.set({ filterEnabled: enabled });

      if (enabled) filterStories();
      else restoreStories();

      updateButton();
    });

    document.body.appendChild(button);
    updateButton();
  }

  function scheduleFilter() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (enabled && siteIsEnabled()) filterStories();
    }, 250);
  }

  async function boot() {
    const defaults = {
      filterEnabled: false,
      allSitesEnabled: true,
      sites: Object.fromEntries(
        Object.keys(SITE_CONFIG).map(key => [key, true])
      )
    };

    const state = await chrome.storage.local.get(defaults);

    enabled = Boolean(state.filterEnabled);
    allSitesEnabled = state.allSitesEnabled !== false;
    siteSettings = { ...defaults.sites, ...(state.sites || {}) };

    createButton();

    if (enabled) filterStories();

    const observer = new MutationObserver(() => {
      if (!document.getElementById(BUTTON_ID)) createButton();
      scheduleFilter();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;

      if (changes.filterEnabled) {
        enabled = Boolean(changes.filterEnabled.newValue);
      }

      if (changes.allSitesEnabled) {
        allSitesEnabled = changes.allSitesEnabled.newValue !== false;
      }

      if (changes.sites) {
        siteSettings = {
          ...siteSettings,
          ...(changes.sites.newValue || {})
        };
      }

      if (enabled && siteIsEnabled()) filterStories();
      else restoreStories();

      updateButton();
    });

    console.log(
      '[Bye, Donny!] v1.2.1 loaded on',
      location.hostname
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();

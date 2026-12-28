// ==UserScript==
// @name         Rohlik.cz: řazení Abecedně
// @namespace    henry.rohlik
// @version      1.0
// @description  Adds an "Abecedně" button to the sort bar of product categories and sorts all items by name.
// @match        https://www.rohlik.cz/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const LABEL = 'Abecedně';
  const TABS = '[data-test="sorting-tabs"]';
  const GRID = '[data-test="products-grid"]';
  const NAME = '[data-test="productCard-body-name"]';
  const BTN_ID = 'abc-sort';
  const LOAD_TIMEOUT_MS = 8000;

  const collator = new Intl.Collator('cs', { numeric: true, sensitivity: 'base' });
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  let active = false;
  let loading = false;
  let incomplete = false;
  let category = null;
  let queued = false;
  let idleClass = null;
  let selectedClass = null;

  const getCategory = () => location.pathname.match(/^\/c\d+/)?.[0] ?? location.pathname;
  const getItems = () => [...(document.querySelector(GRID)?.firstElementChild?.children ?? [])];
  // The site keeps this empty element under the grid while more pages remain, and loads the next page when it becomes visible.
  const getSentinel = () => document.querySelector(`${GRID} > div[aria-hidden="true"]`);

  // Uses CSS order instead of moving nodes, because React owns the DOM order.
  function sortItems() {
    getItems()
      .map(el => ({ el, name: el.querySelector(NAME)?.textContent.trim() }))
      .sort((a, b) => (!a.name - !b.name) || collator.compare(a.name ?? '', b.name ?? ''))
      .forEach(({ el }, i) => { el.style.order = i; });
  }

  // Pins the sentinel into the viewport and hides it again, which fires the site's own lazy loading without scrolling the page.
  async function loadAll() {
    loading = true;
    incomplete = false;
    let count = getItems().length;
    let deadline = Date.now() + LOAD_TIMEOUT_MS;
    while (active) {
      const sentinel = getSentinel();
      if (!sentinel) break;
      sentinel.style.cssText = 'position:fixed;top:50%;left:50%;width:1px;height:1px;pointer-events:none';
      await sleep(150);
      sentinel.style.cssText = 'display:none';
      await sleep(100);
      sentinel.style.cssText = '';
      const now = getItems().length;
      if (now !== count) {
        count = now;
        deadline = Date.now() + LOAD_TIMEOUT_MS;
      } else if (Date.now() > deadline) {
        incomplete = true;
        console.warn('[Abecedně] Loading stalled, only', count, 'grid items are sorted.');
        break;
      }
    }
    loading = false;
    update();
  }

  function setActive(on) {
    active = on;
    incomplete = false;
    if (!on) getItems().forEach(el => { el.style.order = ''; });
    update();
  }

  function addButton(tabs) {
    const idle = tabs.querySelector('button[aria-selected="false"]');
    idleClass = idle.className;
    selectedClass = tabs.querySelector('button[aria-selected="true"]').className;
    const btn = idle.cloneNode(false);
    btn.id = BTN_ID;
    btn.dataset.test = 'sorting-tab-alphabetical';
    btn.textContent = LABEL;
    btn.addEventListener('click', () => setActive(true));
    tabs.append(btn);
  }

  // Reuses the site's own classes, so the selected pill moves to "Abecedně" and back.
  function paintTabs(tabs) {
    if (!idleClass) return;
    for (const btn of tabs.querySelectorAll(':scope > button')) {
      const selected = btn.id === BTN_ID ? active : !active && btn.getAttribute('aria-selected') === 'true';
      const cls = selected ? selectedClass : idleClass;
      if (btn.className !== cls) btn.className = cls;
    }
  }

  function update() {
    if (getCategory() !== category) {
      category = getCategory();
      active = false;
      incomplete = false;
      document.getElementById(BTN_ID)?.remove();
    }
    const tabs = document.querySelector(TABS);
    if (!tabs) return;
    paintTabs(tabs);
    // Parent categories have no single grid, only previews of their subcategories, so there is nothing complete to sort.
    if (!document.getElementById(BTN_ID) && document.querySelector(GRID) && tabs.querySelector('button[aria-selected="true"]')) addButton(tabs);
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;

    btn.setAttribute('aria-selected', String(active));
    if (active) {
      sortItems();
      if (getSentinel() && !loading && !incomplete) loadAll();
    }
    const label = LABEL + (active && loading ? ' …' : active && incomplete ? ' (neúplné)' : '');
    if (btn.textContent !== label) btn.textContent = label;
  }

  // Any of the site's own sort buttons switches alphabetical order off, including the one that is already selected.
  document.addEventListener('click', event => {
    const btn = event.target.closest?.(`${TABS} > button`);
    if (active && btn && btn.id !== BTN_ID) setActive(false);
  }, true);

  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }).observe(document.body, { childList: true, subtree: true });

  update();
})();

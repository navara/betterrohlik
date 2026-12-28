// Keeps the page in line with the settings: every change of the page, the settings or the sort runs one update of all features.
globalThis.BR ??= {};

(async () => {
  const USERSCRIPT_BUTTON = 'abc-sort';
  const CHECK_AFTER_MS = 5000;
  const { config } = BR;

  const state = { key: null, sort: null, alpha: false, pending: null };
  let settings;
  // The last sort of every page in the history, for coming back with the Back button.
  const remembered = new Map();
  let list = null;
  let away = false;
  let sortClicked = false;
  let active = false;
  let queued = false;
  let checkFrom = 0;
  let viaHistory = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';

  function schedule() {
    if (queued || !active) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }

  // Reports parts of the page that should be there and are not, so that a redesign of the site does not go unnoticed.
  function check(key, lists) {
    // Other pages than categories, searches and favourites need not have a list at all.
    if (key.startsWith('page:')) {
      BR.status('missing', null);
      return;
    }
    if (Date.now() < checkFrom) return;
    const items = lists.flatMap(list => list.items);
    const missing = [];
    const control = BR.page.tabs() ?? BR.page.menuButton();
    if (!lists.length) {
      // A search without results has neither a list nor a sort control.
      if (control || /^c\d/.test(key)) missing.push(config.text.list);
    } else if (!items.some(item => item.id)) missing.push(config.text.cards);
    else if (!items.some(item => item.name)) missing.push(config.text.names);
    if (lists.length && !control) missing.push(config.text.sorting);
    BR.status('missing', missing.length ? config.text.missing(missing) : null);
  }

  // Applies a sort decided by BR.arrive or BR.changeDefault.
  function setSort(page, { alpha, pending }) {
    Object.assign(state, { key: page.key, sort: page.sort, alpha, pending });
    sortClicked = false;
    BR.defaultSort.begin(pending);
  }

  function update() {
    if (!active) return;
    // The extension was reloaded or removed while the page stayed open.
    if (!chrome.runtime?.id) {
      active = false;
      observer.disconnect();
      BR.loadPages.stop();
      BR.carousels.sync(false);
      BR.status('orphan', config.text.orphan);
      return;
    }

    const lists = BR.page.lists();
    if (document.getElementById(USERSCRIPT_BUTTON)) {
      active = false;
      observer.disconnect();
      BR.loadPages.stop();
      BR.sort.remove(lists);
      BR.carousels.sync(false);
      BR.sponsored.sync({ lists, hideSponsored: false });
      BR.soldOut.sync({ lists, hideSoldOut: false });
      BR.status('conflict', config.text.conflict);
      return;
    }

    const page = BR.parsePage(location.href, config);
    if (page.key) {
      // Coming back to the same category with the Back button keeps its sort, opening it again from a link does not. A sort that changed in the
      // address without a click on a sort control means a link or a step in the history.
      const sortMoved = page.sort !== state.sort && !sortClicked;
      if (page.key !== state.key || (away && !viaHistory) || sortMoved) {
        const before = viaHistory && page.key !== state.key ? remembered.get(navigation.currentEntry.key) : null;
        setSort(page, before ? { alpha: before.alpha, pending: null } : BR.arrive(settings.defaultSort, page, viaHistory));
        checkFrom = Date.now() + CHECK_AFTER_MS;
        setTimeout(schedule, CHECK_AFTER_MS + 100);
      } else if (page.sort !== state.sort) {
        state.sort = page.sort;
        sortClicked = false;
      }
      away = false;
      list = location.pathname + location.search;
      remembered.set(navigation.currentEntry.key, { alpha: state.alpha });
    } else if (!state.key) {
      // A product opened directly, not from a page. It has carousels too.
      state.alpha = settings.defaultSort === 'alpha';
    } else if (!lists.length) {
      // A product opens over the list and changes the address, but the list stays, so that is not leaving.
      away = true;
    }
    viaHistory = false;

    BR.sort.sync({ lists, alpha: state.alpha });
    BR.carousels.sync(state.alpha);
    if (page.key && BR.defaultSort.sync({ page, pending: state.pending, schedule })) state.pending = null;
    BR.sponsored.sync({ lists, hideSponsored: settings.hideSponsored });
    BR.soldOut.sync({ lists, hideSoldOut: settings.hideSoldOut });
    const pages = state.alpha || settings.loadPages === 'all' ? Infinity : settings.loadPages;
    BR.loadPages.sync({
      list,
      key: state.key,
      // The list is about to be replaced by the sorted one while the default sort is pending.
      pages: state.key && !state.pending ? pages : 0,
      hiding: settings.hideSponsored || settings.hideSoldOut,
      schedule,
    });
    if (page.key) check(page.key, lists);
    else BR.status('missing', null);
  }

  const observer = new MutationObserver(schedule);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !settings) return;
    for (const [name, { newValue }] of Object.entries(changes)) settings[name] = newValue ?? BR.defaults[name];
    const page = BR.parsePage(location.href, config);
    if (changes.defaultSort) remembered.clear();
    if (active && changes.defaultSort && page.key) setSort(page, BR.changeDefault(settings.defaultSort, page));
    schedule();
  });

  try {
    settings = await chrome.storage.sync.get(BR.defaults);
  } catch (error) {
    BR.status('storage', config.text.storageFailed);
    throw error;
  }

  // Set by ready.js.
  while (!('brReady' in document.documentElement.dataset)) await new Promise(resolve => setTimeout(resolve, 50));

  // Any of the site's own sort buttons switches alphabetical order off, including the one that is already selected.
  document.addEventListener('click', ({ target }) => {
    if (!active || !(target instanceof Element)) return;
    const alpha = BR.sort.choice(target);
    if (alpha === null) return;
    if (!alpha) sortClicked = true;
    if (BR.defaultSort.isClicking()) return;
    BR.defaultSort.begin(null);
    Object.assign(state, { alpha, pending: null });
    if (alpha) BR.sort.closeMenu();
    schedule();
  }, true);

  addEventListener('popstate', () => {
    viaHistory = true;
    schedule();
  });

  active = true;
  observer.observe(document.body, { childList: true, subtree: true });
  update();
})();

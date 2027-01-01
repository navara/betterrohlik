// Keeps the page in line with the settings: every change of the page, the settings or the sort runs one update of all features.
globalThis.BR ??= {};

(async () => {
  const USERSCRIPT_BUTTON = 'abc-sort';
  const CHECK_AFTER_MS = 5000;
  const READY_TIMEOUT_MS = 12000;
  const CLICK_VALID_MS = 10000;
  const DRAW_TIMEOUT_MS = 10000;
  const LEAVE_TIMEOUT_MS = 5000;
  const OFF = { alpha: false, sponsored: 'show', soldOut: 'show' };
  const { config } = BR;

  const state = { key: null, sort: null, alpha: false, pending: null };
  let settings;
  // The last sort of every page in the history, for coming back with the Back button.
  const remembered = new Map();
  let list = null;
  let away = false;
  // The last click on one of the site's sorts that should change the address: when, in which step of the history, whether alphabetical order is to be
  // restored there, and whether the site has answered it.
  let click = null;
  // After a link the site changes the address first and draws the page up to seconds later, sometimes with another page in between. Until then the sort
  // control belongs to the page before, and a click on it would lead back there. Holds the first item of the list at the change, and a time limit.
  let waiting = null;
  let firstItem = null;
  // The address at a click on a link to another page, and a time limit. A default sort clicked before the site follows the link would cancel it.
  let leaving = null;
  let active = false;
  let queued = false;
  let checkFrom = 0;
  let viaHistory = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';

  function schedule() {
    if (queued || !active) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      run([update]);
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
    click = null;
    BR.status('failed', null);
    BR.defaultSort.begin(pending);
  }

  // Gives the page back as the site made it.
  function shutDown() {
    active = false;
    observer.disconnect();
    BR.loadPages.stop();
    const lists = BR.page.lists();
    BR.sort.remove(lists);
    BR.carousels.sync(OFF);
    BR.sponsored.sync({ lists, mode: 'show' });
    BR.soldOut.sync({ lists, mode: 'show' });
    for (const topic of ['missing', 'sort', 'failed']) BR.status(topic, null);
  }

  // One broken step must not take the others down with it, and must not fail silently. The message stays until the page or its default sort changes.
  function run(steps) {
    for (const step of steps) {
      try {
        step();
      } catch (error) {
        console.error(error);
        BR.status('failed', config.text.failed);
      }
    }
  }

  function isDrawn(key) {
    const canonical = BR.page.canonical();
    if (canonical) return BR.parsePage(canonical, config).key === key;
    return /^(q:|favorites)/.test(key) && Boolean(firstItem) && firstItem !== waiting.item;
  }

  function update() {
    if (!active) return;
    // The extension was reloaded or removed while the page stayed open.
    if (!chrome.runtime?.id) {
      shutDown();
      BR.status('orphan', config.text.orphan);
      return;
    }
    if (document.getElementById(USERSCRIPT_BUTTON)) {
      shutDown();
      BR.status('conflict', config.text.conflict);
      return;
    }

    const lists = BR.page.lists();
    const page = BR.parsePage(location.href, config);
    const before = firstItem;
    firstItem = lists.flatMap(({ items }) => items)[0]?.el;
    if (leaving && (leaving.from !== location.href || Date.now() >= leaving.until)) leaving = null;
    if (page.key) {
      // Coming back to the same category with the Back button keeps its sort, opening it again from a link does not. A sort that changed in the
      // address without a click on a sort control means a link or a step in the history.
      const sortMoved = page.sort !== state.sort && !click?.answered;
      if (page.key !== state.key || (away && !viaHistory) || sortMoved) {
        if (state.key) {
          waiting = { item: before, until: Date.now() + DRAW_TIMEOUT_MS };
          setTimeout(schedule, DRAW_TIMEOUT_MS + 100);
        }
        const last = viaHistory ? remembered.get(navigation.currentEntry.key) : null;
        setSort(page, last ? { alpha: last.alpha, pending: null } : BR.arrive(settings.defaultSort, page, viaHistory));
        checkFrom = Date.now() + CHECK_AFTER_MS;
        setTimeout(schedule, CHECK_AFTER_MS + 100);
      } else if (page.sort !== state.sort) {
        state.sort = page.sort;
        click = null;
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

    const { sponsored, soldOut } = settings;
    run([
      () => BR.sort.sync({ lists, alpha: state.alpha, sponsoredLast: sponsored === 'last', soldOutLast: soldOut === 'last' }),
      () => BR.carousels.sync({ alpha: state.alpha, sponsored, soldOut }),
      () => {
        if (!page.key) return;
        if (waiting && Date.now() < waiting.until && !isDrawn(page.key)) return;
        if (leaving) return;
        waiting = null;
        const { pending } = state;
        // Counts as done also after an error, because no pages are loaded while the sort is pending.
        state.pending = null;
        if (!BR.defaultSort.sync({ page, pending, hasList: lists.length > 0, schedule })) state.pending = pending;
      },
      () => BR.sponsored.sync({ lists, mode: sponsored }),
      () => BR.soldOut.sync({ lists, mode: soldOut }),
      () => {
        const pages = state.alpha || settings.loadPages === 'all' ? Infinity : settings.loadPages;
        BR.loadPages.sync({
          list,
          key: state.key,
          // The list is about to be replaced by the sorted one while the default sort is pending.
          pages: state.key && !state.pending ? pages : 0,
          hiding: sponsored === 'hide' || soldOut === 'hide',
          schedule,
        });
      },
    ]);
    if (page.key) check(page.key, lists);
    else BR.status('missing', null);
  }

  const observer = new MutationObserver(schedule);

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'sync' || !settings) return;
    settings = await BR.readSettings();
    const page = BR.parsePage(location.href, config);
    if (changes.defaultSort) remembered.clear();
    if (active && changes.defaultSort && page.key) setSort(page, BR.changeDefault(settings.defaultSort, page));
    schedule();
  });

  try {
    settings = await BR.readSettings();
  } catch (error) {
    BR.status('storage', config.text.storageFailed);
    throw error;
  }

  // Set by ready.js, which gives up waiting a little earlier.
  const giveUpAt = Date.now() + READY_TIMEOUT_MS;
  while (!('brReady' in document.documentElement.dataset) && Date.now() < giveUpAt) await new Promise(resolve => setTimeout(resolve, 50));

  // Any of the site's own sort buttons switches alphabetical order off, including the one that is already selected.
  document.addEventListener('click', ({ target, ctrlKey, metaKey, shiftKey }) => {
    if (!active || !(target instanceof Element)) return;
    const alpha = BR.sort.choice(target);
    if (alpha === null) {
      const link = state.pending && !ctrlKey && !metaKey && !shiftKey && target.closest('a[href]');
      if (link && BR.parsePage(link.href, config).key !== state.key) {
        leaving = { from: location.href, until: Date.now() + LEAVE_TIMEOUT_MS };
        setTimeout(schedule, LEAVE_TIMEOUT_MS + 100);
      }
      return;
    }
    if (alpha) {
      // The site may still answer an earlier click, which must not switch alphabetical order off again.
      if (click) click.alpha = true;
    } else {
      // Clicking the sort that the address already has changes nothing there.
      const moves = BR.page.sortValue(target) !== (BR.parsePage(location.href, config).sort ?? 'recommended');
      click = moves ? { at: Date.now(), key: navigation.currentEntry.key, alpha: state.alpha, answered: false } : null;
    }
    if (BR.defaultSort.isClicking()) return;
    BR.defaultSort.begin(null);
    Object.assign(state, { alpha, pending: null });
    if (alpha) BR.sort.closeMenu();
    schedule();
  }, true);

  // The click has already switched alphabetical order off when the address changes, but the step left behind had it on.
  navigation.addEventListener('currententrychange', ({ navigationType, from }) => {
    if (navigationType === 'traverse' || click?.key !== from.key) return;
    const before = BR.parsePage(from.url, config);
    const after = BR.parsePage(navigation.currentEntry.url, config);
    if (before.key !== after.key || before.sort === after.sort) return;
    click.answered = Date.now() - click.at < CLICK_VALID_MS;
    if (click.answered) remembered.set(from.key, { alpha: click.alpha });
  });

  addEventListener('popstate', () => {
    viaHistory = true;
    // A step in the history is never the answer to a click on a sort.
    click = null;
    schedule();
  });

  active = true;
  observer.observe(document.body, { childList: true, subtree: true });
  // The canonical address is there.
  observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  run([update]);
})();

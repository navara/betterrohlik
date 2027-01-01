// Applies one of the site's own sorts as the default, by clicking the site's own control. That keeps the filters and does not reload the page.
globalThis.BR ??= {};

(() => {
  // Clicks at 0, 2 and 6 seconds, failure at 14. A slow page needs time to answer, and an early click may come before the page listens.
  const MAX_TRIES = 3;
  const FIRST_RETRY_MS = 2000;
  const NO_CONTROL_MS = 6000;
  let attempt = null;
  let clicking = false;
  let clickedFrom = null;

  // A sort adds a history entry, so the unsorted page stays behind as an extra step. These are the keys of such entries.
  const leftBehind = new Set();

  function click(el) {
    clicking = true;
    try {
      el.click();
    } finally {
      clicking = false;
    }
  }

  function choose(el) {
    clickedFrom = navigation.currentEntry.key;
    click(el);
  }

  navigation.addEventListener('currententrychange', ({ navigationType, from }) => {
    const entry = navigation.currentEntry;
    if (navigationType === 'push') {
      // Only an unsorted page that our click really turned into the sorted one is an extra step. The user may have gone elsewhere meanwhile.
      const before = BR.parsePage(from.url, BR.config);
      const after = BR.parsePage(entry.url, BR.config);
      if (from.key === clickedFrom && before.key === after.key && !before.sort && after.sort) leftBehind.add(from.key);
      clickedFrom = null;
    } else if (navigationType === 'traverse') {
      clickedFrom = null;
      if (!leftBehind.has(entry.key)) return;
      // Passes over the extra step in the direction the user is going, so that one press of Back is enough.
      if (entry.index < from.index) history.back();
      else history.forward();
    }
  });

  BR.defaultSort = {
    isClicking: () => clicking,
    begin(pending) {
      attempt = pending && { pending, tries: 0, next: 0, optionClicked: false, missingSince: null };
      clickedFrom = null;
      BR.status('sort', null);
    },
    // Returns true when there is nothing left to do.
    sync({ page, pending, hasList, schedule }) {
      if (attempt && (page.sort ?? 'recommended') === attempt.pending) {
        attempt = null;
        BR.status('sort', null);
      }
      if (!pending || !attempt) return true;

      const option = BR.page.option(pending);
      if (option && !attempt.optionClicked) {
        attempt.optionClicked = true;
        choose(option);
        return false;
      }
      // Some lists are not offered every sort, for example the favourites the most expensive first. They stay as the site sorts them.
      if (!option && BR.page.option()) {
        const button = BR.page.menuButton();
        if (button) click(button);
        if (!/^(favorites|page:)/.test(page.key)) BR.status('sort', BR.config.text.sortFailed);
        return true;
      }
      if (Date.now() < attempt.next) return false;
      const tab = BR.page.tab(pending);
      const control = tab ?? BR.page.menuButton();
      if (!control) {
        // A list without the control stays as the site sorts it. Without a list the page is still loading, or has nothing to sort.
        if (!hasList) return false;
        if (!attempt.missingSince) {
          attempt.missingSince = Date.now();
          setTimeout(schedule, NO_CONTROL_MS);
        }
        return Date.now() - attempt.missingSince >= NO_CONTROL_MS;
      }
      attempt.missingSince = null;
      if (attempt.tries === MAX_TRIES) {
        clickedFrom = null;
        BR.status('sort', BR.config.text.sortFailed);
        return true;
      }
      const wait = FIRST_RETRY_MS * 2 ** attempt.tries;
      attempt.tries += 1;
      attempt.next = Date.now() + wait;
      attempt.optionClicked = false;
      setTimeout(schedule, wait);
      if (tab) choose(tab);
      else click(control);
      return false;
    },
  };
})();

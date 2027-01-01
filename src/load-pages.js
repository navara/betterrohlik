globalThis.BR ??= {};

(() => {
  const STALL_MS = 8000;
  const ANSWER_MS = 1500;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const countProducts = () => BR.page.lists().filter(list => list.grid).flatMap(list => list.items).filter(item => item.id).length;

  // How many pages to load, Infinity for all, 0 for none.
  let limit = 0;
  let key = null;
  let running = false;
  let list = null;
  let deadline = 0;
  let stalledAt = null;
  let nudgedAt = null;

  const wanted = count => limit === Infinity || (limit > 0 && BR.pagesLoaded(count, key) < limit);

  // Pins the sentinel into the viewport and hides it again, which fires the site's own lazy loading without scrolling the page.
  async function load(schedule) {
    running = true;
    let count = 0;
    deadline = Date.now() + STALL_MS;
    let sentinel;
    try {
      count = countProducts();
      while (wanted(count) && (sentinel = BR.page.sentinel())) {
        BR.status('load', BR.config.text.loading(count));
        BR.progress(limit === Infinity || Math.min(1, count / (limit * BR.pageSize(key))));
        sentinel.style.cssText = 'position:fixed;top:50%;left:50%;width:1px;height:1px;pointer-events:none';
        await sleep(150);
        sentinel.style.cssText = 'display:none';
        // Stays hidden until the page arrives, otherwise the site would ask for one page more than wanted. Not for long, though, because a site that is
        // still starting can miss the first request.
        const answerBy = Date.now() + ANSWER_MS;
        let now;
        do {
          await sleep(50);
          now = countProducts();
        } while (now === count && Date.now() < answerBy);
        sentinel.style.cssText = '';
        // A background tab does not render, so the site loads nothing there and that is not a stall.
        if (now !== count || document.hidden) {
          count = now;
          deadline = Date.now() + STALL_MS;
        } else if (Date.now() > deadline) {
          stalledAt = count;
          break;
        }
      }
    } catch (error) {
      // Counts as a stall, so that the user learns about it and the next update does not run into the same error again.
      console.error(error);
      stalledAt = count;
      if (sentinel) sentinel.style.cssText = '';
    }
    running = false;
    BR.progress(null);
    schedule();
  }

  // The site reacts only when the sentinel appears. If everything on a new page got hidden, it never left the screen and loading would stop.
  async function nudge(sentinel, count) {
    if (nudgedAt === count || sentinel.getBoundingClientRect().top > innerHeight * 2) return;
    nudgedAt = count;
    sentinel.style.cssText = 'display:none';
    await sleep(100);
    sentinel.style.cssText = '';
  }

  BR.loadPages = {
    // The list is identified by its address, because another list can have the same number of items.
    sync({ list: current, key: currentKey, pages, hiding, schedule }) {
      limit = pages;
      key = currentKey;
      if (current !== list) {
        list = current;
        stalledAt = null;
        nudgedAt = null;
        deadline = Date.now() + STALL_MS;
      }
      if (running) return;
      const sentinel = BR.page.sentinel();
      const count = countProducts();
      if (!wanted(count) || !sentinel) {
        stalledAt = null;
        BR.status('load', null);
        if (sentinel && hiding) nudge(sentinel, count);
      } else if (stalledAt === count) {
        BR.status('load', BR.config.text.stalled(count));
      } else {
        stalledAt = null;
        load(schedule);
      }
    },
    stop() {
      limit = 0;
      BR.status('load', null);
    },
  };
})();

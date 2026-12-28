globalThis.BR ??= {};

(() => {
  const STALL_MS = 8000;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const countProducts = () => BR.page.lists().filter(list => list.grid).flatMap(list => list.items).filter(item => item.id).length;

  let wanted = false;
  let running = false;
  let list = null;
  let deadline = 0;
  let stalledAt = null;
  let nudgedAt = null;

  // Pins the sentinel into the viewport and hides it again, which fires the site's own lazy loading without scrolling the page.
  async function loadAll(schedule) {
    running = true;
    let count = countProducts();
    deadline = Date.now() + STALL_MS;
    let sentinel;
    while (wanted && (sentinel = BR.page.sentinel())) {
      BR.status('load', BR.config.text.loading(count));
      sentinel.style.cssText = 'position:fixed;top:50%;left:50%;width:1px;height:1px;pointer-events:none';
      await sleep(150);
      sentinel.style.cssText = 'display:none';
      await sleep(100);
      sentinel.style.cssText = '';
      const now = countProducts();
      // A background tab does not render, so the site loads nothing there and that is not a stall.
      if (now !== count || document.hidden) {
        count = now;
        deadline = Date.now() + STALL_MS;
      } else if (Date.now() > deadline) {
        stalledAt = count;
        break;
      }
    }
    running = false;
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

  BR.loadAll = {
    // The list is identified by its address, because another list can have the same number of items.
    sync({ list: current, loadAll: on, hiding, schedule }) {
      wanted = on;
      if (current !== list) {
        list = current;
        stalledAt = null;
        nudgedAt = null;
        deadline = Date.now() + STALL_MS;
      }
      if (running) return;
      const sentinel = BR.page.sentinel();
      const count = countProducts();
      if (!wanted || !sentinel) {
        stalledAt = null;
        BR.status('load', null);
        if (sentinel && hiding) nudge(sentinel, count);
      } else if (stalledAt === count) {
        BR.status('load', BR.config.text.stalled(count));
      } else {
        stalledAt = null;
        loadAll(schedule);
      }
    },
    stop() {
      wanted = false;
      BR.status('load', null);
    },
  };
})();

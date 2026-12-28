// Alphabetical order inside the carousels of products.
globalThis.BR ??= {};

(() => {
  const KNOCK_MS = 400;
  const MAX_KNOCKS = 10;
  let applied = false;
  let timer = null;

  // Per element that holds the slides: how many placeholders wait, how often they were moved without an answer, and whether they are in view now.
  const knocks = new WeakMap();
  const moved = new WeakSet();

  // Wakes the loading up when a carousel is scrolled to.
  const arrivals = new IntersectionObserver(entries => {
    if (applied && !timer && entries.some(entry => entry.isIntersecting)) run();
  });

  function write(el, transform, visibility) {
    moved.add(el);
    if (el.style.transform !== transform) el.style.transform = transform;
    if (el.style.visibility !== visibility) el.style.visibility = visibility;
  }

  // Moves the slides with a transform, because the carousel measures their layout and CSS order would confuse it.
  function sort({ track, slides }) {
    const knocking = knocks.get(track)?.knocking;
    const products = slides.filter(slide => slide.name);
    const placeholders = slides.filter(slide => slide.placeholder);
    const ranks = BR.alphaRanks(products.map(slide => slide.name), BR.config.locale);
    const order = [];
    products.forEach((slide, index) => { order[ranks[index]] = slide; });
    order.push(...placeholders, ...slides.filter(slide => !slide.name && !slide.placeholder));

    const move = (slide, position) => {
      const steps = position - slides.indexOf(slide);
      return steps ? `translateX(${steps * 100}%)` : '';
    };
    const scrolled = -new DOMMatrix(getComputedStyle(track).transform).m41;
    const inView = Math.round(scrolled / slides[0].el.offsetWidth) || 0;
    order.forEach((slide, position) => {
      const hidden = knocking && slide.placeholder;
      write(slide.el, move(slide, hidden ? inView : position), hidden ? 'hidden' : '');
    });
  }

  // The site loads a placeholder when it comes into view, and only then its name is known. So the placeholders are brought into view, invisible, and
  // taken back again, because the carousel notices only a change and may not be listening yet. After some tries they stay in their place at the end.
  function knock(carousel) {
    const { track, slides } = carousel;
    const waiting = slides.filter(slide => slide.placeholder).length;
    const { top, bottom } = track.getBoundingClientRect();
    const onScreen = bottom > top && bottom > 0 && top < innerHeight;
    const before = knocks.get(track);
    const count = before?.waiting === waiting ? before.count : 0;
    const unfinished = waiting > 0 && count < MAX_KNOCKS && onScreen;
    // A background tab does not render, so the site answers nothing there.
    knocks.set(track, { waiting, count: count + (unfinished && !document.hidden ? 1 : 0), knocking: unfinished && count % 2 === 0 });
    if (waiting) arrivals.observe(track);
    sort(carousel);
    return unfinished;
  }

  function run() {
    timer = null;
    const unfinished = BR.page.carousels().map(knock).some(Boolean);
    if (unfinished) timer = setTimeout(run, KNOCK_MS);
  }

  BR.carousels = {
    sync(alpha) {
      if (alpha) {
        applied = true;
        if (timer) BR.page.carousels().forEach(sort);
        else run();
      } else if (applied) {
        applied = false;
        clearTimeout(timer);
        timer = null;
        arrivals.disconnect();
        for (const el of BR.page.slides()) if (moved.has(el)) write(el, '', '');
      }
    },
  };
})();

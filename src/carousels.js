// The order inside the carousels of products.
globalThis.BR ??= {};

(() => {
  const KNOCK_MS = 400;
  const MAX_KNOCKS = 10;
  let applied = false;
  let options = {};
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
    const { alpha, sponsoredLast, soldOutLast } = options;
    const group = ({ name, placeholder, ad, soldOut }) => {
      if (!name && !placeholder) return 4;
      if (soldOutLast && soldOut) return 3;
      if (sponsoredLast && ad) return 2;
      return alpha && placeholder ? 1 : 0;
    };
    const positions = BR.positions(slides.map(slide => ({ name: slide.name, group: group(slide) })), alpha, BR.config.locale);
    const scrolled = -new DOMMatrix(getComputedStyle(track).transform).m41;
    const width = slides[0].el.offsetWidth;
    const inView = width ? Math.round(scrolled / width) : 0;
    slides.forEach(({ el, placeholder }, index) => {
      const hidden = knocking && placeholder;
      const steps = (hidden ? inView : positions[index]) - index;
      write(el, steps ? `translateX(${steps * 100}%)` : '', hidden ? 'hidden' : '');
    });
  }

  // Alphabetical order needs all names, but the site loads a placeholder only when it comes into view. So the placeholders are brought into view,
  // invisible, and taken back again, because the carousel notices only a change and may not be listening yet. After some tries they stay in their
  // place at the end.
  function knock(carousel) {
    const { track, slides } = carousel;
    const waiting = slides.filter(slide => slide.placeholder).length;
    const { top, bottom } = track.getBoundingClientRect();
    const onScreen = bottom > top && bottom > 0 && top < innerHeight;
    const before = knocks.get(track);
    const count = before?.waiting === waiting ? before.count : 0;
    const unfinished = options.alpha && waiting > 0 && count < MAX_KNOCKS && onScreen;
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
    // Hiding a slide would change the layout that the carousel has measured, so what is hidden elsewhere goes to the end here.
    sync({ alpha, sponsored, soldOut }) {
      options = { alpha, sponsoredLast: sponsored !== 'show', soldOutLast: soldOut !== 'show' };
      if (alpha || options.sponsoredLast || options.soldOutLast) {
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

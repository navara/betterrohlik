// Pure logic without the DOM, so that node can test it.
globalThis.BR ??= {};

(() => {
  // The key identifies a category, a search, the favourites or another page regardless of its filters and sort. Products have none, because they open
  // over the page they were chosen from.
  BR.parsePage = (href, config) => {
    const url = new URL(href);
    const segments = url.pathname.split('/').filter(Boolean);
    const sortAt = segments.indexOf('sort');
    const sort = sortAt === -1 ? null : segments[sortAt + 1] ?? null;
    if (`/${segments[0]}` === config.searchPath) return { key: `q:${(url.searchParams.get('q') ?? '').trim().toLowerCase()}`, sort };
    if (`/${segments[0]}` === config.favoritesPath) return { key: 'favorites', sort };
    const id = segments.map(segment => segment.match(/^c(\d+)(?:-|$)/)?.[1]).find(Boolean);
    if (id) return { key: `c${id}`, sort };
    return /^\d+-/.test(segments[0]) ? { key: null, sort: null } : { key: `page:${segments[0] ?? ''}`, sort };
  };

  // The site loads 14 products at a time in categories, 30 in searches and favourites. An ad comes on top of that, hence the rounding down.
  BR.pageSize = key => (/^c\d/.test(key) ? 14 : 30);
  BR.pagesLoaded = (count, key) => Math.floor(count / BR.pageSize(key));

  // Returns the position of each name in alphabetical order. Items without a name (banners) go last.
  BR.alphaRanks = (names, locale) => {
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
    const ranks = [];
    names
      .map((name, index) => ({ name, index }))
      .sort((a, b) => (!a.name - !b.name) || collator.compare(a.name ?? '', b.name ?? ''))
      .forEach(({ index }, rank) => { ranks[index] = rank; });
    return ranks;
  };

  // The site puts an ad in front as an extra copy of a product that also has its normal place further down, and marks both copies.
  // Hides the extra copy only. While pages remain, a single copy is taken for the ad, because its normal place may not be loaded yet.
  // The wide ad cards are never a product's normal place, so they always go.
  BR.sponsoredHidden = (cards, complete) => cards.map(({ id, sponsored, wideAd }, index) => {
    if (wideAd) return true;
    if (!sponsored) return false;
    if (cards.some((card, other) => other > index && card.id === id)) return true;
    if (cards.some((card, other) => other < index && card.id === id)) return false;
    return !complete;
  });

  // How a newly opened category is sorted. A sort in the URL was chosen by somebody, so the default does not override it.
  // Going back to an unsorted page does not sort it again through the site, because that would add a history entry and trap the Back button.
  BR.arrive = (defaultSort, page, viaHistory) => ({
    alpha: defaultSort === 'alpha' && !page.sort,
    pending: defaultSort === 'alpha' || defaultSort === 'recommended' || page.sort || viaHistory ? null : defaultSort,
  });

  // The default was changed in the panel while a category is open, so it applies there at once, even over a sort in the URL.
  BR.changeDefault = (defaultSort, page) => ({
    alpha: defaultSort === 'alpha',
    pending: defaultSort === 'alpha' || defaultSort === (page.sort ?? 'recommended') ? null : defaultSort,
  });
})();

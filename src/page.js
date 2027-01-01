// Everything that knows the markup of the site. After a redesign, this is the file to fix.
globalThis.BR ??= {};

(() => {
  const TABS = '[data-test="sorting-tabs"]';
  const OPTION = '[data-test="dropdown-options"] [data-test^="sortingDropdown-item-"]';
  // Two-column cards with a picture beside one product or several products of one brand. They are never a product's normal place.
  const WIDE_AD = '[data-test="interactive-product-card"], [data-test="single-product-card"]';
  const CARD = ['AVAILABLE', 'UNAVAILABLE', 'PREORDER'].map(state => `[data-test^="productCard-${state}-"]`).join(', ');

  function readItem(el) {
    if (el.querySelector(WIDE_AD)) return { el, wideAd: true };
    const card = el.matches(CARD) ? el : el.querySelector(CARD);
    const [, state, id] = card?.dataset.test.match(/^productCard-(\w+)-(.+)$/) ?? [];
    const badge = [...el.querySelectorAll('[data-test="body-text-root"]')].find(text => text.textContent.trim() === BR.config.sponsoredText);
    return {
      el,
      id,
      name: el.querySelector('[data-test="productCard-body-name"]')?.textContent.trim(),
      soldOut: state === 'UNAVAILABLE',
      sponsored: Boolean(card && badge),
      badgeBox: badge?.parentElement,
    };
  }

  const readItems = el => [...(el?.children ?? [])].map(readItem);

  // Marks the ads among the items. A preview never shows the whole category, so a single copy in it counts as the ad.
  function readList(el, { grid = false, whole = false } = {}) {
    const items = readItems(el);
    BR.findAds(items, whole).forEach((ad, index) => { items[index].ad = ad; });
    return { grid, items };
  }

  // The site keeps this empty element under the grid while more pages remain, and loads the next page when it becomes visible.
  const sentinel = () => document.querySelector('[data-test="products-grid"] > div[aria-hidden="true"]');

  BR.page = {
    TABS,
    OPTION,
    sentinel,
    // The address of the category that is really drawn, without its filters and sort. Searches and pages of the user have none.
    canonical: () => document.querySelector('link[rel="canonical"]')?.href,
    // A grid is a whole category or search, loaded page by page. A preview is one section of a parent category, about 14 items that never load
    // further. The pages of brands have a list of their own, complete from the start.
    lists: () => [
      ...[...document.querySelectorAll('[data-test="products-grid"]')].map(grid => readList(grid.firstElementChild, { grid: true, whole: !sentinel() })),
      ...[...document.querySelectorAll('[data-test="category-products"] [data-test="subcategory"]')].map(el => readList(el)),
      ...[...new Set([...document.querySelectorAll('[data-test="productList_productColumn"]')].map(item => item.parentElement))]
        .map(el => readList(el, { whole: true })),
    ],
    slides: () => document.querySelectorAll('[data-test="carousel-item"]'),
    // Carousels of products. Only the first slides are loaded, the others are placeholders, and the last one can be a link to the whole category.
    carousels: () => [...document.querySelectorAll('[data-test="carousel-wrapper"]')]
      .map(wrapper => [...wrapper.querySelectorAll('[data-test="carousel-item"]')])
      .filter(slides => slides.some(slide => slide.querySelector(CARD)))
      .map(slides => ({
        track: slides[0].parentElement,
        // A sponsored slide is an ad on its own, the carousel does not repeat it.
        slides: slides.map(readItem).map(item => ({
          ...item,
          ad: item.sponsored,
          placeholder: Boolean(item.el.querySelector('[data-test="product-card-skeleton-static"]')),
        })),
      })),
    // Rows of promoted products between the lists, mostly with a banner, and the discounted favourites, which only repeat items of the list below.
    strips: () => document.querySelectorAll('[data-test="recommended-products"], [data-test$="shoppable-display"], [data-test="favorites-sales-slider"]'),
    // Wide windows have a row of tabs, narrow ones a menu whose options exist only while it is open.
    tabs: () => document.querySelector(TABS),
    tab: value => document.querySelector(`${TABS} [data-test="sorting-tab-${value}"]`),
    menuButton: () => document.querySelector('[data-test="sortingButton"] [data-test="IconSort"]')?.closest('button'),
    // The sort that a clicked tab or option stands for.
    sortValue: target => {
      const { testValue, test = '' } = target.closest(`${TABS} button, ${OPTION}`)?.dataset ?? {};
      return testValue ?? test.match(/^sorting-tab-(.+)$/)?.[1];
    },
    option: value => document.querySelector(value ? `${OPTION}[data-test-value="${value}"]` : OPTION),
  };
})();

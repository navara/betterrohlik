// Everything that knows the markup of the site. After a redesign, this is the file to fix.
globalThis.BR ??= {};

(() => {
  const TABS = '[data-test="sorting-tabs"]';
  const OPTION = '[data-test^="sortingDropdown-item-"]';
  const CARD = ['AVAILABLE', 'UNAVAILABLE', 'PREORDER'].map(state => `[data-test^="productCard-${state}-"]`).join(', ');

  function readItem(el) {
    // A two-column card with a picture and several products of one brand to choose from. It stands for no single product.
    if (el.querySelector('[data-test="interactive-product-card"]')) return { el, wideAd: true };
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

  // The site keeps this empty element under the grid while more pages remain, and loads the next page when it becomes visible.
  const sentinel = () => document.querySelector('[data-test="products-grid"] > div[aria-hidden="true"]');

  BR.page = {
    TABS,
    OPTION,
    sentinel,
    // A grid is a whole category or search. A preview is one section of a parent category, about 14 items that never load further.
    lists: () => [
      ...[...document.querySelectorAll('[data-test="products-grid"]')].map(grid => ({ grid: true, items: readItems(grid.firstElementChild) })),
      ...[...document.querySelectorAll('[data-test="category-products"] [data-test="subcategory"]')].map(el => ({ grid: false, items: readItems(el) })),
    ],
    slides: () => document.querySelectorAll('[data-test="carousel-item"]'),
    // Carousels of products. Only the first slides are loaded, the others are placeholders, and the last one can be a link to the whole category.
    carousels: () => [...document.querySelectorAll('[data-test="carousel-wrapper"]')]
      .map(wrapper => [...wrapper.querySelectorAll('[data-test="carousel-item"]')])
      .filter(slides => slides.some(slide => slide.querySelector(CARD)))
      .map(slides => ({
        track: slides[0].parentElement,
        slides: slides.map(el => ({
          el,
          name: el.querySelector('[data-test="productCard-body-name"]')?.textContent.trim(),
          placeholder: Boolean(el.querySelector('[data-test="product-card-skeleton-static"]')),
        })),
      })),
    // Rows of promoted products between the lists, mostly with a banner, and the discounted favourites, which only repeat items of the list below.
    strips: () => document.querySelectorAll('[data-test="recommended-products"], [data-test$="shoppable-display"], [data-test="favorites-sales-slider"]'),
    // Wide windows have a row of tabs, narrow ones a menu whose options exist only while it is open.
    tabs: () => document.querySelector(TABS),
    tab: value => document.querySelector(`${TABS} [data-test="sorting-tab-${value}"]`),
    menuButton: () => document.querySelector('[data-test="IconSort"]')?.closest('button'),
    option: value => document.querySelector(value ? `${OPTION}[data-test-value="${value}"]` : OPTION),
  };
})();

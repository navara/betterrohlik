globalThis.BR ??= {};

(() => {
  const mark = (el, on) => { if (el.hasAttribute('data-br-ad') !== on) el.toggleAttribute('data-br-ad', on); };

  BR.sponsored = {
    sync({ lists, mode }) {
      for (const { el, ad, badgeBox } of lists.flatMap(list => list.items)) {
        mark(el, mode === 'hide' && ad);
        // Without the ad, the product in its normal place is a product like any other.
        if (badgeBox) mark(badgeBox, mode !== 'show' && !ad);
      }
      // The rows between the lists have no end to be moved to.
      for (const strip of BR.page.strips()) mark(strip, mode !== 'show');
    },
  };
})();

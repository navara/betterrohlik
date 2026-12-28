globalThis.BR ??= {};

(() => {
  const mark = (el, on) => { if (el.hasAttribute('data-br-ad') !== on) el.toggleAttribute('data-br-ad', on); };

  BR.sponsored = {
    sync({ lists, hideSponsored }) {
      const complete = !BR.page.sentinel();
      for (const { grid, items } of lists) {
        // A preview never shows the whole category, so a single copy in it counts as the ad.
        const hidden = BR.sponsoredHidden(items, grid && complete);
        items.forEach((item, index) => {
          mark(item.el, hideSponsored && hidden[index]);
          if (item.badgeBox) mark(item.badgeBox, hideSponsored);
        });
      }
      for (const strip of BR.page.strips()) mark(strip, hideSponsored);
    },
  };
})();

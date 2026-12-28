globalThis.BR ??= {};

BR.soldOut = {
  sync({ lists, mode }) {
    for (const { el, soldOut } of lists.flatMap(list => list.items)) {
      const on = mode === 'hide' && Boolean(soldOut);
      if (el.hasAttribute('data-br-sold-out') !== on) el.toggleAttribute('data-br-sold-out', on);
    }
  },
};

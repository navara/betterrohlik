globalThis.BR ??= {};

BR.soldOut = {
  sync({ lists, hideSoldOut }) {
    for (const { el, soldOut } of lists.flatMap(list => list.items)) {
      const on = hideSoldOut && soldOut;
      if (el.hasAttribute('data-br-sold-out') !== on) el.toggleAttribute('data-br-sold-out', on);
    }
  },
};

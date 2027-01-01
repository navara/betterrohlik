globalThis.BR ??= {};

// Shared by the content script and the popup. defaultSort is 'alpha' or one of the site's own sort values. loadPages is a number of pages or 'all',
// and 1 leaves the loading to the site. Sponsored and sold-out items can be left as they are ('show'), moved to the end ('last') or hidden ('hide').
BR.defaults = { defaultSort: 'recommended', loadPages: 4, sponsored: 'show', soldOut: 'show' };

(() => {
  const mode = value => ['show', 'last', 'hide'].includes(value);
  const valid = {
    defaultSort: value => value === 'alpha' || BR.config.sorts.some(sort => sort.value === value),
    loadPages: value => value === 'all' || (Number.isInteger(value) && value > 0),
    sponsored: mode,
    soldOut: mode,
  };

  // A stored value that this version does not know counts as not set.
  BR.readSettings = async () => {
    // Version 0.1.0 could only hide the items, with a switch for each kind. Its switch for loading everything is not carried over.
    const { hideSponsored, hideSoldOut } = await chrome.storage.sync.get(['hideSponsored', 'hideSoldOut']);
    const stored = await chrome.storage.sync.get({ ...BR.defaults, ...(hideSponsored && { sponsored: 'hide' }), ...(hideSoldOut && { soldOut: 'hide' }) });
    return Object.fromEntries(Object.entries(BR.defaults).map(([name, value]) => [name, valid[name](stored[name]) ? stored[name] : value]));
  };
})();

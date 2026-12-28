globalThis.BR ??= {};

// Shared by the content script and the popup. defaultSort is 'alpha' or one of the site's own sort values. loadPages is a number of pages or 'all',
// and 1 leaves the loading to the site. Sponsored and sold-out items can be left as they are ('show'), moved to the end ('last') or hidden ('hide').
BR.defaults = { defaultSort: 'recommended', loadPages: 4, sponsored: 'show', soldOut: 'show' };

BR.readSettings = async () => {
  // Version 0.1.0 could only hide the items, with a switch for each kind.
  const { hideSponsored, hideSoldOut } = await chrome.storage.sync.get(['hideSponsored', 'hideSoldOut']);
  return chrome.storage.sync.get({ ...BR.defaults, ...(hideSponsored && { sponsored: 'hide' }), ...(hideSoldOut && { soldOut: 'hide' }) });
};

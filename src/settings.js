globalThis.BR ??= {};

// Shared by the content script and the popup. defaultSort is 'alpha' or one of the site's own sort values. loadPages is a number of pages or 'all',
// and 1 leaves the loading to the site.
BR.defaults = { defaultSort: 'recommended', loadPages: 4, hideSponsored: false, hideSoldOut: false };

globalThis.BR ??= {};

// Shared by the content script and the popup. defaultSort is 'alpha' or one of the site's own sort values.
BR.defaults = { defaultSort: 'recommended', loadAll: false, hideSponsored: false, hideSoldOut: false };

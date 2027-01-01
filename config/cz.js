// Everything that differs between the countries. The domain itself is in manifest.json, in the entry that loads this file.
globalThis.BR ??= {};

BR.config = {
  locale: 'cs',
  searchPath: '/hledat',
  favoritesPath: '/me-oblibene',
  sponsoredText: 'Sponzorováno',
  alphaLabel: 'Abecedně',
  // The site's own sorts: the value is the one in its URLs and data-test attributes.
  sorts: [
    { value: 'recommended', label: 'Doporučené' },
    { value: 'price-asc', label: 'Od nejlevnějšího' },
    { value: 'price-desc', label: 'Od nejdražšího' },
    { value: 'unit-price-asc', label: 'Od nejlevnějšího za jednotku' },
  ],
  text: {
    progress: 'Načítání položek',
    loading: count => `Načítám položky… ${count}`,
    stalled: count => `Načítání se zastavilo, seznam je neúplný (${count} položek). Posuňte stránku dolů.`,
    conflict: 'BetterRohlik je vypnutý, protože běží i uživatelský skript pro abecední řazení. Vypněte ho v Tampermonkey a obnovte stránku.',
    orphan: 'BetterRohlik byl aktualizován. Obnovte stránku.',
    storageFailed: 'BetterRohlik: nepodařilo se načíst nastavení.',
    failed: 'BetterRohlik: něco se nepovedlo, některé funkce na této stránce nefungují.',
    sortFailed: 'BetterRohlik: výchozí řazení se nepodařilo nastavit.',
    missing: parts => `BetterRohlik: Rohlík změnil stránku, nenašel jsem: ${parts.join(', ')}.`,
    list: 'seznam zboží',
    cards: 'karty zboží',
    names: 'názvy zboží',
    sorting: 'řazení',
  },
};

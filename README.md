# BetterRohlik

<img src="icons/icon-128.png" alt="" width="96" align="right">

A Chrome extension that adds what the online supermarket [rohlik.cz](https://www.rohlik.cz) lacks. The interface is in Czech and only the Czech version of the
site is supported. This is an unofficial project, not connected with Rohlík.

## Features

- **Abecedně**: alphabetical order as another choice in the site's own sort controls, also inside product carousels and on brand pages.
- **Default sort**: alphabetical or any of the site's own sorts, kept across categories and searches.
- **Pages to load**: loads several pages of a list at once instead of waiting for you to scroll. Alphabetical order always loads the whole list.
- **Sponsored and sold-out items**: show them, move them to the end or hide them.

The settings are behind the toolbar icon and apply immediately.

## Installation

1. Download `betterrohlik-<version>.zip` from the [latest release](https://github.com/navara/betterrohlik/releases/latest) and unzip it somewhere permanent, or
   clone this repository.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and choose the unzipped `betterrohlik` folder (the one with `manifest.json` in it), or the clone.

To update, delete the contents of the folder, put the new version there, click the reload arrow on the extension's card and refresh the open rohlik.cz tabs.
Keep the folder itself: loaded from another one, the extension starts with the default settings. Chrome 111 or newer is required.

## Privacy

The only permission is `storage`, for the settings, kept in Chrome's synced storage. The extension runs only on `www.rohlik.cz` and sends no data anywhere.

## Development

Plain JavaScript without a build step or dependencies. `src/page.js` holds everything that depends on the site's markup, `config/cz.js` everything that depends
on the country. Run the tests with `node --test`. They cover the logic and the manifest, not the live site. `node tools/pack.cjs` builds the release zip in
`dist/`.

Pushing a tag `v<version>` publishes a release with the zip and the version's notes from `CHANGELOG.md`. A tag that does not match `manifest.json` or has no
notes is refused.

## License

Copyright (C) 2026 Thomas Navara. BetterRohlik is free software under the GNU General Public License, version 3 or later; see [LICENSE](LICENSE).

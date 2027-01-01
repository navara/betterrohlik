const test = require('node:test');
const assert = require('node:assert/strict');
require('../config/cz.js');
require('../src/settings.js');
require('../src/core.js');

const { config } = BR;
const parse = path => BR.parsePage(`https://www.rohlik.cz${path}`, config);

test('parsePage recognises categories regardless of filters, sort and prefix', () => {
  assert.deepEqual(parse('/c300108000-napoje'), { key: 'c300108000', sort: null });
  assert.deepEqual(parse('/c300108000-napoje/sort/price-asc'), { key: 'c300108000', sort: 'price-asc' });
  assert.deepEqual(parse('/c300124859-ledove-caje/bio/bio/sort/price-asc'), { key: 'c300124859', sort: 'price-asc' });
  assert.deepEqual(parse('/lekarna/praha/c300112985-lekarna'), { key: 'c300112985', sort: null });
});

test('parsePage recognises searches', () => {
  assert.deepEqual(parse('/hledat?q=Ml%C3%A9ko&companyId=1'), { key: 'q:mléko', sort: null });
  assert.deepEqual(parse('/hledat/sort/price-asc?q=caj&companyId=1'), { key: 'q:caj', sort: 'price-asc' });
});

test('parsePage recognises the favourites', () => {
  assert.deepEqual(parse('/me-oblibene'), { key: 'favorites', sort: null });
  assert.deepEqual(parse('/me-oblibene/sort/price-asc'), { key: 'favorites', sort: 'price-asc' });
});

test('parsePage recognises other pages, and products as opened over a page', () => {
  assert.deepEqual(parse('/'), { key: 'page:', sort: null });
  assert.deepEqual(parse('/cenove-trhaky'), { key: 'page:cenove-trhaky', sort: null });
  assert.deepEqual(parse('/cenove-trhaky/sort/price-asc'), { key: 'page:cenove-trhaky', sort: 'price-asc' });
  assert.deepEqual(parse('/1468428-coca-cola-cherry?categorySlug=300122168-kolove-napoje'), { key: null, sort: null });
});

test('parsePage reads the addresses of the site in another language', () => {
  assert.deepEqual(parse('/en-CZ/c300124859-ledove-caje/sort/price-asc'), { key: 'c300124859', sort: 'price-asc' });
  assert.deepEqual(parse('/en-CZ/1484428-sternthaler-mulled-wine'), { key: null, sort: null });
  assert.deepEqual(parse('/en-CZ/me-oblibene'), { key: 'favorites', sort: null });
  assert.deepEqual(parse('/en-CZ'), { key: 'page:', sort: null });
});

test('pagesLoaded counts by the page size of the site and ignores the extra ad', () => {
  assert.equal(BR.pagesLoaded(14, 'c1'), 1);
  assert.equal(BR.pagesLoaded(29, 'c1'), 2);
  assert.equal(BR.pagesLoaded(57, 'c1'), 4);
  assert.equal(BR.pagesLoaded(62, 'q:caj'), 2);
  assert.equal(BR.pagesLoaded(120, 'favorites'), 4);
});

const sorted = names => {
  const positions = BR.positions(names.map(name => ({ name, group: 0 })), true, config.locale);
  return names.map((_, position) => names[positions.indexOf(position)]);
};

test('positions follow the Czech alphabet and reads numbers as numbers', () => {
  assert.deepEqual(sorted(['Chléb', 'čaj', 'Hrách', 'cukr', 'Iont', 'Dort']), ['cukr', 'čaj', 'Dort', 'Hrách', 'Chléb', 'Iont']);
  assert.deepEqual(sorted(['Mléko 10 l', 'Mléko 2 l']), ['Mléko 2 l', 'Mléko 10 l']);
});

test('positions put items without a name last and keep the order of equal names', () => {
  const alpha = names => BR.positions(names.map(name => ({ name, group: 0 })), true, 'cs');
  assert.deepEqual(alpha([undefined, 'b', undefined, 'a']), [2, 1, 3, 0]);
  assert.deepEqual(alpha(['a', 'A', 'a']), [0, 1, 2]);
});

test('positions put higher groups last, with and without the alphabet', () => {
  const items = [{ name: 'd', group: 2 }, { name: 'c', group: 0 }, { name: 'b', group: 1 }, { name: 'a', group: 0 }];
  assert.deepEqual(BR.positions(items, false, 'cs'), [3, 0, 2, 1]);
  assert.deepEqual(BR.positions(items, true, 'cs'), [3, 1, 2, 0]);
});

test('findAds finds only the extra copy', () => {
  const ad = id => ({ id, sponsored: true });
  const plain = id => ({ id, sponsored: false });
  const check = (cards, complete, expected) => assert.deepEqual(BR.findAds(cards, complete), expected);
  check([ad(1), plain(2), ad(1)], true, [true, false, false]);
  check([ad(1), plain(2), ad(1)], false, [true, false, false]);
  check([ad(1), plain(2), plain(1)], true, [true, false, false]);
  check([ad(1), plain(2)], false, [true, false]);
  check([ad(1), plain(2)], true, [false, false]);
  check([ad(1), ad(3), plain(2), ad(3), ad(1)], true, [true, true, false, false, false]);
  check([plain(1), plain(2)], false, [false, false]);
  check([plain(1), { wideAd: true }, { wideAd: true }], true, [false, true, true]);
});

test('arrive applies the default only to an unsorted page', () => {
  const page = { key: 'c1', sort: null };
  const sortedPage = { key: 'c1', sort: 'price-desc' };
  assert.deepEqual(BR.arrive('alpha', page, false), { alpha: true, pending: null });
  assert.deepEqual(BR.arrive('alpha', page, true), { alpha: true, pending: null });
  assert.deepEqual(BR.arrive('alpha', sortedPage, false), { alpha: false, pending: null });
  assert.deepEqual(BR.arrive('recommended', page, false), { alpha: false, pending: null });
  assert.deepEqual(BR.arrive('price-asc', page, false), { alpha: false, pending: 'price-asc' });
  assert.deepEqual(BR.arrive('price-asc', page, true), { alpha: false, pending: null });
  assert.deepEqual(BR.arrive('price-asc', sortedPage, false), { alpha: false, pending: null });
});

test('changeDefault applies the new default over the current sort', () => {
  assert.deepEqual(BR.changeDefault('alpha', { sort: 'price-asc' }), { alpha: true, pending: null });
  assert.deepEqual(BR.changeDefault('price-asc', { sort: 'price-desc' }), { alpha: false, pending: 'price-asc' });
  assert.deepEqual(BR.changeDefault('recommended', { sort: 'price-desc' }), { alpha: false, pending: 'recommended' });
  assert.deepEqual(BR.changeDefault('recommended', { sort: null }), { alpha: false, pending: null });
});

const readSettings = stored => {
  globalThis.chrome = { storage: { sync: { get: async keys => (Array.isArray(keys) ? stored : { ...keys, ...stored }) } } };
  return BR.readSettings();
};

test('readSettings carries the hiding switches of version 0.1.0 over until a new choice is saved', async () => {
  assert.deepEqual(await readSettings({}), BR.defaults);
  const old = await readSettings({ hideSponsored: true, hideSoldOut: false });
  assert.deepEqual([old.sponsored, old.soldOut], ['hide', 'show']);
  assert.equal((await readSettings({ hideSponsored: true, sponsored: 'last' })).sponsored, 'last');
});

test('readSettings replaces unknown values by the defaults', async () => {
  assert.deepEqual(await readSettings({ defaultSort: 'x"]', loadPages: 'many', sponsored: 7, soldOut: 'gone' }), BR.defaults);
  const chosen = { defaultSort: 'price-desc', loadPages: 'all', sponsored: 'last', soldOut: 'hide' };
  assert.deepEqual(await readSettings(chosen), chosen);
});

// Runs single features against a stand-in for the page, with a clock that the test moves.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(feature, page) {
  const world = { now: 100000, listeners: [], statuses: new Map(), errors: [], timers: [] };
  const entry = (key, url, index) => ({ key, index, url: `https://www.rohlik.cz${url}` });
  world.navigation = { currentEntry: entry('a', '/c1-x', 0), addEventListener: (type, listener) => world.listeners.push(listener) };
  world.go = (navigationType, key, url, index) => {
    const from = world.navigation.currentEntry;
    world.navigation.currentEntry = entry(key, url, index);
    for (const listener of world.listeners) listener({ navigationType, from });
  };
  world.steps = [];
  const context = vm.createContext({
    URL,
    navigation: world.navigation,
    history: { back: () => world.steps.push('back'), forward: () => world.steps.push('forward') },
    document: { hidden: false },
    innerHeight: 1000,
    Date: { now: () => world.now },
    console: { error: error => world.errors.push(error) },
    setTimeout: (callback, ms) => {
      world.timers.push(ms);
      setImmediate(() => {
        world.now += ms;
        callback();
      });
    },
  });
  for (const file of ['config/cz.js', 'src/core.js', feature]) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
  const { BR } = context;
  if (page) BR.page = page;
  BR.status = (topic, text) => world.statuses.set(topic, text);
  BR.progress = () => {};
  return { BR, world };
}

const idle = () => {};
const sortPage = { tabs: () => null, option: () => null, tab: () => null, menuButton: () => null };
const unsorted = { key: 'c1', sort: null };

test('a default sort without a control is given up, but only where there is a list', () => {
  const { BR, world } = load('src/default-sort.js', sortPage);
  const sync = hasList => BR.defaultSort.sync({ page: unsorted, pending: 'price-desc', hasList, schedule: idle });
  BR.defaultSort.begin('price-desc');
  assert.equal(sync(false), false);
  world.now += 60000;
  assert.equal(sync(false), false);
  assert.equal(sync(true), false);
  world.now += 5999;
  assert.equal(sync(true), false);
  world.now += 1;
  assert.equal(sync(true), true);
});

test('giving up a default sort is reported where the other sorts are offered', () => {
  for (const [tabs, key, text] of [[{}, 'c1', 'sortFailed'], [{}, 'favorites', null], [null, 'c1', null]]) {
    const { BR, world } = load('src/default-sort.js', { ...sortPage, tabs: () => tabs });
    BR.defaultSort.begin('price-desc');
    const sync = () => BR.defaultSort.sync({ page: { key, sort: null }, pending: 'price-desc', hasList: true, schedule: idle });
    assert.equal(sync(), false);
    // One millisecond early is still late enough.
    world.now += world.timers[0] - 1;
    assert.equal(sync(), true);
    assert.equal(world.statuses.get('sort'), text && BR.config.text[text]);
  }
});

test('a default sort that the site did not take is clicked again', () => {
  let clicks = 0;
  const { BR, world } = load('src/default-sort.js', { ...sortPage, tab: () => ({ click: () => { clicks += 1; } }) });
  const sync = () => BR.defaultSort.sync({ page: unsorted, pending: 'price-asc', hasList: true, schedule: idle });
  BR.defaultSort.begin('price-asc');
  sync();
  world.now += world.timers[0] - 1;
  sync();
  assert.equal(clicks, 2);
});

test('sortValue reads the sort from a tab, an option of the menu, or nothing', () => {
  const { BR } = load('src/page.js');
  const value = dataset => BR.page.sortValue({ closest: () => dataset && { dataset } });
  assert.equal(value({ test: 'sorting-tab-unit-price-asc' }), 'unit-price-asc');
  assert.equal(value({ test: 'sortingDropdown-item-2', testValue: 'price-asc' }), 'price-asc');
  assert.equal(value({}), undefined);
  assert.equal(value(null), undefined);
});

test('an open menu without the wanted sort is closed, and a category says so', () => {
  let clicks = 0;
  const menuButton = () => ({ click: () => { clicks += 1; } });
  const { BR, world } = load('src/default-sort.js', { ...sortPage, option: value => (value ? null : {}), menuButton });
  const sync = key => {
    BR.defaultSort.begin('price-desc');
    return BR.defaultSort.sync({ page: { key, sort: null }, pending: 'price-desc', hasList: true, schedule: idle });
  };
  assert.equal(sync('favorites'), true);
  assert.equal(world.statuses.get('sort'), null);
  assert.equal(sync('c1'), true);
  assert.equal(world.statuses.get('sort'), BR.config.text.sortFailed);
  assert.equal(clicks, 2);
});

test('a missing menu button or a failing click does not block later clicks of the user', () => {
  const page = { ...sortPage, option: value => (value ? null : {}) };
  const { BR } = load('src/default-sort.js', page);
  BR.defaultSort.begin('price-desc');
  const sync = () => BR.defaultSort.sync({ page: unsorted, pending: 'price-desc', hasList: true, schedule: idle });
  assert.equal(sync(), true);
  page.option = () => null;
  page.tab = () => ({ click: () => { throw new Error('click'); } });
  BR.defaultSort.begin('price-desc');
  assert.throws(sync, /click/);
  assert.equal(BR.defaultSort.isClicking(), false);
});

test('Back passes over the step left behind by a default sort, and not over one that the user sorted', () => {
  const start = () => {
    const { BR, world } = load('src/default-sort.js', { ...sortPage, tab: () => ({ click: idle }) });
    BR.defaultSort.begin('price-asc');
    BR.defaultSort.sync({ page: unsorted, pending: 'price-asc', hasList: true, schedule: idle });
    return { BR, world };
  };
  const automatic = start();
  automatic.world.go('push', 'b', '/c1-x/sort/price-asc', 1);
  automatic.world.go('traverse', 'a', '/c1-x', 0);
  assert.deepEqual(automatic.world.steps, ['back']);

  const byHand = start();
  byHand.BR.defaultSort.begin(null);
  byHand.world.go('push', 'b', '/c1-x/sort/price-desc', 1);
  byHand.world.go('traverse', 'a', '/c1-x', 0);
  assert.deepEqual(byHand.world.steps, []);
});

test('an error while loading pages counts as a stall and gives the sentinel back', async () => {
  const sentinel = { style: { cssText: '' }, getBoundingClientRect: () => ({ top: 0 }) };
  let broken = false;
  const page = {
    sentinel: () => sentinel,
    lists: () => {
      if (broken) throw new Error('lists');
      return [{ grid: true, items: [{ id: 1 }] }];
    },
  };
  const { BR, world } = load('src/load-pages.js', page);
  const sync = schedule => BR.loadPages.sync({ list: '/c1-x', key: 'c1', pages: 4, hiding: false, schedule });
  await new Promise(resolve => {
    sync(resolve);
    broken = true;
  });
  broken = false;
  assert.equal(world.errors.length, 1);
  assert.equal(sentinel.style.cssText, '');
  sync(idle);
  assert.equal(world.statuses.get('load'), BR.config.text.stalled(1));
});

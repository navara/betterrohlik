// Runs the update cycle with stand-ins for the page and the features. Every step of the history is a category with or without a sort.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const LIST = '/c1-x';
const PRICE = '/c1-x/sort/price-asc';

async function open(defaultSort, { pending = false } = {}) {
  const world = { now: 100000, statuses: new Map(), alpha: null, item: 'first', canonical: LIST, calls: [], errors: [], breaks: {} };
  const settings = { defaultSort, loadPages: 4, sponsored: 'show', soldOut: 'show' };
  const listeners = {};
  const listen = (type, listener) => { (listeners[type] ??= []).push(listener); };
  const emit = (type, event) => (listeners[type] ?? []).forEach(listener => listener(event));
  const entries = [{ key: 'step0', url: `https://www.rohlik.cz${LIST}` }];
  const frames = [];
  class Element {
    closest(selector) {
      return selector === 'a[href]' && this.href ? this : null;
    }
  }
  const location = new URL(entries[0].url);
  const navigation = { currentEntry: entries[0], addEventListener: listen };
  const context = vm.createContext({
    URL,
    Element,
    navigation,
    location,
    Date: { now: () => world.now },
    console: { error: error => world.errors.push(error.message) },
    setTimeout: () => {},
    requestAnimationFrame: callback => frames.push(callback),
    performance: { getEntriesByType: () => [] },
    addEventListener: listen,
    document: { documentElement: { dataset: { brReady: '' } }, body: {}, getElementById: () => null, addEventListener: listen },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    chrome: { runtime: { id: 'x' }, storage: { onChanged: { addListener: listener => listen('settings', listener) } } },
  });
  for (const file of ['config/cz.js', 'src/core.js']) vm.runInContext(read(file), context);
  const { BR } = context;
  const feature = (name, result) => args => {
    world.calls.push(name);
    if (world.breaks[name]) throw new Error(name);
    if (name === 'sort') world.alpha = args.alpha;
    if (name === 'loadPages') world.pages = args.pages;
    if (name === 'defaultSort') world.wanted = args.pending;
    return result;
  };
  Object.assign(BR, {
    readSettings: async () => ({ ...settings }),
    status: (topic, text) => world.statuses.set(topic, text),
    page: {
      lists: () => {
        if (world.breaks.lists) throw new Error('lists');
        return world.item ? [{ grid: true, items: [{ id: 1, name: 'a', el: world.item }] }] : [];
      },
      tabs: () => ({}),
      canonical: () => world.canonical && `https://www.rohlik.cz${world.canonical}`,
      sortValue: target => target.value,
    },
    sort: { sync: feature('sort'), choice: target => (target.href ? null : target.value === 'alpha'), closeMenu: () => {}, remove: () => {} },
    carousels: { sync: feature('carousels') },
    defaultSort: { sync: feature('defaultSort', !pending), begin: () => {}, isClicking: () => Boolean(world.clicking) },
    sponsored: { sync: feature('sponsored') },
    soldOut: { sync: feature('soldOut') },
    loadPages: { sync: feature('loadPages'), stop: () => {} },
  });
  vm.runInContext(read('src/main.js'), context);

  const frame = () => frames.splice(0).forEach(callback => callback());
  const settle = async () => {
    await new Promise(resolve => setImmediate(resolve));
    frame();
  };
  const show = (navigationType, entry) => {
    const from = navigation.currentEntry;
    navigation.currentEntry = entry;
    location.href = entry.url;
    emit('currententrychange', { navigationType, from });
    if (navigationType === 'traverse') emit('popstate', {});
  };
  await settle();
  return Object.assign(world, {
    BR,
    frame,
    click: value => {
      emit('click', { target: Object.assign(new Element(), { value }) });
      frame();
    },
    clickLink: (url, keys = {}) => {
      emit('click', { target: Object.assign(new Element(), { href: `https://www.rohlik.cz${url}` }), ...keys });
      frame();
    },
    // The site has answered a click or a link. The caller starts the update with redraw, as the observer does on the site.
    push: (url, { drawn = true } = {}) => {
      if (drawn) Object.assign(world, { item: url, canonical: url });
      const entry = { key: `step${entries.length}`, url: `https://www.rohlik.cz${url}` };
      entries.push(entry);
      show('push', entry);
    },
    back: index => {
      show('traverse', entries[index]);
      frame();
    },
    // A change of the settings that changes nothing, which runs one update.
    redraw: () => settingsChanged({}),
    // One update. Says whether it asked for the default sort.
    sorts: async () => {
      world.wanted = null;
      await settingsChanged({});
      return world.wanted === settings.defaultSort;
    },
    changeDefault: value => {
      settings.defaultSort = value;
      return settingsChanged({ defaultSort: {} });
    },
  });
  async function settingsChanged(changes) {
    listeners.settings.forEach(listener => listener(changes, 'sync'));
    await settle();
  }
}

test('a feature that throws does not stop the others, and the message stays until the page changes', async () => {
  const world = await open('recommended');
  world.calls.length = 0;
  world.breaks.sort = true;
  await world.redraw();
  assert.deepEqual(world.calls, ['sort', 'carousels', 'defaultSort', 'sponsored', 'soldOut', 'loadPages']);
  world.breaks.sort = false;
  await world.redraw();
  await world.redraw();
  assert.equal(world.statuses.get('failed'), world.BR.config.text.failed);
  world.push('/c2-y');
  await world.redraw();
  assert.equal(world.statuses.get('failed'), null);
});

test('an error while reading the lists is reported', async () => {
  const world = await open('recommended');
  world.breaks.lists = true;
  await world.redraw();
  assert.equal(world.statuses.get('failed'), world.BR.config.text.failed);
});

test('pages are loaded only when the default sort is done, also when it broke', async () => {
  assert.equal((await open('recommended')).pages, 4);
  const world = await open('price-asc', { pending: true });
  assert.equal(world.pages, 0);
  world.breaks.defaultSort = true;
  await world.redraw();
  assert.equal(world.pages, 4);
});

test('the default sort waits until the list of the new category is drawn', async () => {
  const world = await open('price-asc', { pending: true });
  assert.equal(await world.sorts(), true);
  // The site changes the address first, and its sort control still belongs to the old category, whose list can change meanwhile.
  world.push('/c2-y', { drawn: false });
  assert.equal(await world.sorts(), false);
  assert.equal(world.pages, 0);
  world.item = 'of c1, sorted';
  assert.equal(await world.sorts(), false);
  world.canonical = '/c9-between';
  assert.equal(await world.sorts(), false);
  world.canonical = '/c2-y';
  assert.equal(await world.sorts(), true);
  assert.equal(await world.sorts(), true);

  // A page that never says what it is does not block the sort for good.
  world.push('/c3-z', { drawn: false });
  assert.equal(await world.sorts(), false);
  world.now += 10000;
  assert.equal(await world.sorts(), true);

  // A search has no canonical address, its list is emptied and filled again.
  world.push('/hledat?q=caj', { drawn: false });
  world.canonical = null;
  assert.equal(await world.sorts(), false);
  world.item = null;
  assert.equal(await world.sorts(), false);
  world.item = 'of the search';
  assert.equal(await world.sorts(), true);
});

test('a click on a link to another page holds the default sort back until the site follows it', async () => {
  const world = await open('price-asc', { pending: true });
  world.clickLink('/c2-y');
  assert.equal(await world.sorts(), false);
  world.push('/c2-y');
  assert.equal(await world.sorts(), true);

  // A product opens over the list, and closing it is not a new arrival.
  world.clickLink('/123-product');
  assert.equal(await world.sorts(), false);
  world.push('/123-product', { drawn: false });
  assert.equal(await world.sorts(), false);
  world.back(1);
  assert.equal(await world.sorts(), true);

  // A link that the site uses for something else.
  world.clickLink('/c3-z');
  assert.equal(await world.sorts(), false);
  world.now += 5000;
  assert.equal(await world.sorts(), true);
});

test('links that do not leave the page do not hold the default sort back', async () => {
  const world = await open('price-asc', { pending: true });
  world.clickLink(LIST);
  assert.equal(await world.sorts(), true);
  for (const key of ['ctrlKey', 'metaKey', 'shiftKey']) world.clickLink('/c2-y', { [key]: true });
  assert.equal(await world.sorts(), true);
});

test('Back returns to alphabetical order chosen by hand', async () => {
  const world = await open('recommended');
  world.click('alpha');
  assert.equal(world.alpha, true);
  world.click('price-asc');
  world.push(PRICE);
  await world.redraw();
  assert.equal(world.alpha, false);
  world.back(0);
  assert.equal(world.alpha, true);
});

test('Back does not return to alphabetical order that was left through the selected sort', async () => {
  const world = await open('recommended');
  world.click('alpha');
  world.click('recommended');
  world.push('/c2-y');
  await world.redraw();
  world.back(0);
  assert.equal(world.alpha, false);
});

test('a click on the selected sort does not hide a later change of the sort', async () => {
  const world = await open('alpha');
  world.click('price-asc');
  world.push(PRICE);
  await world.redraw();
  assert.equal(world.alpha, false);
  world.click('price-asc');
  // A link to the unsorted category, and a step back to it.
  world.push(LIST);
  await world.redraw();
  assert.equal(world.alpha, true);
  world.back(1);
  world.click('price-asc');
  world.back(0);
  assert.equal(world.alpha, true);
});

test('a click that the site never answered is forgotten after a while', async () => {
  const world = await open('alpha');
  world.click('price-asc');
  world.push(PRICE);
  await world.redraw();
  world.click('recommended');
  world.now += 10000;
  world.push(LIST);
  await world.redraw();
  assert.equal(world.alpha, true);
});

test('a click is forgotten on another page', async () => {
  const world = await open('alpha');
  world.click('price-asc');
  world.push('/c2-y');
  await world.redraw();
  assert.equal(world.alpha, true);
  // A link to the sorted category.
  world.push('/c2-y/sort/price-asc');
  await world.redraw();
  assert.equal(world.alpha, false);
});

test('alphabetical order chosen before the site answers an earlier click stays', async () => {
  const byUser = await open('recommended');
  byUser.click('price-asc');
  byUser.click('alpha');
  byUser.push(PRICE);
  await byUser.redraw();
  assert.equal(byUser.alpha, true);
  byUser.back(0);
  assert.equal(byUser.alpha, true);

  const byDefault = await open('price-asc', { pending: true });
  byDefault.clicking = true;
  byDefault.click('price-asc');
  byDefault.clicking = false;
  byDefault.click('alpha');
  byDefault.push(PRICE);
  await byDefault.redraw();
  assert.equal(byDefault.alpha, true);
});

test('an answer in time counts also when the update comes late', async () => {
  const world = await open('price-desc', { pending: true });
  world.push(PRICE);
  await world.redraw();
  world.click('recommended');
  world.push(LIST);
  world.now += 10001;
  await world.redraw();
  assert.equal(world.pages, 4);
});

test('a click that was never answered does not change what Back returns to', async () => {
  const world = await open('recommended');
  world.click('alpha');
  world.click('price-asc');
  world.now += 60000;
  await world.redraw();
  world.push(PRICE);
  await world.redraw();
  world.back(0);
  assert.equal(world.alpha, false);
});

test('Back right after an answer returns to the order of that step', async () => {
  const world = await open('alpha');
  world.push(PRICE);
  await world.redraw();
  world.click('recommended');
  world.push(LIST);
  world.back(0);
  assert.equal(world.alpha, true);
});

test('one click answers for one change of the sort only, and only in its own step', async () => {
  const world = await open('alpha');
  world.click('price-asc');
  world.push(PRICE);
  await world.redraw();
  world.push(LIST);
  await world.redraw();
  assert.equal(world.alpha, true);

  const other = await open('alpha');
  other.push(PRICE);
  await other.redraw();
  other.click('recommended');
  other.push('/c1-x/bio/bio/sort/price-asc');
  await other.redraw();
  other.push('/c1-x/bio/bio');
  await other.redraw();
  assert.equal(other.alpha, true);
});

test('a changed default does not inherit an old click', async () => {
  const world = await open('recommended');
  world.click('price-asc');
  world.push(PRICE);
  await world.redraw();
  world.click('alpha');
  world.click('price-asc');
  await world.changeDefault('price-desc');
  world.clicking = true;
  world.click('price-desc');
  world.clicking = false;
  world.push('/c1-x/sort/price-desc');
  await world.redraw();
  world.back(1);
  assert.equal(world.alpha, false);
});

(() => {
  const sort = document.getElementById('defaultSort');
  const pages = document.getElementById('loadPages');
  const boxes = [...document.querySelectorAll('input[type="checkbox"]')];
  const error = document.getElementById('error');

  sort.append(...[{ value: 'alpha', label: BR.config.alphaLabel }, ...BR.config.sorts].map(({ value, label }) => new Option(label, value)));
  pages.append(
    new Option('1 (další až při posouvání)', 1),
    ...[2, 3, 4, 5, 6, 8, 10, 15, 20].map(count => new Option(count, count)),
    new Option('Všechny', 'all'),
  );

  // Always shows what is really stored, also after a failed save.
  async function show() {
    const settings = await chrome.storage.sync.get(BR.defaults);
    sort.value = settings.defaultSort;
    pages.value = settings.loadPages;
    for (const box of boxes) box.checked = settings[box.id];
  }

  async function save(change) {
    try {
      await chrome.storage.sync.set(change);
      error.hidden = true;
    } catch (cause) {
      console.error(cause);
      error.hidden = false;
      await show();
    }
  }

  sort.addEventListener('change', () => save({ defaultSort: sort.value }));
  pages.addEventListener('change', () => save({ loadPages: pages.value === 'all' ? 'all' : Number(pages.value) }));
  for (const box of boxes) box.addEventListener('change', () => save({ [box.id]: box.checked }));

  show().catch(cause => {
    console.error(cause);
    error.hidden = false;
  });
})();

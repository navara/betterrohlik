(() => {
  const select = document.getElementById('defaultSort');
  const boxes = [...document.querySelectorAll('input[type="checkbox"]')];
  const error = document.getElementById('error');

  select.append(...[{ value: 'alpha', label: BR.config.alphaLabel }, ...BR.config.sorts].map(({ value, label }) => new Option(label, value)));

  // Always shows what is really stored, also after a failed save.
  async function show() {
    const settings = await chrome.storage.sync.get(BR.defaults);
    select.value = settings.defaultSort;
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

  select.addEventListener('change', () => save({ defaultSort: select.value }));
  for (const box of boxes) box.addEventListener('change', () => save({ [box.id]: box.checked }));

  show().catch(cause => {
    console.error(cause);
    error.hidden = false;
  });
})();

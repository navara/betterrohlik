(() => {
  const error = document.getElementById('error');
  const modes = [['show', 'Zobrazit'], ['last', 'Na konec'], ['hide', 'Skrýt']];
  const options = {
    defaultSort: [['alpha', BR.config.alphaLabel], ...BR.config.sorts.map(({ value, label }) => [value, label])],
    loadPages: [[1, '1 (další až při posouvání)'], ...[2, 3, 4, 5, 6, 8, 10, 15, 20].map(count => [count, count]), ['all', 'Všechny']],
    sponsored: modes,
    soldOut: modes,
  };

  // Always shows what is really stored, also after a failed save.
  async function show() {
    const settings = await BR.readSettings();
    for (const name of Object.keys(options)) document.getElementById(name).value = settings[name];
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

  for (const [name, choices] of Object.entries(options)) {
    const select = document.getElementById(name);
    select.append(...choices.map(([value, label]) => new Option(label, value)));
    // Saves the value from the list above, because the select would turn numbers into text.
    select.addEventListener('change', () => save({ [name]: choices[select.selectedIndex][0] }));
  }

  show().catch(cause => {
    console.error(cause);
    error.hidden = false;
  });
})();

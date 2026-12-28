// The "Abecedně" control and the alphabetical order itself.
globalThis.BR ??= {};

(() => {
  const TAB_ID = 'br-alpha-tab';
  const OPTION_ID = 'br-alpha-option';
  let applied = false;
  let idleClass = null;
  let selectedClass = null;
  let siteLabel = null;

  // Uses CSS order instead of moving nodes, because React owns the DOM order.
  function order(lists, { alpha, sponsoredLast, soldOutLast }) {
    const on = alpha || sponsoredLast || soldOutLast;
    if (!on && !applied) return;
    applied = on;
    for (const { items } of lists) {
      const grouped = items.map(({ name, ad, soldOut }) => ({ name, group: soldOutLast && soldOut ? 2 : sponsoredLast && ad ? 1 : 0 }));
      const positions = on ? BR.positions(grouped, alpha, BR.config.locale) : [];
      items.forEach(({ el }, index) => {
        const value = String(positions[index] ?? '');
        if (el.style.order !== value) el.style.order = value;
      });
    }
  }

  // Reuses the site's own classes, so the selected pill moves to "Abecedně" and back.
  function syncTab(alpha) {
    const tabs = BR.page.tabs();
    if (!tabs) return;
    let tab = document.getElementById(TAB_ID);
    if (!tab) {
      const idle = tabs.querySelector('button[aria-selected="false"]');
      const selected = tabs.querySelector('button[aria-selected="true"]');
      if (!idle || !selected) return;
      idleClass ??= idle.className;
      selectedClass ??= selected.className;
      tab = idle.cloneNode(false);
      tab.id = TAB_ID;
      tab.dataset.test = TAB_ID;
      tab.textContent = BR.config.alphaLabel;
    }
    if (tabs.lastElementChild !== tab) tabs.append(tab);
    if (tab.getAttribute('aria-selected') !== String(alpha)) tab.setAttribute('aria-selected', String(alpha));
    for (const button of tabs.querySelectorAll('button')) {
      const selected = button === tab ? alpha : !alpha && button.getAttribute('aria-selected') === 'true';
      const className = selected ? selectedClass : idleClass;
      if (button.className !== className) button.className = className;
    }
  }

  function syncOption(alpha) {
    const siteOption = BR.page.option();
    if (!siteOption) return;
    let option = document.getElementById(OPTION_ID);
    if (!option) {
      const row = siteOption.parentElement.cloneNode(true);
      option = row.querySelector('button');
      option.id = OPTION_ID;
      option.dataset.test = OPTION_ID;
      delete option.dataset.testValue;
      // The site colours the text of the selected option with an inline style, and the copied option may be that one.
      for (const el of option.querySelectorAll('[style]')) el.removeAttribute('style');
      siteOption.parentElement.parentElement.append(row);
    }
    if (option.getAttribute('aria-selected') !== String(alpha)) option.setAttribute('aria-selected', String(alpha));
    const label = (alpha ? '✓ ' : '') + BR.config.alphaLabel;
    // The innermost element carries the font of the menu.
    let text = option;
    while (text.lastElementChild) text = text.lastElementChild;
    if (text.textContent !== label) text.textContent = label;
  }

  // The button of the menu says "Řadit" in categories and names the current sort on the favourites. In both it says "Abecedně" while that is on.
  // Only its text is changed, so React keeps its node.
  function syncMenuButton(alpha) {
    const button = BR.page.menuButton();
    if (!button) return;
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    const text = walker.nextNode();
    if (!text) return;
    const ours = text.data === BR.config.alphaLabel;
    if (alpha && !ours) {
      siteLabel = text.data;
      text.data = BR.config.alphaLabel;
    } else if (!alpha && ours) {
      text.data = siteLabel;
    }
  }

  BR.sort = {
    sync({ lists, alpha, sponsoredLast, soldOutLast }) {
      syncTab(alpha);
      syncOption(alpha);
      syncMenuButton(alpha);
      order(lists, { alpha, sponsoredLast, soldOutLast });
    },
    // Says which sort a click chose: true for "Abecedně", false for one of the site's own, null for a click elsewhere.
    choice(target) {
      if (target.closest(`#${TAB_ID}, #${OPTION_ID}`)) return true;
      return target.closest(`${BR.page.TABS} button, ${BR.page.OPTION}`) ? false : null;
    },
    closeMenu() {
      if (document.getElementById(OPTION_ID)) BR.page.menuButton()?.click();
    },
    remove(lists) {
      syncTab(false);
      syncMenuButton(false);
      order(lists, {});
      document.getElementById(TAB_ID)?.remove();
      document.getElementById(OPTION_ID)?.parentElement.remove();
    },
  };
})();

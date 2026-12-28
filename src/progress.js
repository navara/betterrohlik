globalThis.BR ??= {};

// A thin bar at the top of the window. A number from 0 to 1 is how much is done, true means that the end is not known, null removes the bar.
BR.progress = value => {
  let bar = document.getElementById('br-progress');
  if (value === null) {
    bar?.remove();
    return;
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'br-progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', BR.config.text.progress);
    bar.append(document.createElement('div'));
    document.body.append(bar);
  }
  bar.classList.toggle('br-endless', value === true);
  bar.firstElementChild.style.width = value === true ? '' : `${Math.round(value * 100)}%`;
  if (value === true) bar.removeAttribute('aria-valuenow');
  else bar.setAttribute('aria-valuenow', Math.round(value * 100));
};

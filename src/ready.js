// Runs in the page's own world, because React's marks on the elements are not visible to the other content scripts.
// Changing the page before React has taken over the server's HTML makes React report an error and draw the whole page again.
(() => {
  const TIMEOUT_MS = 10000;
  const start = Date.now();
  const timer = setInterval(() => {
    const el = document.querySelector('[data-test="sorting-tabs"] button, [data-test="sortingButton"] button') ?? document.querySelector('#__next *');
    const ready = el && Object.keys(el).some(name => name.startsWith('__reactProps$'));
    if (!ready && Date.now() - start < TIMEOUT_MS) return;
    clearInterval(timer);
    document.documentElement.dataset.brReady = '';
  }, 50);
})();

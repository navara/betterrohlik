globalThis.BR ??= {};

(() => {
  const lines = new Map();

  // One box for all messages of the extension, a line per topic. A null text removes the line, and the box goes with the last one.
  BR.status = (topic, text) => {
    if ((lines.get(topic) ?? null) === text) return;
    if (text) lines.set(topic, text);
    else lines.delete(topic);

    let box = document.getElementById('br-status');
    if (!lines.size) {
      box?.remove();
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.id = 'br-status';
      box.setAttribute('role', 'status');
      document.body.append(box);
    }
    box.textContent = [...lines.values()].join('\n');
  };
})();

const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');

// Minimal DOM stub: just enough to load product-preview-v46.js and drive it.
function element(tag = 'div') {
  const flags = new Set(), handlers = {};
  const el = {
    tag, children: [], dataset: {}, style: { setProperty() {} }, hidden: false,
    disabled: false, textContent: '', value: '', className: '', files: [],
    classList: {
      add: k => flags.add(k), remove: k => flags.delete(k),
      contains: k => flags.has(k),
      toggle(k, v) { const b = v === undefined ? !flags.has(k) : v; b ? flags.add(k) : flags.delete(k); return b; }
    },
    append(...kids) { el.children.push(...kids); },
    after(kid) { el.afterChild = kid; },
    setAttribute() {}, addEventListener(k, f) { handlers[k] = f; },
    querySelectorAll(sel) { return el.children.filter(c => c.tag === 'button'); },
    querySelector() { return stage; },
    click() { el.onclick && el.onclick(); },
    fire(k) { return handlers[k] && handlers[k](); }
  };
  return el;
}
const stage = element(), visual = element();
visual.querySelector = () => stage;
const store = { 'printlab-virtual-color': '#1c1e20', 'printlab-product-color': '#242629' };
const events = [];
class FakeViewer {
  constructor(canvas) { this.canvas = canvas; }
  reset() {} setLayers() {} clear() {} requestDraw() {} orientProduct() {}
  setRGB(rgb) { this.rgb = rgb; }
  async load() { return true; }
}
const window = {
  PrintLabMeshViewer: FakeViewer,
  PrintLabLibrary: { findSTLByHashes: async () => null },
  dispatchEvent(e) { events.push(e); }
};
const ctx = {
  window, console, crypto: {},
  document: { getElementById: () => visual, createElement: element },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
  CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } }
};
vm.runInNewContext(fs.readFileSync('public/product-preview-v46.js', 'utf8'), ctx);
const Product = window.PrintLabProduct;
const bar = stage.afterChild;
const hint = bar.children.find(c => c.className === 'product-hint');
const actions = bar.children.find(c => c.className === 'product-actions');
const linkButton = actions.children.at(-1);
const palette = bar.children.find(c => c.className === 'product-palette');

(async () => {
  // Colour starts synced with the main (virtual) colour, not the stale product one.
  assert.equal(Product.color(), '#1c1e20');

  // Finished piece with only G-code: toolpath fallback, never a blank overlay.
  let repaints = 0;
  const gcode = { name: '03-tweeter.gcode' };
  await Product.show(gcode, [], () => repaints++);
  assert.equal(Product.fallback(), true);
  assert.equal(Product.active(), false, 'scene() must be free to draw the finished toolpaths');
  assert.ok(repaints >= 1, 'fallback asks the simulation to repaint at 100%');
  assert.match(hint.textContent, /trajectòries/);
  assert.match(hint.textContent, /Vincula l’STL/);
  assert.equal(bar.hidden, false, 'link-STL bar stays available');
  assert.equal(linkButton.textContent, 'Vincular STL');

  // Palette colour in fallback notifies the simulation (trajectories recolour).
  palette.children[7].click(); // Taronja
  assert.equal(Product.color(), '#ed7937');
  assert.equal(events.at(-1).type, 'printlab:product-color');
  assert.equal(events.at(-1).detail, '#ed7937');
  // Main control syncing back in does not bounce another event.
  const before = events.length;
  Product.setColor('#1c1e20');
  assert.equal(Product.color(), '#1c1e20');
  assert.equal(events.length, before);

  // Linking the STL switches to the solid model and updates the linked state.
  const input = bar.children.at(-1);
  input.files = [{ name: '03-tweeter.stl', size: 1024, arrayBuffer: async () => new ArrayBuffer(8) }];
  await input.fire('change');
  assert.equal(Product.fallback(), false);
  assert.equal(Product.active(), true);
  assert.equal(linkButton.textContent, 'Canviar STL');
  assert.equal(hint.hidden, true);

  console.log('PASS finished piece: G-code toolpath fallback, STL linked state, colour sync both ways.');
})().catch(e => { console.error(e); process.exit(1); });

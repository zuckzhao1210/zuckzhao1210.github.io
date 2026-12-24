import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { JSDOM } from 'jsdom';

function reader(t, html) {
  const dom = new JSDOM('<main>' + html + '</main><footer></footer>', {
    url: 'https://example.test/',
    runScripts: 'outside-only',
  });
  const w = dom.window;
  t.after(() => w.close());
  let frame, resize;
  w.requestAnimationFrame = (callback) => {
    frame = callback;
    return 1;
  };
  w.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
  };
  Object.defineProperty(w.document.documentElement, 'clientHeight', { get: () => w.innerHeight });
  w.innerHeight = 800;
  let end = 2400;
  const article = w.document.querySelector('article');
  if (article) article.getBoundingClientRect = () => ({ bottom: end - w.scrollY });
  for (const file of ['i18n.js', 'locale.js', 'scroll.js']) {
    runInContext(readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8'), dom.getInternalVMContext());
  }
  return {
    meter: w.document.querySelector('[role=progressbar]'),
    scroll(y) {
      w.scrollY = y;
      w.dispatchEvent(new w.Event('scroll'));
      frame();
    },
    resize(bottom) {
      end = bottom;
      resize();
      frame();
    },
  };
}

test('reading progress follows the article end when scrolling both ways and loading images', (t) => {
  const { meter, scroll, resize } = reader(t, '<article class="markdown">Note</article>');
  assert.equal(meter.textContent, '0%');
  scroll(800);
  assert.equal(meter.textContent, '50%');
  resize(4000);
  assert.equal(meter.getAttribute('aria-valuenow'), '25');
  scroll(3200);
  assert.equal(meter.textContent, '100%');
  scroll(3600);
  assert.equal(meter.textContent, '100%');
  scroll(0);
  assert.equal(meter.textContent, '0%');
  resize(650);
  assert.equal(meter.textContent, '100%');
});

test('pages without reading content have no progress indicator', (t) => {
  assert.equal(reader(t, '<section id="about"></section>').meter, null);
});

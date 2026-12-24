import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { JSDOM } from 'jsdom';

function page(file, language) {
  const read = (file) => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8');
  const dom = new JSDOM(read(file), { url: 'https://example.test/' + file, runScripts: 'outside-only' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: true, addEventListener() {} });
  if (language) w.localStorage.setItem('bilgewater.language', language);
  for (const script of ['i18n.js', 'locale.js', 'icons.js', 'content.js', 'navigation.js', 'home.js']) {
    runInContext(read(script), dom.getInternalVMContext(), { filename: script });
    if (script === 'content.js') {
      w.homepage.notes = [
        { title: 'Home', topic: 'All', tags: ['Projects'], slug: 'test', post: true, description: 'Notes' },
      ];
    }
  }
  return w;
}

test('switches page controls without translating matching post titles, topics, tags or excerpts', (t) => {
  const w = page('notes.html');
  t.after(() => w.close());
  const $ = (selector) => w.document.querySelector(selector);
  $('[data-language]').click();
  assert.equal($('h1').textContent, '笔记');
  assert.equal($('.filters a').textContent, '全部');
  assert.equal($('.note-group h2').firstChild.textContent, 'All');
  assert.equal($('.entry h3').textContent, 'Home');
  assert.match($('.entry .mono').textContent, /#Projects/);
  assert.equal($('.entry p:last-of-type').textContent, 'Notes');
  assert.equal($('#search input').placeholder, '搜索');
  assert.equal($('.admin-link').textContent, '创作中心');

  const home = page('index.html', w.localStorage.getItem('bilgewater.language'));
  t.after(() => home.close());
  const doc = home.document;
  assert.match(doc.querySelector('#bio').textContent, /赵哲.*北京.*机器人软件和后端系统开发/);
  assert.equal(doc.querySelector('#list-notes .btn').textContent, '查看全部笔记');
  doc.querySelector('[data-language]').click();
  assert.match(doc.querySelector('#bio').textContent, /Zhe Zhao.*Beijing, China.*robotics software and backend systems/);
  assert.equal(doc.querySelector('#list-notes .btn').textContent, 'View all notes');
  assert.equal(doc.documentElement.lang, 'en');
});

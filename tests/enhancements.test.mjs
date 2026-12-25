import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import { article } from '../scripts/render.mjs';

const read = (file) => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8');

function mountPage(file, { query = '', notes = [], blog = [], projects = [], searchRecords = null } = {}) {
  const dom = new JSDOM(read(file), {
    url: 'https://example.test/' + file + query,
    runScripts: 'outside-only',
  });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  if (searchRecords) {
    w.fetch = async () => ({ ok: true, json: async () => searchRecords });
  }
  for (const script of ['i18n.js', 'locale.js', 'icons.js', 'content.js', 'navigation.js', 'home.js']) {
    runInContext(read(script), dom.getInternalVMContext(), { filename: script });
    if (script === 'content.js') {
      w.homepage.projects = projects;
      w.homepage.notes = notes;
      w.homepage.blog = blog;
      if (searchRecords) w.homepage.searchIndexUrl = 'search-index.json?v=test';
    }
  }
  return w;
}

test('render computes Chinese/English word counts and reading minutes', () => {
  const res = article('<p>机器人定位 SLAM algorithm test 123</p>', 'count-test');
  assert.equal(res.words, 9);
  assert.equal(res.readingMinutes, 1);
});

test('home defaults to Notes when Projects is empty and includes Blog tab', (t) => {
  const w = mountPage('index.html', {
    projects: [],
    notes: [{ title: 'SLAM Note', slug: 'slam', date: '2026-12-24', tags: [], post: true }],
    blog: [{ title: 'Release Post', slug: 'rel', date: '2026-12-25', tags: [], post: true }],
  });
  t.after(() => w.close());
  const doc = w.document;
  assert.equal(doc.querySelector('#notes').getAttribute('aria-selected'), 'true');
  assert.equal(doc.querySelector('#list-notes').hidden, false);
  assert.equal(doc.querySelector('#list-projects').hidden, true);
  assert.ok(doc.querySelector('#blog'));
  assert.equal(doc.querySelector('#blog span').textContent, '01');
});

test('archive includes both notes and blog posts and filters by type', (t) => {
  const notes = [{ title: 'Note A', slug: 'note-a', date: '2026-12-24', tags: [], post: true }];
  const blog = [{ title: 'Blog B', slug: 'blog-b', date: '2026-12-25', tags: [], post: true }];
  const allView = mountPage('archive.html', { notes, blog });
  t.after(() => allView.close());
  assert.equal(allView.document.querySelectorAll('#collection .row').length, 2);

  const blogOnly = mountPage('archive.html', { query: '?type=blog', notes, blog });
  t.after(() => blogOnly.close());
  const rows = blogOnly.document.querySelectorAll('#collection .row');
  assert.equal(rows.length, 1);
  assert.match(rows[0].textContent, /Blog B/);
});

test('search supports lazy full-text loading, multi-term matching, and highlights', async (t) => {
  const w = mountPage('notes.html', {
    notes: [{ title: 'SLAM Intro', slug: 'slam', date: '2026-12-24', tags: ['Robotics'], post: true }],
    searchRecords: [{ slug: 'slam', body: 'Rotation jacobian and point cloud alignment.' }],
  });
  t.after(() => w.close());
  const input = w.document.querySelector('#search input');
  input.value = 'slam jacobian';
  input.dispatchEvent(new w.Event('input'));
  await new Promise((r) => setTimeout(r, 0));
  const results = w.document.querySelector('#results');
  assert.equal(results.querySelectorAll('a.row').length, 1);
  assert.ok(results.querySelectorAll('mark').length >= 2);
});

test('theme toggle switches dataset.theme, persists choice, and footer exposes RSS', (t) => {
  const w = mountPage('index.html');
  t.after(() => w.close());
  const doc = w.document;
  assert.equal(doc.documentElement.dataset.theme, 'light');
  assert.equal(doc.querySelector('footer .rss-link').getAttribute('href'), 'feed.xml');
  doc.querySelector('[data-theme-toggle]').click();
  assert.equal(doc.documentElement.dataset.theme, 'dark');
  assert.equal(w.localStorage.getItem('bilgewater.theme'), 'dark');
});

test('article.js renders reading meta, heading anchors, and image lightbox', (t) => {
  const html = `<!doctype html><html lang="en"><head></head><body>
    <main data-page="post">
      <div class="read-grid">
        <aside>
          <p class="mono reading-meta" data-words="700" data-minutes="2"></p>
          <nav><a href="#section-1">First</a></nav>
        </aside>
        <div class="article-col">
          <details class="mobile-toc" open><summary>Contents</summary><nav><a href="#section-1">First</a></nav></details>
          <article class="markdown"><h2 id="section-1">First</h2><img src="img.png" alt="Diagram"></article>
        </div>
      </div>
    </main></body></html>`;
  const dom = new JSDOM(html, { url: 'https://example.test/posts/demo/', runScripts: 'outside-only' });
  const w = dom.window;
  t.after(() => w.close());
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  for (const script of ['i18n.js', 'locale.js', 'story.js', 'article.js']) {
    runInContext(read(script), dom.getInternalVMContext(), { filename: script });
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  assert.match(w.document.querySelector('.reading-meta').textContent, /700 words · 2 min read/);
  assert.ok(w.document.querySelector('#section-1 .heading-anchor'));
  w.document.querySelector('.markdown img').click();
  const lightbox = w.document.querySelector('dialog.lightbox');
  assert.equal(lightbox.open, true);
  assert.equal(lightbox.querySelector('figcaption').textContent, 'Diagram');
});

test('content.js includes ByteScope and FluxDown RS projects with links and details', (t) => {
  const dom = new JSDOM(read('projects.html'), { url: 'https://example.test/projects.html', runScripts: 'outside-only' });
  const w = dom.window;
  t.after(() => w.close());
  runInContext(read('content.js'), dom.getInternalVMContext());
  const slugs = w.homepage.projects.map((p) => p.slug);
  assert.ok(slugs.includes('bytescope'));
  assert.ok(slugs.includes('fluxdown-rs'));
  for (const p of w.homepage.projects) {
    assert.ok(p.url.startsWith('https://github.com/zuckzhao1210/'));
    assert.ok(Array.isArray(p.body) && p.body.length >= 2);
  }
});

import test from 'node:test';
import harborIcons from '../docs/icons.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import markdownit from 'markdown-it';
import markdownitFootnote from 'markdown-it-footnote';
import * as mdItPluginTex from '@mdit/plugin-tex';
import { article } from '../scripts/render.mjs';

const editor = await readFile(new URL('../docs/admin/markdown.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ harborIcons, window: { markdownit, markdownitFootnote, mdItPluginTex } });
vm.runInContext(editor, ctx);

test('Editing refreshes article HTML, math and footnote navigation without mutating code', () => {
  const draft = { body: '脚注[^1]，$x$\n\n[^1]: 说明\n\n```txt\n[^2]\n```' };
  ctx.renderMarkdown(draft);
  const parsed = article(draft.html, 'test');
  assert.match(parsed.body, /href="\/posts\/test\/#fn1"/);
  assert.match(parsed.body, /id="fnref1"/);
  assert.match(parsed.body, /id="fn1"/);
  assert.match(parsed.body, /class="katex"/);
  assert.match(parsed.cleaned, /<span class="tex-inline">x<\/span>/);
  assert.doesNotMatch(parsed.cleaned, /katex|fn2/);
  draft.body = '改写';
  ctx.renderMarkdown(draft);
  assert.equal(draft.html.trim(), '<p>改写</p>');
});

test('Local media stays scoped to each import and preserves the role of each resource', async () => {
  const load = async (title) => {
    const picture = new File([title], 'map.png');
    const files = new Map([
      ['map.png', picture],
      ['demo.mp4', new File(['v'], 'demo.mp4')],
      ['data.pdf', new File(['p'], 'data.pdf')],
    ]);
    const f = {
      file: new File(['# ' + title + '\n\n![图](map.png)\n\n[播放](demo.mp4)\n\n[文档](data.pdf)'], 'a.md'),
      path: 'a.md',
      name: 'a',
      files,
    };
    await ctx.load(f);
    return { f, picture };
  };
  const a = await load('博客');
  const b = await load('笔记');
  ctx.renderMarkdown(a.f);
  assert.equal(a.f.title, '博客');
  assert.equal(a.f.assets[0].file, a.picture);
  assert.notEqual(a.f.assets[0].file, b.picture);
  assert.equal(a.f.assets[1].kind, 'video');
  assert.equal(a.f.assets[2].kind, 'a');
  a.f.body = '![private](data.pdf)\n[外链](https://example.org/demo.mp4)';
  ctx.renderMarkdown(a.f);
  assert.equal(a.f.assets.length, 1);
  assert.ok(!a.f.assets[0].file);
  assert.match(a.f.html, /href="https:\/\/example.org\/demo.mp4"/);
});

test('Build only exposes the supported local video and attachment paths', () => {
  const result = article(
    '<video src="file-1.webm" onplay="bad()"></video><a href="file-2.pdf" download="附件.pdf">资料</a><video src="https://example.org/file-3.mp4"></video><a href="../file-4.zip">X</a><a href="file-5.html">X</a>',
    'test'
  );
  assert.deepEqual([...result.images], ['file-1.webm', 'file-2.pdf']);
  assert.match(result.body, /src="\/posts\/test\/file-1.webm"/);
  assert.match(result.body, /href="\/posts\/test\/file-2.pdf"/);
  assert.doesNotMatch(result.body, /onplay|example.org|file-4|file-5/);
});

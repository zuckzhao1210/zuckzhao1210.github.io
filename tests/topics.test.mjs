import test from 'node:test';
import harborIcons from '../docs/icons.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import markdownit from 'markdown-it';
import * as mdItPluginTex from '@mdit/plugin-tex';
import jsyaml from 'js-yaml';

const editor = await readFile(new URL('../docs/admin/markdown.js', import.meta.url), 'utf8');

async function importNote(yaml) {
  const box = { content: { querySelectorAll: () => [] } };
  const ctx = vm.createContext({
    harborIcons,
    session: 1,
    window: { markdownit, mdItPluginTex },
    jsyaml,
    document: { createElement: () => box },
  });
  vm.runInContext(editor, ctx);
  const draft = { file: { text: async () => '---\n' + yaml + '\n---\n# Test\n' }, name: 'example' };
  await ctx.load(draft);
  assert.equal(draft.loaded, true, draft.issue);
  return (old) => ctx.prepare(draft, old).post;
}

test('A topic is separate from searchable Markdown tags', async () => {
  const prepare = await importNote('topic: "  地图与定位  "\ntags: ["#定位", "SLAM"]');
  const post = prepare({ topic: '旧主题' });
  assert.equal(post.topic, '地图与定位');
  assert.deepEqual([...post.tags], ['定位', 'SLAM']);
});

test('New notes may omit a topic, updates preserve it unless cleared', async () => {
  const prepare = await importNote('tags: [SLAM]');
  assert.equal(prepare().topic, '');
  assert.equal(prepare({ topic: '导航' }).topic, '导航');
  const clear = await importNote('topic: ""');
  assert.equal(clear({ topic: '导航' }).topic, '');
});

test('Publishing defaults to Notes, preserves Blog on update and allows moving sections', async () => {
  const automatic = await importNote('tags: [随笔]');
  assert.equal(automatic().section, 'notes');
  assert.equal(automatic({ section: 'blog' }).section, 'blog');
  const blog = await importNote('section: blog');
  assert.equal(blog({ section: 'notes' }).section, 'blog');
  const notes = await importNote('section: notes');
  assert.equal(notes({ section: 'blog' }).section, 'notes');
});

test('Updates inherit the existing cover and support a different article icon', async () => {
  const prepare = await importNote('icon: flame');
  const post = prepare({ cover: 'cover.webp', icon: 'planet' });
  assert.equal(post.icon, 'flame');
  assert.equal(post.cover, 'cover.webp');
  assert.equal(prepare().cover, undefined);
});

test('Every selectable harbor icon survives publication and resolves locally', async () => {
  for (const id of Object.keys(harborIcons.names)) {
    const prepare = await importNote('icon: ' + id);
    const published = prepare();
    assert.equal(published.icon, id);
    const file = await readFile(new URL('../docs/' + harborIcons.path(published.icon), import.meta.url));
    assert.equal(file.toString('ascii', 1, 4), 'PNG');
  }
});
test('Older icon IDs still render and untrusted values cannot become paths', async () => {
  assert.equal(harborIcons.path('bolt'), harborIcons.path('cutlass'));
  assert.equal(harborIcons.path('planet'), harborIcons.path('compass'));
  for (const name of ['../other', 'constructor', '__proto__', 'toString', '']) {
    assert.equal(harborIcons.path(name), '');
    const prepare = await importNote('icon: "' + name + '"');
    assert.equal(prepare().icon, undefined);
  }
});

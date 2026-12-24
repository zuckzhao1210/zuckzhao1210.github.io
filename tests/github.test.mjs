import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const script = await readFile('docs/admin/github.js', 'utf8');
test('Publish and withdraw replace only selected folders, reject stale branches', async () => {
  let head = 'a',
    moves = 0,
    staged,
    folder;
  const fetch = async (url, options) => {
    const body = options.body && JSON.parse(options.body);
    const path = new URL(url).pathname;
    let result;
    if (path === '/user') result = { login: 'zuckzhao1210' };
    else if (path.endsWith('/git/ref/heads/main')) result = { object: { sha: head } };
    else if (path.endsWith('/contents/published/index.json')) result = { content: btoa('[]') };
    else if (path.endsWith('/contents/published/test/cover.webp')) {
      assert.equal(new URL(url).searchParams.get('ref'), head);
      result = { sha: 'existing-cover' };
    } else if (path.includes('/git/commits/')) result = { tree: { sha: 'root' } };
    else if (path.endsWith('/git/trees')) {
      if (body.base_tree) {
        staged = body.tree;
        result = { sha: 'next' };
      } else {
        folder = body.tree;
        result = { sha: 'folder' };
      }
    } else if (path.endsWith('/git/commits')) {
      assert.deepEqual(body.parents, [head]);
      result = { sha: 'commit-' + moves };
    } else if (path.endsWith('/git/refs/heads/main')) {
      assert.equal(options.method, 'PATCH');
      assert.equal(body.force, false);
      moves++;
      head = body.sha;
      result = {};
    } else throw Error(path);
    return { ok: true, json: async () => result };
  };
  const api = vm.runInNewContext(script + '\nGitHub', { fetch, TextDecoder, atob, ui: text => text });
  await api.connect('test');
  const post = { title: '选稿', slug: 'test', date: '2026-01-01', tags: [] };
  await api.publish([{ post, html: '<p>公开文章</p>', assets: [] }], false, () => {});
  assert.equal(folder[0].path, 'body.html');
  assert.deepEqual(
    staged.map((i) => i.path),
    ['published/test', 'published/index.json']
  );
  assert.deepEqual(JSON.parse(staged[1].content), [post]);
  const updated = { ...post, cover: 'cover.webp' };
  await api.publish([{ post: updated, html: '<p>更新正文</p>', assets: new Map() }], false, () => {});
  assert.equal(folder.find((file) => file.path === 'cover.webp').sha, 'existing-cover');
  const metadata = { ...updated, topic: 'SLAM', tags: ['ICP'], icon: 'ship' };
  await api.publish([{ post: metadata, metadataOnly: true }], false, () => {});
  assert.deepEqual(staged.map(i => i.path), ['published/index.json']);
  assert.deepEqual(JSON.parse(staged[0].content), [metadata]);
  await api.publish([{ post }], true, () => {});
  assert.equal(staged[0].sha, null);
  assert.deepEqual(JSON.parse(staged[1].content), []);
  head = 'someone-else';
  await assert.rejects(
    api.publish([{ post }], true, () => {}),
    /远端/
  );
  assert.equal(moves, 4);
  api.disconnect();
  assert.equal(api.connected, false);
});

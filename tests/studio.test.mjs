import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import markdownit from 'markdown-it';
import markdownitFootnote from 'markdown-it-footnote';
import * as mdItPluginTex from '@mdit/plugin-tex';
import jsyaml from 'js-yaml';
import TurndownService from 'turndown';
import * as turndownPluginGfm from 'turndown-plugin-gfm';

const read = (file) => readFileSync('docs/admin/' + file, 'utf8');
function studio(t, posts = []) {
  const dom = new JSDOM(read('index.html'), {
    url: 'https://example.test/admin/?write=notes',
    runScripts: 'outside-only',
  });
  const w = dom.window;
  const ctx = dom.getInternalVMContext();
  const run = (source) => vm.runInContext(source, ctx);
  const $ = (q) => w.document.querySelector(q);
  const requests = [];
  const state = { owner: 'zuckzhao1210', expired: false };
  t.after(() => w.close());
  Object.assign(w, {
    File,
    TextDecoder,
    markdownit,
    markdownitFootnote,
    mdItPluginTex,
    jsyaml,
    TurndownService,
    turndownPluginGfm,
    indexedDB: new IDBFactory(),
    confirm: () => true,
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class {
      observe() {}
    },
    fetch: async (url) => {
      const path = new URL(url, w.location.href).pathname;
      requests.push(path);
      if (state.expired) return Response.json({}, { status: 401 });
      if (path === '/user') return Response.json({ login: state.owner });
      if (path.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: 'revision' } });
      if (path.endsWith('/contents/published/index.json'))
        return Response.json({ content: Buffer.from(JSON.stringify(posts)).toString('base64') });
      if (path.endsWith('/article.json')) return Response.json({ html: '<p>已发布的正文</p>' });
      throw Error('Unexpected request ' + path);
    },
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.onclose?.();
  };
  w.URL.createObjectURL = () => 'blob:https://example.test/1';
  w.URL.revokeObjectURL = () => {};
  const scripts = [...w.document.scripts];
  const execute = (el) => {
    const file = el.getAttribute('src');
    if (!file.startsWith('vendor/')) vm.runInContext(read(file), ctx, { filename: file });
  };
  scripts.forEach(execute);
  w.document.head.append = (script) => {
    execute(script);
    script.onload();
  };
  run("authorize=async()=> 'test-token'");
  const login = async () => {
    await $('#signIn').onclick();
    if (!$('#entrance').hidden) throw Error($('#signInStatus').textContent);
    await run('active.pending');
  };
  return { w, run, $, requests, state, login };
}

test('Deep links require the owner and load no editor or catalog before login', async (t) => {
  const { run, $, requests, state, login } = studio(t);
  assert.equal($('#draftBody'), null);
  assert.equal(run('typeof drafts'), 'undefined');
  assert.deepEqual(requests, []);
  state.owner = 'other';
  await $('#signIn').onclick();
  assert.match($('#signInStatus').textContent, /zuckzhao1210/);
  assert.equal($('#workspace'), null);
  assert.equal(requests.length, 1);
  state.owner = 'zuckzhao1210';
  await login();
  assert.equal($('#workspace').hidden, false);
  assert.equal($('#section').value, 'notes');
  run("replace('未保存')");
  state.expired = true;
  await run("submit([{post:{slug:'test'}}],false,[])");
  assert.equal($('#workspace').hidden, true);
  assert.equal($('#entrance').hidden, false);
  assert.equal(run('GitHub.connected'), false);
  state.expired = false;
  await login();
  assert.equal($('#draftBody').value, '未保存');
  run('studioSession.lock()');
  assert.equal($('#workspace').inert, true);
});

test('Local trash retains edits, attachments and backups until permanent deletion', async (t) => {
  const { run, $, login, requests, w } = studio(t);
  await login();
  run("replace('第一稿');insertFile(new File(['test'],'test.png'))");
  await $('#save').onclick();
  const id = run('active.draftId');
  run("replace('定稿')");
  await $('#trashCurrent').onclick();
  const draft = await run('drafts.get("' + id + '")');
  assert.ok(draft.deletedAt);
  assert.equal(draft.history.length, 1);
  assert.equal(draft.entry.attachments.size, 1);
  assert.match(await draft.entry.file.text(), /定稿/);
  await run("openManager('trash')");
  await $('.record-actions button').onclick();
  assert.equal((await run('drafts.list()'))[0].deletedAt, null);
  await assert.rejects(run('drafts.purge("' + id + '")'), /状态/);
  await run("openManager('draft')");
  await $('.record-actions button:last-child').onclick();
  await run("openManager('trash')");
  w.confirm = () => false;
  await $('.danger').onclick();
  assert.equal((await run('drafts.list()')).length, 1);
  w.confirm = () => true;
  await $('.danger').onclick();
  assert.equal((await run('drafts.list()')).length, 0);
  assert.equal(requests.length, 3);
});

test('Saved work and published posts are paged separately and remember their filters', async (t) => {
  const posts = Array.from({ length: 19 }, (_, i) => ({
    slug: 'post-' + i,
    title: '线上 ' + i,
    section: i % 2 ? 'blog' : 'notes',
    date: '2026-03-01',
    topic: i % 2 ? '算法' : '开发',
    tags: ['data'],
  }));
  const { run, $, login, w } = studio(t, posts);
  await login();
  for (let i = 0; i < 9; i++) {
    await run("compose('blog')");
    await run('active.pending');
    await $('#save').onclick();
  }
  assert.equal(w.document.querySelectorAll('#list .file').length, 6);
  await run("openManager('draft')");
  assert.equal(w.document.querySelectorAll('.document-row').length, 8);
  $('#recordPager button:last-child').click();
  assert.equal(w.document.querySelectorAll('.document-row').length, 1);
  await run("openManager('live')");
  assert.equal(w.document.querySelectorAll('.document-row').length, 8);
  $('#kind').value = 'blog';
  $('#kind').dispatchEvent(new w.Event('input'));
  assert.match($('#recordPager').textContent, /9 篇/);
  $('#query').value = '线上 15';
  $('#query').dispatchEvent(new w.Event('input'));
  assert.equal(w.document.querySelectorAll('.document-row').length, 1);
  await run("openManager('draft')");
  assert.equal($('#query').value, '');
  assert.equal(w.document.querySelectorAll('.document-row').length, 1);
  await run("openManager('live')");
  assert.equal($('#query').value, '线上 15');
  $('.record-actions .danger').click();
  assert.equal($('#review').open, true);
  assert.match($('#chosen').textContent, /线上 15/);
  assert.equal(run('catalog.size'), 19);
});

test('A withdrawal creates a local backup ready to republish at its old URL', async (t) => {
  const post = {
    slug: 'harbor',
    title: '航线记录',
    section: 'blog',
    topic: '航海',
    date: '2026-03-20',
    tags: ['data'],
    icon: 'ship',
  };
  const { login, $, run } = studio(t, [post]);
  await login();
  await $('#pickTarget').onclick();
  assert.equal($('#folders').hidden, true);
  await $('.record-actions button').onclick();
  assert.equal($('#slug').value, 'harbor');
  $('#clearTarget').click();
  assert.notEqual($('#slug').value, 'harbor');
  run(
    "GitHub.publish=async(entries,remove)=>{if(!remove)throw Error('wrong action');return {posts:[],head:'new-revision'}};monitor=()=>{}"
  );
  await run("submit([{post:catalog.get('harbor')}],true,[])");
  assert.equal(run('catalog.size'), 0, $('#status').textContent);
  await run("openManager('draft')");
  assert.equal($('.record-title strong').textContent, post.title);
  await $('.record-actions button').onclick();
  assert.equal($('#draftBody').value, '已发布的正文');
  const next = run('prepare(active,saved(active))');
  assert.equal(next.post.slug, post.slug);
  assert.equal(next.post.icon, 'ship');
  assert.equal(next.post.topic, post.topic);
  assert.equal(next.post.section, 'blog');
});
test('Closing an editor leaves a saved draft in the library, cancelling deletion changes nothing', async (t) => {
  const { w, login, $, run } = studio(t);
  await login();
  assert.equal($('#list .file'), null);
  run("replace('文稿')");
  assert.ok($('#list .file'));
  w.confirm = () => false;
  await $('#trashCurrent').onclick();
  assert.equal($('#draftBody').value, '文稿');
  await $('#save').onclick();
  await $('.close-file').onclick();
  assert.equal($('#list .file'), null);
  await run("openManager('draft')");
  assert.ok($('.document-row'));
  assert.equal((await run('drafts.list()')).length, 1);
});
test('A cancelled OAuth attempt must not start a studio session', async (t) => {
  const { run, $, requests } = studio(t);
  run(
    "authorize=signal=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled'))))"
  );
  const first = $('#signIn').onclick();
  await $('#signIn').onclick();
  await first;
  assert.equal($('#workspace'), null);
  assert.equal(requests.length, 0);
  assert.match($('#signInStatus').textContent, /取消/);
});

test('Changing the icon on a published note distinguishes the draft from the reviewed update', async (t) => {
  const post = { slug: 'slam', title: '定位', section: 'notes', date: '2026-03-20', tags: [] };
  const { login, $, run } = studio(t, [post]);
  await login();
  await run("openManager('live')");
  await $('.record-actions button').onclick();
  $('#iconChoices [data-key="nautilus"]').click();
  assert.match($('#previewIcon').src, /nautilus.png$/);
  await $('#save').onclick();
  assert.equal(run("catalog.get('slam').icon"), undefined);
  assert.match($('#list .file small').textContent, /图标待发布/);
  await $('.close-file').onclick();
  await run("openManager('draft')");
  await $('.record-actions button').onclick();
  await $('#publish').onclick();
  assert.equal($('#confirm').disabled, false);
  assert.match($('#chosen').textContent, /诺提勒斯/);
  assert.match($('#chosen img').src, /nautilus.png$/);
  run("GitHub.publish=async entries=>({posts:entries.map(e=>e.post),head:'next'});monitor=()=>{}");
  $('#review').returnValue = 'ok';
  $('#review').close();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(run("catalog.get('slam').icon"), 'nautilus');
  assert.match($('#list .file small').textContent, /已发布/);
});

test('The editor starts with closed dialogs hidden and only the requested dialog becomes visible', async (t) => {
  const { w, $, login, run } = studio(t);
  const doc = w.document;
  for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
    const style = doc.createElement('style');
    style.textContent = read(link.getAttribute('href'));
    link.replaceWith(style);
  }
  await login();
  const visibleDialogs = () =>
    [...doc.querySelectorAll('dialog')]
      .filter((el) => w.getComputedStyle(el).display !== 'none')
      .map((el) => el.id);
  assert.deepEqual(visibleDialogs(), []);
  await run("openManager('draft')");
  assert.deepEqual(visibleDialogs(), ['manager']);
  $('#closeManager').click();
  assert.deepEqual(visibleDialogs(), []);
  await $('#publish').onclick();
  assert.deepEqual(visibleDialogs(), ['review']);
  $('#review').close();
  assert.deepEqual(visibleDialogs(), []);
});

test('Published info updates review only this post, keep cover and drafts, and support clearing fields', async (t) => {
  const post = {
    slug: 'slam', title: '定位', section: 'notes', date: '2026-03-20',
    topic: '原主题', tags: ['old'], icon: 'ship', cover: 'cover.webp', description: '摘要',
  };
  const { login, $, run, requests } = studio(t, [post]);
  await login();
  run("replace('我的草稿'); active.checked = true");
  await run("openManager('live')");
  await $('.edit-info').onclick();
  assert.equal($('#infoTopic').value, post.topic);
  assert.equal($('#infoTags').value, 'old');
  assert.equal($('#infoIcons [data-key="ship"]').getAttribute('aria-pressed'), 'true');
  $('#infoTopic').value = 'SLAM 与导航';
  $('#infoTags').value = '#定位， ICP';
  $('#infoIcons [data-key="nautilus"]').click();
  await $('#infoReview').onclick();
  assert.match($('#chosen').textContent, /SLAM 与导航.*#定位.*#ICP/);
  assert.match($('#chosen').textContent, /诺提勒斯/);
  assert.equal(run("catalog.get('slam').topic"), '原主题');
  $('#review').returnValue = 'cancel';
  $('#review').close();
  assert.equal($('#postInfo').open, true);
  assert.equal($('#infoTopic').value, 'SLAM 与导航');
  run("GitHub.publish=async entries=>{window.sent=entries;return {posts:entries.map(e=>e.post),head:'next'}};monitor=()=>{}");
  const confirm = async () => {
    await $('#infoReview').onclick();
    $('#review').returnValue = 'ok';
    $('#review').close();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(run('window.sent.length'), 1);
    assert.equal(run('window.sent[0].metadataOnly'), true);
  };
  await confirm();
  assert.deepEqual(JSON.parse(run("JSON.stringify(catalog.get('slam'))")), {
    ...post, topic: 'SLAM 与导航', tags: ['定位', 'ICP'], icon: 'nautilus',
  });
  assert.equal(run('active.dirty && active.checked'), true);
  assert.equal($('#draftBody').value, '我的草稿');
  await run("openManager('live')");
  await $('.edit-info').onclick();
  $('#infoTopic').value = '';
  $('#infoTags').value = '';
  $('#infoIcons [data-key="nautilus"]').click();
  await confirm();
  assert.equal(run("catalog.get('slam').icon"), undefined);
  assert.equal(run("catalog.get('slam').topic"), '');
  assert.equal(run("catalog.get('slam').tags.length"), 0);
  assert.equal(requests.length, 3);
});

test('Topic and tag edits stay pending after draft save and do not rewrite unchanged published HTML', async (t) => {
  const { login, $, run, w } = studio(t, [{ slug: 'a', title: '笔记', date: '2026-03-20', tags: [] }]);
  await login();
  await run("openManager('live')");
  await $('.record-actions button').onclick();
  for (const id of ['topic', 'tags']) {
    $('#' + id).value = 'SLAM';
    $('#' + id).dispatchEvent(new w.Event('input'));
    await $('#save').onclick();
    assert.match($('#list .file small').textContent, /待发布/);
    if (id === 'topic') {
      $('#topic').value = '';
      $('#topic').dispatchEvent(new w.Event('input'));
    }
  }
  await $('#publish').onclick();
  assert.match($('#chosen').textContent, /仅更新文章信息/);
  $('#review').close();
  run("replace('新正文')");
  await $('#publish').onclick();
  assert.doesNotMatch($('#chosen').textContent, /仅更新文章信息/);
});

test('Language switches keep the session, typed article, user topics and draft status intact', async (t) => {
  const { w, login, $, run, requests } = studio(t, [
    {slug: 'home', title: '主题', tags: ['标题'], topic: '已发布', date: '2026-03-20'},
  ]);
  $('.login-language').click();
  assert.equal($('#signIn span').textContent, 'Sign in with GitHub');
  await login();
  assert.equal($('#newNote').textContent, 'New note');
  assert.equal($('#topicChoices button').textContent, '已发布');
  run("replace('正文 · Notes')");
  $('#topicChoices button').click();
  $('#studioLanguage').click();
  assert.equal($('#draftBody').value, '正文 · Notes');
  assert.equal($('#topic').value, '已发布');
  assert.equal($('#newNote').textContent, '写笔记');
  assert.equal($('#format button:nth-child(4)').textContent, '标题');
  $('#studioLanguage').click();
  assert.equal($('#format button:nth-child(4)').textContent, 'Title');
  assert.equal($('#draftStatus').textContent, 'Unsaved');
  assert.equal(w.document.documentElement.lang, 'en');
  assert.equal(run('GitHub.connected'), true);
  await run("openManager('live')");
  assert.equal($('.record-title strong').textContent, '主题');
  assert.equal($('.edit-info').textContent, 'Edit details');
  assert.equal(requests.length, 3);
});

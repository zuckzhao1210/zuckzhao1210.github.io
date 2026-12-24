'use strict';
const $ = (q) => document.querySelector(q);
const mobile = matchMedia('(max-width:1050px)');

const node = (tag, text, cls = '') => {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
};
let library = [],
  active,
  mode = 'all',
  urls = [],
  previewTimer;
function panels(which, show) {
  const isLib = which === 'library';
  $('#' + which).hidden = !show;
  $(isLib ? '#shelf' : '#options').setAttribute('aria-expanded', show);
  if (mobile.matches && show) panels(isLib ? 'meta' : 'library', false);
}
function layout() {
  panels('library', !mobile.matches);
  panels('meta', !mobile.matches);
}
mobile.onchange = layout;
$('#shelf').onclick = () => panels('library', $('#library').hidden);
$('#options').onclick = () => panels('meta', $('#meta').hidden);
$('#editor').addEventListener('click', (e) => {
  if (mobile.matches && !e.target.closest('#meta')) layout();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobile.matches && !$('dialog[open]')) layout();
});
layout();
function showTopics() {
  const choices = $('#topicChoices');
  const topics = new Set([...catalog.values()].map((p) => p.topic).filter(Boolean));
  for (const f of library) {
    if (f !== active && f.topic) topics.add(f.topic);
  }
  choices.replaceChildren();
  for (const topic of topics) {
    const option = node('button', topic);
    option.type = 'button';
    option.onclick = () => {
      changed();
      active.topic = topic;
      $('#topic').value = topic;
      fill();
    };
    choices.append(option);
  }
}
function fill() {
  const section = sectionFor(active, saved(active));
  $('#section').value = section;
  if (active.fresh) $('#filename').textContent = section === 'blog' ? '新博客' : '新笔记';
  $('#sectionName').textContent = section.toUpperCase();
  renderMedia(active, saved(active));
  $('#heading').textContent = active.title || active.defaultTitle;
  const topic = topicFor(active, saved(active));
  if (active.topic === undefined) $('#topic').value = topic;
  for (const button of $('#topicChoices').children)
    button.setAttribute('aria-pressed', button.textContent === topic);
  $('#topics').textContent = [topic, ...splitTags(active.tags).map((t) => '#' + t)]
    .filter(Boolean)
    .join('   ');
  $('#route').textContent = '/posts/' + slugify(active.slug || active.name) + '/';
  $('#date').textContent = saved(active)?.date || active.date || today;
  updateList();
}
async function openDoc(f, fromImport = false) {
  clearTimeout(previewTimer);
  active = f;
  if (!fromImport && mobile.matches) layout();
  $('#space').inert = true;
  await load(f);
  if (active !== f) return;
  $('#space').inert = busy;
  f.attachments ??= new Map();
  $('#filename').textContent = f.fresh ? (f.section === 'blog' ? '新博客' : '新笔记') : f.path;
  $('#draftBody').value = f.body || '';
  $('#draftStatus').textContent = f.dirty ? '未保存' : '';
  resetEditor();
  $('#preview').scrollTop = 0;
  $('#select').disabled = false;
  for (const k of ['title', 'tags', 'slug', 'description']) $('#' + k).value = f[k] || '';
  $('#topic').value = topicFor(f, saved(f));
  showTopics();
  $('#slug').readOnly = !!f.target;
  $('#existing').value = f.target || '';
  $('#issue').textContent = f.issue || '';
  const selectedIcon = harborIcons.resolve(f.icon ?? saved(f)?.icon);
  iconCategory(Object.hasOwn(harborIcons.items, selectedIcon) ? 'items' : 'heroes');
  if (!f.failed) renderMarkdown(f);
  renderPreview(f);
  fill();
}
function renderPreview(f) {
  const scroll = $('#preview').scrollTop;
  $('#assets').replaceChildren();
  $('#bodyCovers').replaceChildren();
  $('#total').textContent = f.assets.length;
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  $('article').innerHTML = f.html;
  for (const formula of document.querySelectorAll('article .tex-inline, article .tex-block')) {
    window.katex.render(formula.textContent, formula, {
      displayMode: formula.classList.contains('tex-block'),
      throwOnError: false,
      trust: false,
      maxSize: 20,
    });
  }
  const coverOptions = new Set();
  for (const slot of document.querySelectorAll('article [data-asset]')) {
    const a = f.assets[slot.dataset.asset];
    if (a.file) {
      if (a.kind) {
        const el = node(a.kind, '');
        const src = URL.createObjectURL(a.file);
        urls.push(src);
        if (a.kind === 'video') {
          el.controls = true;
          el.preload = 'metadata';
          el.src = src;
        } else {
          el.href = src;
          el.download = a.file.name;
          el.textContent = a.alt;
        }
        slot.replaceWith(el);
        $('#assets').append(node('p', a.file.name));
        continue;
      }
      const img = new Image();
      img.alt = a.alt;
      img.src = URL.createObjectURL(a.file);
      urls.push(img.src);
      if (!coverOptions.has(a.file)) {
        coverOptions.add(a.file);
        const button = node('button', '');
        button.setAttribute('aria-label', '设为封面 · ' + a.raw);
        button.append(img.cloneNode());
        button.onclick = () => {
          changed();
          f.cover = a.file;
          fill();
        };
        $('#bodyCovers').append(button);
      }
      slot.replaceWith(img);
    } else {
      slot.className = 'missing';
      slot.textContent = '[未载入资源 · ' + a.raw + ']';
    }
    $('#assets').append(node('p', (a.file ? '已匹配 · ' : '未载入 · ') + a.raw, a.file ? '' : 'missing'));
  }
  if (!f.assets.length) $('#assets').append(node('p', '无资源'));
  for (const a of document.querySelectorAll('article a[href^="http"]')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  decorateStory($('article'));
  $('#preview').scrollTop = scroll;
}
let catalog = new Map(),
  busy = false,
  loginAttempt = null,
  watch = 0;
const dialog = $('#review');
const urlFor = (post) => '../posts/' + encodeURIComponent(post.slug) + '/';
const saved = (f) => f && catalog.get(slugify(f.slug || f.name));
const jobs = 'https://github.com/zuckzhao1210/zuckzhao1210.github.io/actions/workflows/pages.yml';
function message(text, link, label = '查看部署 ↗') {
  const box = $('#status');
  box.hidden = !text;
  box.textContent = text;
  if (link) {
    const a = node('a', label);
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    box.append('  ', a);
  }
}
$('#status').onclick = (e) => {
  if (!e.target.closest('a')) message('');
};
function setCatalog(posts) {
  catalog = new Map(posts.map((p) => [p.slug, p]));
  showTopics();
  $('#existing').replaceChildren(
    new Option('按文章 ID 匹配', ''),
    ...posts.map((p) => new Option(p.title + ' · ' + p.slug, p.slug))
  );
  if (active?.target && !catalog.has(active.target)) {
    active.target = '';
    $('#slug').readOnly = false;
  }
  $('#existing').value = active?.target || '';
  $('#account').textContent = GitHub.connected ? '退出登录' : loginAttempt ? '取消登录' : 'GitHub 登录';
  $('#account').classList.toggle('active', GitHub.connected);
  if (active?.loaded) fill();
  else updateList();
}
function updateList() {
  const q = $('#find').value.trim().toLowerCase();
  $('#list').replaceChildren();
  const selected = library.filter((v) => v.checked);
  $('#publish').textContent = selected.length ? '发布 (' + selected.length + ')' : '发布';
  $('#publish').disabled = busy || (!selected.length && !active?.loaded);
  $('#select').setAttribute('aria-pressed', !!active?.checked);
  $('#select').textContent = active?.checked ? '取消勾选' : '勾选本文';
  const current = saved(active);
  $('#withdraw').hidden = $('#online').hidden = !current;
  if (current) $('#online').href = urlFor(current);
  for (const b of document.querySelectorAll('#filters button'))
    b.setAttribute('aria-pressed', b.dataset.state === mode);
  if (mode !== 'live')
    for (const f of library) {
      const old = saved(f);
      if ((mode === 'selected' && !f.checked) || (mode === 'draft' && old)) continue;
      if (![f.path, f.title, topicFor(f, old), f.tags].join(' ').toLowerCase().includes(q)) continue;
      const line = node('div', '', 'file');
      const choose = node('input', '');
      choose.type = 'checkbox';
      choose.checked = f.checked;
      const checkLabel = node('label', '勾选');
      checkLabel.append(choose);
      choose.setAttribute('aria-label', '选择 ' + (f.title || f.defaultTitle || f.path));
      choose.onchange = () => {
        f.checked = choose.checked;
        updateList();
      };
      const button = node('button', '');
      if (active === f) button.setAttribute('aria-current', 'true');
      button.append(node('strong', f.title || f.defaultTitle || f.name));
      const info = node('small', '');
      info.textContent = [
        sectionFor(f, old) === 'blog' ? 'Blog' : 'Notes',
        topicFor(f, old),
        old ? '更新' : '草稿',
      ]
        .filter(Boolean)
        .join(' · ');
      button.append(info);
      button.onclick = () => openDoc(f);
      line.append(checkLabel, button);
      $('#list').append(line);
    }
  if (mode === 'live' || mode === 'all')
    for (const post of catalog.values()) {
      if (![post.title, post.slug, post.topic, ...post.tags].join(' ').toLowerCase().includes(q)) continue;
      if (mode === 'all' && library.some((f) => saved(f) === post)) continue;
      const row = node('div', '', 'file remote');
      const link = node('a', '');
      link.href = urlFor(post);
      link.target = '_blank';
      link.rel = 'noopener';
      link.append(
        node('strong', post.title),
        node(
          'small',
          [post.date, post.section === 'blog' ? 'Blog' : 'Notes', post.topic, '已发布']
            .filter(Boolean)
            .join(' · ')
        )
      );
      const button = node('button', '编辑', 'remote-edit');
      button.onclick = () => editPublished(post);
      row.append(link, button);
      $('#list').append(row);
    }
  if (!$('#list').childElementCount)
    $('#list').append(node('p', mode === 'live' ? '暂无已发布文章' : '暂无文稿'));
}
function chooseFiles(files) {
  const allowed = files.filter((f) => !/(^|\/)\.(?:git|obsidian|trash)\//i.test(pathOf(f)));
  const docs = allowed.filter((f) => /\.(md|markdown)$/i.test(f.name));
  if (!docs.length) {
    message('未找到 Markdown 文件。');
    return;
  }
  const resources = new Map(
    allowed
      .filter(
        (i) => supported.test(i.name) || /\.(mp4|webm|pdf|zip|docx?|xlsx?|pptx?|csv|txt)$/i.test(i.name)
      )
      .map((i) => [pathOf(i), i])
  );
  const incoming = docs.map((file) => ({
    files: resources,
    file,
    name: file.name.replace(/\.[^.]+$/, ''),
    path: pathOf(file),
    checked: false,
  }));
  addDocuments(incoming);
  if (mobile.matches) panels('library', incoming.length > 1);
}
for (const [btn, input] of [
  ['#folder', '#directory'],
  ['#import', '#files'],
]) {
  $(btn).onclick = () => $(input).click();
  $(input).onchange = (e) => {
    if (e.target.files.length) chooseFiles([...e.target.files]);
    e.target.value = '';
  };
}
window.ondragover = (e) => {
  e.preventDefault();
  $('#editor').classList.add('over');
};
window.ondragleave = () => $('#editor').classList.remove('over');
window.ondrop = (e) => {
  e.preventDefault();
  $('#editor').classList.remove('over');
  if (busy || $('dialog[open]')) return;
  const files = [...e.dataTransfer.files];
  if (!files.length) return;
  if (files.some((f) => /\.(md|markdown)$/i.test(f.name))) chooseFiles(files);
  else files.forEach(insertFile);
};
for (const k of ['title', 'topic', 'tags', 'slug', 'section', 'description'])
  $('#' + k).oninput = (e) => {
    changed();
    active[k] = e.target.value.trim();
    if (k === 'section' && active.fresh)
      active.defaultTitle = active.section === 'blog' ? '未命名博客' : '未命名笔记';
    fill();
  };
$('#existing').onchange = (e) => {
  changed();
  if (!active.target) active.original = active.slug;
  active.target = e.target.value;
  active.slug = active.target || active.original;
  $('#slug').value = active.slug;
  $('#slug').readOnly = !!active.target;
  fill();
};
$('#find').oninput = updateList;
for (const b of document.querySelectorAll('#filters button'))
  b.onclick = () => {
    mode = b.dataset.state;
    updateList();
  };
$('#select').onclick = () => {
  active.checked = !active.checked;
  updateList();
};
async function login(callback) {
  if (loginAttempt) return;
  const attempt = new AbortController();
  loginAttempt = attempt;
  $('#account').textContent = '取消登录';
  message('正在等待 GitHub 授权…');
  try {
    const candidate = await authorize(attempt.signal);
    if (attempt.signal.aborted) return;
    const result = await GitHub.connect(candidate);
    if (attempt.signal.aborted) {
      GitHub.disconnect();
      return;
    }
    setCatalog(result.posts);
    message('已登录 · zuckzhao1210');
    callback?.();
  } catch (err) {
    if (attempt.signal.aborted) message('已取消登录。');
    else message(err.message, err.link, err.label);
  } finally {
    loginAttempt = null;
    $('#account').textContent = GitHub.connected ? '退出登录' : 'GitHub 登录';
  }
}
$('#account').onclick = () => {
  if (loginAttempt) {
    loginAttempt.abort();
    return;
  }
  if (!GitHub.connected) return login(null);
  GitHub.disconnect();
  setCatalog([...catalog.values()]);
  message('已退出登录。');
};
async function live() {
  const r = await fetch('../posts/index.json?v=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw Error('无法读取线上目录。');
  return r.json();
}
live()
  .then((data) => {
    if (!GitHub.connected) setCatalog(data.posts);
  })
  .catch((e) => {
    if (!GitHub.connected) message(e.message);
  });
async function monitor(head) {
  const id = ++watch;
  for (let i = 0; i < 48; i++) {
    if (id !== watch) return;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    if (id !== watch) return;
    try {
      const latest = await live();
      if (id !== watch) return;
      if (latest.commit === head) {
        message('已上线 · ' + head.slice(0, 7), jobs);
        return;
      }
      if (i % 3 === 0) {
        const run = await GitHub.state(head);
        if (run?.conclusion && run.conclusion !== 'success') {
          message('已提交，部署未成功 · ' + run.conclusion, run.html_url);
          return;
        }
      }
    } catch {
      message('已提交，正在复查部署状态…', jobs);
    }
  }
  message('已提交，暂未确认上线。', jobs);
}
async function submit(entries, remove, batch) {
  busy = true;
  watch++;
  $('#space').inert = true;
  $('header').inert = true;
  message('正在提交…');
  try {
    const result = await GitHub.publish(entries, remove, message);
    if (!remove) for (const f of batch) f.dirty = false;
    if (!active?.dirty) $('#draftStatus').textContent = '';
    for (const f of library) f.checked = false;
    mode = remove ? 'all' : 'live';
    $('#find').value = '';
    setCatalog(result.posts);
    message('已提交 · ' + result.head.slice(0, 7) + ' · 部署中', jobs);
    monitor(result.head);
  } catch (err) {
    message('未确认提交 · ' + err.message);
  } finally {
    busy = false;
    if (!GitHub.connected) setCatalog([...catalog.values()]);
    $('#space').inert = false;
    $('header').inert = false;
    updateList();
  }
}
let reviewId = 0;
async function review(removeId = '') {
  if (busy) return;
  if (!GitHub.connected) return login(() => review(removeId));
  const id = ++reviewId;
  const batch = library.filter((f) => f.checked);
  if (!batch.length && !removeId) batch.push(active);
  const verb = removeId ? '撤回' : '发布';
  const chosen = $('#chosen'),
    confirm = $('#confirm');
  const previews = [];
  dialog.returnValue = '';
  dialog.onclose = () => previews.forEach((url) => URL.revokeObjectURL(url));
  chosen.replaceChildren(node('p', '读取文稿…'));
  confirm.disabled = true;
  $('#confirmTitle').textContent = verb + '确认';
  confirm.textContent = '确认' + verb;
  dialog.showModal();
  try {
    if (!removeId) await Promise.all(batch.map(load));
    if (!dialog.open || id !== reviewId) return;
    if (!removeId) for (const f of batch) if (f.loaded) renderMarkdown(f);
    chosen.replaceChildren();
    if (removeId && !catalog.has(removeId)) throw Error('文章已不在仓库中。');
    if (!removeId && batch.some((f) => f.failed)) throw Error('存在读取失败的文件，请重新选择。');
    const entries = removeId ? [{ post: catalog.get(removeId) }] : batch.map((f) => prepare(f, saved(f)));
    const seen = new Set();
    for (const entry of entries) {
      const { post, assets, missing } = entry;
      const old = catalog.get(post.slug);
      if (seen.has(post.slug)) throw Error('本批文章 ID 重复，请分别设置不同的文章 ID。');
      seen.add(post.slug);
      const item = node('div', (removeId ? '撤回' : old ? '更新' : '新增') + ' · ' + post.title);
      item.append(
        node(
          'small',
          (post.section === 'blog' ? 'Blog' : 'Notes') + ' · /posts/' + post.slug + '/ · ' + post.date
        )
      );
      if (old && !removeId) item.append(node('small', '将替换《' + old.title + '》', 'error'));
      if (!removeId) {
        item.append(
          node(
            'small',
            [
              '主题 · ' + (post.topic || '未分类'),
              ...post.tags.map((t) => '#' + t),
              post.cover ? '含封面' : '',
              '正文资源 ' + (assets.size - Number(assets.has(post.cover))) + ' 个',
            ]
              .filter(Boolean)
              .join('   ')
          )
        );
        if (post.cover && !assets.has(post.cover)) {
          const previous = new Image();
          previous.alt = '保留原封面';
          previous.src = urlFor(post) + post.cover;
          item.append(previous);
        }
        for (const file of new Set(assets.values())) {
          if (!supported.test(file.name)) {
            item.append(node('small', file.name));
            continue;
          }
          const image = new Image();
          image.src = URL.createObjectURL(file);
          image.alt = file.name;
          previews.push(image.src);
          item.append(image);
        }
        if (missing.length)
          item.append(node('small', '以下资源未载入，将略过 · ' + missing.join('、'), 'error'));
      }
      chosen.append(item);
    }
    confirm.disabled = !entries.length;
    dialog.onclose = () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
      if (dialog.returnValue === 'ok') submit(entries, !!removeId, batch);
    };
  } catch (e) {
    chosen.append(node('p', e.message, 'error'));
  }
}
$('#publish').onclick = () => review();
$('#withdraw').onclick = () => review(saved(active).slug);
updateList();

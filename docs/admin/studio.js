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
  openPage = 1,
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
  if (GitHub.connected && e.key === 'Escape' && mobile.matches && !$('dialog[open]')) layout();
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
  if (active.fresh) $('#filename').textContent = section === 'blog' ? ui('新博客') : ui('新笔记');
  $('#sectionName').textContent = i18n.lang === 'zh' ? ui(section === 'blog' ? '博客' : '笔记') : section.toUpperCase();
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
function issueLabel(issue) {
  const missing = '未找到封面图片 · ';
  return issue?.startsWith(missing) ? ui(missing) + issue.slice(missing.length) : ui(issue) || '';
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
  $('#filename').textContent = f.fresh ? (f.section === 'blog' ? ui('新博客') : ui('新笔记')) : f.path;
  $('#draftBody').value = f.body || '';
  $('#draftStatus').textContent = f.dirty ? ui('未保存') : '';
  resetEditor();
  $('#preview').scrollTop = 0;
  $('#select').disabled = false;
  for (const k of ['title', 'tags', 'slug', 'description']) $('#' + k).value = f[k] || '';
  $('#topic').value = topicFor(f, saved(f));
  showTopics();
  $('#slug').readOnly = !!f.target;
  $('#issue').textContent = issueLabel(f.issue);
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
        button.setAttribute('aria-label', ui('设为封面 · ') + a.raw);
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
      slot.textContent = ui('[未载入资源 · ') + a.raw + ']';
    }
    $('#assets').append(node('p', (a.file ? ui('已匹配 · ') : ui('未载入 · ')) + a.raw, a.file ? '' : 'missing'));
  }
  if (!f.assets.length) $('#assets').append(node('p', ui('无资源')));
  for (const a of document.querySelectorAll('article a[href^="http"]')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  decorateStory($('article'));
  $('#preview').scrollTop = scroll;
}
let catalog = new Map(),
  busy = false,
  watch = 0;
const dialog = $('#review');
const urlFor = (post) => '../posts/' + encodeURIComponent(post.slug) + '/';
const saved = (f) => f && catalog.get(slugify(f.slug || f.name));
const jobs = 'https://github.com/zuckzhao1210/zuckzhao1210.github.io/actions/workflows/pages.yml';
function message(text, link, label = ui('查看部署 ↗')) {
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
  if (active?.target && !catalog.has(active.target)) {
    active.target = '';
    $('#slug').readOnly = false;
  }
  if (active?.loaded) fill();
  else updateList();
}
function documentStatus(f, old) {
  if (f.dirty) return ui('未保存');
  if (!old) return f.draftId ? ui('已保存') : '';
  if (f.icon != null && harborIcons.resolve(f.icon) !== harborIcons.resolve(old.icon)) return ui('图标待发布');
  if (
    topicFor(f, old) !== (old.topic || '') ||
    JSON.stringify(splitTags(f.tags)) !== JSON.stringify(splitTags(old.tags)) ||
    sectionFor(f, old) !== sectionFor(old) ||
    (f.description || '') !== (old.description || '') ||
    (f.title || f.defaultTitle) !== old.title
  ) return ui('信息待发布');
  return ui('已发布');
}
function updateList() {
  const q = $('#find').value.trim().toLowerCase();
  $('#list').replaceChildren();
  const selected = library.filter((v) => v.checked);
  $('#publish').textContent = selected.length ? ui('发布 (') + selected.length + ')' : saved(active) ? ui('更新') : ui('发布');
  $('#publish').disabled = busy || (!selected.length && !active?.loaded);
  $('#select').setAttribute('aria-pressed', !!active?.checked);
  $('#select').textContent = active?.checked ? ui('取消勾选') : ui('勾选本文');
  const current = saved(active);
  $('#pickTarget').textContent = active?.target && current ? ui('更新 · ') + current.title : ui('选择要更新的文章');
  $('#clearTarget').hidden = !active?.target;
  $('#trashCurrent').hidden = !active || isBlank(active);
  $('#filters [data-state="all"]').textContent = ui('编辑中 ') + library.filter((f) => !isBlank(f)).length;
  $('#filters [data-state="selected"]').textContent = ui('已选 ') + selected.length;
  $('#withdraw').hidden = $('#online').hidden = !current;
  if (current) $('#online').href = urlFor(current);
  for (const b of document.querySelectorAll('#filters button'))
    b.setAttribute('aria-pressed', b.dataset.state === mode);
  const matches = library.filter(
    (f) =>
      !isBlank(f) &&
      (mode !== 'selected' || f.checked) &&
      [f.path, f.title, topicFor(f, saved(f)), f.tags].join(' ').toLowerCase().includes(q)
  );
  openPage = paginate($('#openPager'), matches.length, openPage, 6, (p) => {
    openPage = p;
    updateList();
  });
  for (const f of matches.slice((openPage - 1) * 6, openPage * 6)) {
    const row = node('div', '', 'file');
    const choose = node('input', '');
    choose.type = 'checkbox';
    choose.checked = f.checked;
    choose.setAttribute('aria-label', ui('选择 ') + titleOf(f));
    choose.onchange = () => {
      f.checked = choose.checked;
      updateList();
    };
    const button = node('button', '');
    if (active === f) button.setAttribute('aria-current', 'true');
    const old = saved(f);
    button.append(
      node('strong', titleOf(f)),
      node(
        'small',
        [
          sectionFor(f, old) === 'blog' ? ui('博客') : ui('笔记'),
          topicFor(f, old),
          documentStatus(f, old),
        ]
          .filter(Boolean)
          .join(' · ')
      )
    );
    button.onclick = () => openDoc(f);
    const close = node('button', '×', 'close-file');
    close.setAttribute('aria-label', ui('关闭 ') + titleOf(f));
    close.onclick = () => closeDocument(f);
    row.append(choose, button, close);
    $('#list').append(row);
  }
  if (!matches.length)
    $('#list').append(
      node('p', q ? ui('没有匹配的文稿') : mode === 'selected' ? ui('尚未勾选文稿') : ui('没有打开的文稿'))
    );
}
function chooseFiles(files) {
  const allowed = files.filter((f) => !/(^|\/)\.(?:git|obsidian|trash)\//i.test(pathOf(f)));
  const docs = allowed.filter((f) => /\.(md|markdown)$/i.test(f.name));
  if (!docs.length) {
    message(ui('未找到 Markdown 文件。'));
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
  if (GitHub.connected) $('#editor').classList.add('over');
};
window.ondragleave = () => $('#editor').classList.remove('over');
window.ondrop = (e) => {
  e.preventDefault();
  $('#editor').classList.remove('over');
  if (!GitHub.connected || busy || $('dialog[open]')) return;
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
      active.defaultTitle = active.section === 'blog' ? ui('未命名博客') : ui('未命名笔记');
    fill();
  };
$('#pickTarget').onclick = () => openManager('live', true);
$('#clearTarget').onclick = () => setTarget('');
function setTarget(slug) {
  changed();
  if (!active.target) active.original = active.slug;
  active.target = slug;
  active.slug = active.target || active.original || active.slug;
  $('#slug').value = active.slug;
  $('#slug').readOnly = !!active.target;
  fill();
}
$('#find').oninput = () => {
  openPage = 1;
  updateList();
};
for (const b of document.querySelectorAll('#filters button'))
  b.onclick = () => {
    mode = b.dataset.state;
    openPage = 1;
    updateList();
  };
$('#select').onclick = () => {
  active.checked = !active.checked;
  updateList();
};
$('#account').onclick = () => {
  if (library.some((f) => f.dirty) && !confirm(ui('退出后未保存的修改将丢失。确认退出登录？'))) return;
  for (const f of library) f.dirty = false;
  studioSession.lock();
  location.reload();
};
async function live() {
  const r = await fetch('../posts/index.json?v=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw Error(ui('无法读取线上目录。'));
  return r.json();
}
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
        message(ui('已上线 · ') + head.slice(0, 7), jobs);
        return;
      }
      if (i % 3 === 0) {
        const run = await GitHub.state(head);
        if (run?.conclusion && run.conclusion !== 'success') {
          message(ui('已提交，部署未成功 · ') + run.conclusion, run.html_url);
          return;
        }
      }
    } catch {
      message(ui('已提交，正在复查部署状态…'), jobs);
    }
  }
  message(ui('已提交，暂未确认上线。'), jobs);
}
// Only a directly reopened post has a known HTML source. Never round-trip that HTML for a metadata edit.
function publicationEntry(f) {
  const old = saved(f);
  const entry = prepare(f, old);
  if (old && f.source?.post === old && f.source.body === f.body && f.cover === undefined) {
    entry.metadataOnly = true;
    entry.post = { ...old, ...entry.post };
    if (f.icon === '') delete entry.post.icon;
  }
  return entry;
}

function syncOpenPost(post) {
  const old = catalog.get(post.slug);
  for (const f of library) {
    if (!old || f.source?.post !== old || saved(f) !== old) continue;
    // Keep independently edited fields in the current document.
    for (const key of ['title', 'topic', 'tags', 'description', 'section', 'icon']) {
      const value = (p) => key === 'tags' ? splitTags(p.tags).join(', ') : p[key] || '';
      if (value(f) !== value(old) || value(old) === value(post)) continue;
      f[key] = value(post);
      if (active === f && key !== 'icon') $('#' + key).value = f[key];
    }
    f.source.post = post;
  }
}
async function submit(entries, remove, batch) {
  busy = true;
  watch++;
  $('#space').inert = true;
  $('header').inert = true;
  message(ui('正在提交…'));
  try {
    let backup = '';
    if (remove) {
      try {
        const copy = await publishedEntry(entries[0].post, true);
        await drafts.save(copy);
        backup = ui(' · 已备份到草稿箱');
      } catch (err) {
        if (!confirm(ui('未能备份已发布内容：') + err.message + ui('。仍要撤回线上文章吗？'))) {
          message(ui('已取消撤回'));
          return;
        }
      }
    }
    const result = await GitHub.publish(entries, remove, message);
    if (!remove && !batch.length) {
      syncOpenPost(entries[0].post);
    } else {
      if (!remove) batch.forEach((f, index) => {
        f.dirty = false;
        if (f.source) f.source = { post: entries[index].post, body: f.body };
      });
      if (!active?.dirty) $('#draftStatus').textContent = '';
      for (const f of library) f.checked = false;
      mode = 'all';
      openPage = 1;
      $('#find').value = '';
    }
    setCatalog(result.posts);
    message(ui('已提交 · ') + result.head.slice(0, 7) + ui(' · 部署中') + backup, jobs);
    monitor(result.head);
  } catch (err) {
    message(ui('未确认提交 · ') + err.message);
  } finally {
    busy = false;
    if (!GitHub.connected) studioSession.lock(ui('登录已过期，请重新登录。'));
    $('#space').inert = false;
    $('header').inert = false;
    updateList();
  }
}
let reviewId = 0;
async function review(removeId = '', info = null) {
  if (busy) return;
  if (!GitHub.connected) return studioSession.lock(ui('登录已过期，请重新登录。'));
  const id = ++reviewId;
  const batch = info ? [] : library.filter((f) => f.checked);
  if (!batch.length && !removeId && !info) batch.push(active);
  const verb = removeId ? '撤回' : info || (batch.length === 1 && saved(batch[0])) ? '更新' : '发布';
  const chosen = $('#chosen'),
    confirm = $('#confirm');
  const previews = [];
  dialog.returnValue = '';
  dialog.onclose = () => previews.forEach((url) => URL.revokeObjectURL(url));
  chosen.replaceChildren(node('p', ui('读取文稿…')));
  confirm.disabled = true;
  $('#confirmTitle').textContent = ui(verb + '确认');
  confirm.textContent = ui('确认' + verb);
  dialog.showModal();
  try {
    if (!removeId) await Promise.all(batch.map(load));
    if (!dialog.open || id !== reviewId) return;
    if (!removeId) for (const f of batch) if (f.loaded) renderMarkdown(f);
    chosen.replaceChildren();
    if (removeId && !catalog.has(removeId)) throw Error(ui('文章已不在仓库中。'));
    if (!removeId && batch.some((f) => f.failed)) throw Error(ui('存在读取失败的文件，请重新选择。'));
    const entries = removeId ? [{ post: catalog.get(removeId) }]
      : info ? [{ post: info, metadataOnly: true }]
      : batch.map(publicationEntry);
    const seen = new Set();
    for (const entry of entries) {
      const { post, assets = new Map(), missing = [], metadataOnly } = entry;
      const old = catalog.get(post.slug);
      if (seen.has(post.slug)) throw Error(ui('本批文章 ID 重复，请分别设置不同的文章 ID。'));
      seen.add(post.slug);
      const item = node('div', (removeId ? ui('撤回') : old ? ui('更新') : ui('新增')) + ' · ' + post.title);
      item.append(
        node(
          'small',
          (post.section === 'blog' ? ui('博客') : ui('笔记')) + ' · /posts/' + post.slug + '/ · ' + post.date
        )
      );
      if (removeId) item.append(node('small', ui('撤回前将备份到本机草稿箱，确认后从线上移除。')));
      if (metadataOnly) {
        item.append(node('small', ui('仅更新文章信息 · 保留正文、封面和附件')));
        if (old.description !== post.description) item.append(node('small', ui('摘要 · ') + (post.description || ui('自动摘取正文'))));
      } else if (old && !removeId) item.append(node('small', ui('将替换《') + old.title + '》', 'error'));
      if (!removeId) {
        item.append(
          node(
            'small',
            [
              ui('主题 · ') + (post.topic || ui('未分类')),
              ...post.tags.map((t) => '#' + t),
              old?.tags?.length && !post.tags.length ? ui('清空标签') : '',
              post.cover ? ui('含封面') : '',
              metadataOnly ? '' : ui('正文资源 ') + (assets.size - Number(assets.has(post.cover))) + ui(' 个'),
            ]
              .filter(Boolean)
              .join('   ')
          )
        );
        const icon = harborIcons.resolve(post.icon);
        if (icon) {
          const image = new Image(32, 32);
          image.alt = '';
          image.src = '../' + harborIcons.path(icon);
          const label = node('small', ui('文章图标 · ') + ui(harborIcons.names[icon]), 'review-icon');
          label.prepend(image);
          item.append(label);
        } else if (old?.icon) item.append(node('small', ui('文章图标 · 恢复默认')));
        if (!metadataOnly && post.cover && !assets.has(post.cover)) {
          const previous = new Image();
          previous.alt = ui('保留原封面');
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
          item.append(node('small', ui('以下资源未载入，将略过 · ') + missing.join('、'), 'error'));
      }
      chosen.append(item);
    }
    confirm.disabled = !entries.length;
    dialog.onclose = () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
      if (dialog.returnValue !== 'ok') return;
      if (info) {
        $('#postInfo').close();
        manager.close();
      }
      submit(entries, !!removeId, batch);
    };
  } catch (e) {
    chosen.append(node('p', e.message, 'error'));
  }
}
$('#publish').onclick = () => review();
$('#withdraw').onclick = () => review(saved(active).slug);

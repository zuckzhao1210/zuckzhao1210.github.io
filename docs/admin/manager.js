'use strict';
const manager = $('#manager');
const folderNames = { draft: '草稿箱', live: '已发布', trash: '回收站' };
const views = Object.fromEntries(
  Object.keys(folderNames).map((key) => [key, { page: 1, query: '', kind: '', subject: '', order: 'new' }])
);
let folder = 'draft',
  localRecords = [],
  listing = 0;
function isBlank(f) {
  return f.fresh && !f.dirty && !f.checked && !f.draftId && !saved(f);
}
const titleOf = (f) => f.title || f.defaultTitle || f.name;
function paginate(nav, total, page, size, select) {
  const pages = Math.max(1, Math.ceil(total / size));
  page = Math.max(1, Math.min(pages, page));
  nav.replaceChildren();
  nav.hidden = nav.id === 'openPager' && pages === 1;
  const prev = node('button', ui('上一页')),
    next = node('button', ui('下一页'));
  prev.disabled = page === 1;
  next.disabled = page === pages;
  prev.onclick = () => select(page - 1);
  next.onclick = () => select(page + 1);
  if (nav.id === 'recordPager') nav.append(node('span', total + ui(' 篇')));
  nav.append(prev, node('span', page + ' / ' + pages), next);
  return page;
}
function closeDocument(f, trashed = false) {
  if (!trashed && f.dirty && !confirm(ui('放弃《') + titleOf(f) + ui('》未保存的修改并关闭？'))) return;
  library = library.filter((doc) => doc !== f);
  if (f !== active) {
    updateList();
    return;
  }
  active = null;
  mode = 'all';
  $('#find').value = '';
  openPage = 1;
  if (library.length) return openDoc(library[0]);
  return compose('blog');
}
function reportError(error) {
  if (manager.open) $('#managerStatus').textContent = error.message;
  else message(error.message);
}
async function trashDocument(f, id = f?.draftId) {
  const title = f ? titleOf(f) : localRecords.find((row) => row.id === id)?.title;
  if (!confirm(ui('将《') + title + ui('》移到本机回收站？不会影响线上文章或原始文件。'))) return;
  if (f) {
    await load(f);
    if (!f.loaded) throw Error(f.issue);
    const version = f.version;
    f.draftId ??= crypto.randomUUID();
    if (f.dirty || !id || !(await drafts.get(id))) await drafts.save(snapshot(f), true);
    else await drafts.trash(id);
    if (version === f.version) await closeDocument(f, true);
    else f.draftId = crypto.randomUUID();
  } else await drafts.trash(id);
  if (manager.open) await refreshRecords(ui('已移入回收站'));
  else message(ui('已移入本机回收站'));
}
$('#trashCurrent').onclick = () => trashDocument(active).catch(reportError);
function openManager(key, pick = false) {
  if (!GitHub.connected) return;
  folder = key;
  $('#folders').hidden = pick;
  $('#managerTitle span').textContent = pick ? ui('选择要更新的文章') : ui('文稿管理');
  if (!manager.open) manager.showModal();
  return refreshRecords();
}
$('#drafts').onclick = () => openManager('draft');
$('#closeManager').onclick = () => manager.close();
$('#exportDrafts').onclick = async () => {
  try {
    const bundle = await drafts.exportAll();
    if (!bundle.records.length) {
      $('#managerStatus').textContent = ui('没有可导出的本地草稿');
      return;
    }
    const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
    const a = node('a', '');
    a.href = URL.createObjectURL(blob);
    a.download = 'bilgewater-drafts-' + today + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $('#managerStatus').textContent = ui('已导出 ') + bundle.records.length + ui(' 篇草稿备份');
  } catch (err) {
    $('#managerStatus').textContent = ui('导出失败 · ') + err.message;
  }
};
$('#importDrafts').onclick = () => {
  const input = $('#importDraftsFile');
  input.value = '';
  input.click();
};
$('#importDraftsFile').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const { imported } = await drafts.importAll(payload);
    await refreshRecords(ui('已导入 ') + imported + ui(' 篇草稿'));
  } catch (err) {
    $('#managerStatus').textContent = ui('导入失败 · ') + err.message;
  }
};
manager.onclose = () => listing++;
for (const b of $('#folders').children) b.onclick = () => openManager(b.dataset.folder);
for (const key of ['query', 'kind', 'subject', 'order']) {
  $('#' + key).oninput = (e) => {
    const view = views[folder];
    view[key] = e.target.value;
    view.page = 1;
    drawRecords();
  };
}
function rowsFor(key) {
  if (key === 'live') return [...catalog.values()];
  return localRecords.filter((row) => Boolean(row.deletedAt) === (key === 'trash'));
}
async function refreshRecords(notice = '') {
  const epoch = ++listing;
  $('#records').replaceChildren();
  $('#recordPager').replaceChildren();
  $('#managerStatus').textContent = ui('读取中…');
  let rows = [];
  try {
    rows = await drafts.list();
  } catch (err) {
    notice = ui('本地草稿读取失败 · ') + err.message;
  }
  if (epoch !== listing || !manager.open) return;
  localRecords = rows;
  $('#managerStatus').textContent = notice;
  for (const b of $('#folders').children) {
    const key = b.dataset.folder;
    b.setAttribute('aria-pressed', key === folder);
    b.textContent = ui(folderNames[key]) + ' ' + rowsFor(key).length;
  }
  const subjects = [
    ...new Set(
      rowsFor(folder)
        .map((p) => p.topic)
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b, i18n.lang));
  $('#subject').replaceChildren(
    new Option(ui('全部主题'), ''),
    new Option(ui('未分类'), '-'),
    ...subjects.map((s) => new Option(s, 'topic:' + s))
  );
  const view = views[folder];
  for (const key of ['query', 'kind', 'subject', 'order']) {
    $('#' + key).value = view[key];
    if (key === 'subject' && !$('#subject').value) view.subject = '';
  }
  drawRecords();
}
const timestamp = (row) => row.deletedAt || row.updated || Date.parse(row.date) || 0;
function drawRecords() {
  const view = views[folder];
  const q = view.query.trim().toLowerCase();
  const rows = rowsFor(folder).filter(
    (row) =>
      (!view.kind || view.kind === sectionFor(row)) &&
      (!view.subject || (row.topic ? 'topic:' + row.topic : '-') === view.subject) &&
      [row.title, row.slug, row.topic, ...splitTags(row.tags)].join(' ').toLowerCase().includes(q)
  );
  rows.sort((a, b) =>
    view.order === 'title'
      ? a.title.localeCompare(b.title, i18n.lang)
      : (timestamp(b) - timestamp(a)) * (view.order === 'old' ? -1 : 1) ||
        a.title.localeCompare(b.title, i18n.lang)
  );
  const list = $('#records');
  list.replaceChildren();
  list.scrollTop = 0;
  const size = 8;
  view.page = paginate($('#recordPager'), rows.length, view.page, size, (p) => {
    view.page = p;
    drawRecords();
  });
  for (const row of rows.slice((view.page - 1) * size, view.page * size)) list.append(recordRow(row));
  if (!rows.length)
    list.append(
      node('p', rowsFor(folder).length ? ui('没有匹配的文稿') : ui(folderNames[folder]) + ui('暂无文稿'), 'empty-folder')
    );
}
function recordRow(record) {
  const { id, title, topic, slug } = record;
  const row = node('div', '', 'document-row');
  const summary = node('div', '', 'record-title');
  const current = id && library.find((f) => f.draftId === id);
  const stamp =
    folder === 'live'
      ? record.date
      : new Date(timestamp(record)).toLocaleString(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'short' });
  const extra =
    folder === 'draft' && (current?.dirty ? ui('有未保存修改') : catalog.has(slug) ? ui('有线上版本') : '');
  summary.append(
    node('strong', title),
    node(
      'small',
      [sectionFor(record) === 'blog' ? ui('博客') : ui('笔记'), topic || ui('未分类'), stamp, extra, ui(record.issue)]
        .filter(Boolean)
        .join(' · ')
    )
  );
  if (folder === 'live') {
    const details = [ui(harborIcons.names[harborIcons.resolve(record.icon)]), ...splitTags(record.tags).map(t => '#' + t)];
    if (details.some(Boolean)) summary.append(node('small', details.filter(Boolean).join(' · ')));
  }
  if (slug) summary.append(node('small', '/posts/' + slug + '/', 'record-path'));
  const tools = node('div', '', 'record-actions');
  const action = (label, fn, cls = '') => {
    const b = node('button', label, cls);
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (err) {
        reportError(err);
      } finally {
        b.disabled = false;
      }
    };
    tools.append(b);
  };
  if ($('#folders').hidden) {
    action(ui('选用'), () => {
      manager.close();
      setTarget(slug);
    });
  } else if (folder === 'trash') {
    action(ui('恢复'), async () => {
      await drafts.restore(id);
      await refreshRecords(ui('已恢复到草稿箱'));
    });
    action(
      ui('彻底删除'),
      async () => {
        if (!confirm(ui('永久删除《') + title + ui('》及其本地历史和附件？此操作无法撤销。'))) return;
        await drafts.purge(id);
        await refreshRecords(ui('已彻底删除'));
      },
      'danger'
    );
  } else if (folder === 'live') {
    const visit = node('a', ui('查看'));
    visit.href = urlFor(record);
    visit.target = '_blank';
    visit.rel = 'noopener';
    tools.append(visit);
    action(ui('编辑'), async () => {
      const existing = library.find((f) => f.target === slug && f.loaded);
      const entry = existing || (await publishedEntry(record));
      if (!manager.open || !GitHub.connected) return;
      manager.close();
      if (existing) await openDoc(existing);
      else {
        await addDocuments([entry]);
        message(ui('已从发布内容还原 Markdown，请核对排版。'));
      }
    });
    action(ui('修改信息'), () => editPostInfo(record), 'edit-info');
    action(
      ui('撤回'),
      () => {
        manager.close();
        return review(slug);
      },
      'danger'
    );
  } else {
    action(ui('编辑'), async () => {
      const entry = current || (await drafts.get(id))?.entry;
      if (!entry) throw Error(ui('找不到本地草稿'));
      manager.close();
      if (current) await openDoc(current);
      else await addDocuments([entry]);
    });
    if (record.versions) action(ui('历史'), () => showHistory(record));
    action(ui('删除'), () => trashDocument(current, id), 'danger');
  }
  row.append(summary, tools);
  return row;
}
function editPostInfo(post) {
  const info = $('#postInfo');
  $('#infoTitle').value = post.title;
  $('#infoSection').value = sectionFor(post);
  $('#infoTopic').value = post.topic || '';
  $('#infoTags').value = splitTags(post.tags).join(', ');
  $('#infoDescription').value = post.description || '';
  const choices = $('#infoTopics');
  choices.replaceChildren();
  const selectTopic = () => {
    for (const b of choices.children)
      b.setAttribute('aria-pressed', b.textContent === $('#infoTopic').value.trim());
  };
  for (const topic of new Set([...catalog.values()].map(p => p.topic).filter(Boolean))) {
    const b = node('button', topic);
    b.onclick = () => {
      $('#infoTopic').value = topic;
      selectTopic();
    };
    choices.append(b);
  }
  $('#infoTopic').oninput = selectTopic;
  selectTopic();

  const icons = $('#infoIcons');
  let icon = post.icon;
  function selectIcon(key) {
    icon = key;
    const id = harborIcons.resolve(icon);
    $('#infoIconName').textContent = ui(harborIcons.names[id]) || ui('默认');
    for (const b of icons.children) b.setAttribute('aria-pressed', b.dataset.key === id);
  }
  icons.replaceChildren();
  for (const [key, label] of Object.entries(harborIcons.names)) {
    const b = iconButton(key, label);
    b.onclick = () => selectIcon(harborIcons.resolve(icon) === key ? '' : key);
    icons.append(b);
  }
  selectIcon(icon);
  $('#infoCancel').onclick = () => info.close();
  $('#infoReview').onclick = () => {
    const updated = {
      ...post,
      title: $('#infoTitle').value.trim() || post.title,
      section: $('#infoSection').value,
      topic: $('#infoTopic').value.trim(),
      tags: splitTags($('#infoTags').value),
      description: $('#infoDescription').value.trim(),
    };
    if (icon) updated.icon = icon;
    else delete updated.icon;
    return review('', updated);
  };
  info.showModal();
}
async function showHistory(record) {
  const versions = $('#versions');
  const savedRecord = await drafts.get(record.id);
  if (!manager.open || !savedRecord) return;
  $('#versionTitle').textContent = ui('历史版本 · ') + record.title;
  const list = $('#versionList');
  list.replaceChildren();
  for (const previous of savedRecord.history || []) {
    const restore = node('button', ui('恢复副本 · ') + new Date(previous.updated).toLocaleString());
    restore.onclick = () => {
      versions.close();
      manager.close();
      addDocuments([{ ...previous.entry, draftId: crypto.randomUUID() }]).then(changed);
    };
    list.append(restore);
  }
  versions.showModal();
}

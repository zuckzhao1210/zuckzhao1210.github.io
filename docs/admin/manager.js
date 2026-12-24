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
  const prev = node('button', '上一页'),
    next = node('button', '下一页');
  prev.disabled = page === 1;
  next.disabled = page === pages;
  prev.onclick = () => select(page - 1);
  next.onclick = () => select(page + 1);
  if (nav.id === 'recordPager') nav.append(node('span', total + ' 篇'));
  nav.append(prev, node('span', page + ' / ' + pages), next);
  return page;
}
function closeDocument(f, trashed = false) {
  if (!trashed && f.dirty && !confirm('放弃《' + titleOf(f) + '》未保存的修改并关闭？')) return;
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
  if (!confirm('将《' + title + '》移到本机回收站？不会影响线上文章或原始文件。')) return;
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
  if (manager.open) await refreshRecords('已移入回收站');
  else message('已移入本机回收站');
}
$('#trashCurrent').onclick = () => trashDocument(active).catch(reportError);
function openManager(key, pick = false) {
  if (!GitHub.connected) return;
  folder = key;
  $('#folders').hidden = pick;
  $('#managerTitle span').textContent = pick ? '选择要更新的文章' : '文稿管理';
  if (!manager.open) manager.showModal();
  return refreshRecords();
}
$('#drafts').onclick = () => openManager('draft');
$('#closeManager').onclick = () => manager.close();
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
  $('#managerStatus').textContent = '读取中…';
  let rows = [];
  try {
    rows = await drafts.list();
  } catch (err) {
    notice = '本地草稿读取失败 · ' + err.message;
  }
  if (epoch !== listing || !manager.open) return;
  localRecords = rows;
  $('#managerStatus').textContent = notice;
  for (const b of $('#folders').children) {
    const key = b.dataset.folder;
    b.setAttribute('aria-pressed', key === folder);
    b.textContent = folderNames[key] + ' ' + rowsFor(key).length;
  }
  const subjects = [
    ...new Set(
      rowsFor(folder)
        .map((p) => p.topic)
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b, 'zh'));
  $('#subject').replaceChildren(
    new Option('全部主题', ''),
    new Option('未分类', '-'),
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
      ? a.title.localeCompare(b.title, 'zh')
      : (timestamp(b) - timestamp(a)) * (view.order === 'old' ? -1 : 1) ||
        a.title.localeCompare(b.title, 'zh')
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
      node('p', rowsFor(folder).length ? '没有匹配的文稿' : folderNames[folder] + '暂无文稿', 'empty-folder')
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
      : new Date(timestamp(record)).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' });
  const extra =
    folder === 'draft' && (current?.dirty ? '有未保存修改' : catalog.has(slug) ? '有线上版本' : '');
  summary.append(
    node('strong', title),
    node(
      'small',
      [sectionFor(record) === 'blog' ? '博客' : '笔记', topic || '未分类', stamp, extra, record.issue]
        .filter(Boolean)
        .join(' · ')
    )
  );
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
    action('选用', () => {
      manager.close();
      setTarget(slug);
    });
  } else if (folder === 'trash') {
    action('恢复', async () => {
      await drafts.restore(id);
      await refreshRecords('已恢复到草稿箱');
    });
    action(
      '彻底删除',
      async () => {
        if (!confirm('永久删除《' + title + '》及其本地历史和附件？此操作无法撤销。')) return;
        await drafts.purge(id);
        await refreshRecords('已彻底删除');
      },
      'danger'
    );
  } else if (folder === 'live') {
    const visit = node('a', '查看');
    visit.href = urlFor(record);
    visit.target = '_blank';
    visit.rel = 'noopener';
    tools.append(visit);
    action('编辑', async () => {
      const existing = library.find((f) => f.target === slug && f.loaded);
      const entry = existing || (await publishedEntry(record));
      if (!manager.open || !GitHub.connected) return;
      manager.close();
      if (existing) await openDoc(existing);
      else {
        await addDocuments([entry]);
        message('已从发布内容还原 Markdown，请核对排版。');
      }
    });
    action(
      '撤回',
      () => {
        manager.close();
        return review(slug);
      },
      'danger'
    );
  } else {
    action('编辑', async () => {
      const entry = current || (await drafts.get(id))?.entry;
      if (!entry) throw Error('找不到本地草稿');
      manager.close();
      if (current) await openDoc(current);
      else await addDocuments([entry]);
    });
    if (record.versions) action('历史', () => showHistory(record));
    action('删除', () => trashDocument(current, id), 'danger');
  }
  row.append(summary, tools);
  return row;
}
async function showHistory(record) {
  const versions = $('#versions');
  const savedRecord = await drafts.get(record.id);
  if (!manager.open || !savedRecord) return;
  $('#versionTitle').textContent = '历史版本 · ' + record.title;
  const list = $('#versionList');
  list.replaceChildren();
  for (const previous of savedRecord.history || []) {
    const restore = node('button', '恢复副本 · ' + new Date(previous.updated).toLocaleString());
    restore.onclick = () => {
      versions.close();
      manager.close();
      addDocuments([{ ...previous.entry, draftId: crypto.randomUUID() }]).then(changed);
    };
    list.append(restore);
  }
  versions.showModal();
}

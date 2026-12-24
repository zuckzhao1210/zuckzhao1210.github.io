'use strict';
const writer = $('#writer');
const bodyInput = $('#draftBody');
const iconNames = ['星球', '闪电', '火焰', '花朵', '眼睛', '耳机'];

function showImage(img, source) {
  if (img.mediaSource === source) return;
  if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
  img.mediaSource = source;
  img.hidden = !source;
  if (source) img.src = typeof source === 'string' ? source : URL.createObjectURL(source);
  else img.removeAttribute('src');
}
function coverSource(file, previous) {
  if (file !== undefined) return file;
  return previous?.cover ? urlFor(previous) + previous.cover : null;
}
function renderMedia(f, previous) {
  const icon = f.icon ?? previous?.icon;
  const cover = coverSource(f.cover, previous);
  showImage($('#previewIcon'), storyIcons.includes(icon) ? '../media/' + icon + '.svg' : null);
  showImage($('#previewCover'), cover);
  showImage($('#coverThumb'), cover);
  $('#pickCover span').textContent = cover ? '更换封面' : '＋ 选择封面';
  $('#clearCover').hidden = !cover;
  for (const b of $('#iconChoices').children) b.setAttribute('aria-pressed', b.dataset.icon === icon);
  $('#summary').hidden = !f.description;
  $('#summary').textContent = f.description || '';
}
for (const [i, icon] of storyIcons.entries()) {
  const b = node('button', '');
  b.dataset.icon = icon;
  b.setAttribute('aria-label', iconNames[i]);
  const img = new Image();
  img.src = '../media/' + icon + '.svg';
  img.alt = '';
  b.append(img);
  b.onclick = () => {
    active.icon = b.getAttribute('aria-pressed') === 'true' ? '' : icon;
    fill();
  };
  $('#iconChoices').append(b);
}
function pickImage(button, input, onSelect) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    for (const file of files) {
      if (supported.test(file.name)) onSelect(file);
      else if (writer.open) $('#draftStatus').textContent = '不支持的图片格式';
      else message('不支持的图片格式');
    }
  };
}
pickImage('#pickCover', '#coverFile', (file) => {
  active.cover = file;
  fill();
});
$('#clearCover').onclick = () => {
  active.cover = null;
  fill();
};

function entryFrom(draft, title, body, cover, attachments) {
  const name = draft.name;
  const meta = {
    title: title.trim() || '未命名博客',
    section: sectionFor(draft, saved(draft)),
    slug: draft.slug || name,
    topic: topicFor(draft, saved(draft)),
    tags: splitTags(draft.tags),
    description: draft.description || undefined,
    date: draft.date || today,
    icon: draft.icon ?? saved(draft)?.icon,
  };
  const text = '---\n' + jsyaml.dump(meta) + '---\n' + body;
  const file = new File([text], name + '.md', { type: 'text/markdown' });
  return {
    file,
    name,
    path: draft.path || file.name,
    cover,
    attachments,
    icon: meta.icon,
    draftId: draft.draftId,
    checked: draft.checked ?? false,
    target: draft.target,
    original: draft.original,
  };
}
function previewEntry(entry, previous) {
  const index = library.indexOf(previous);
  if (index >= 0) library[index] = entry;
  else library.unshift(entry);
  mode = 'all';
  $('#find').value = '';
  $('#source').textContent = '本地文稿 · ' + library.length + ' 篇';
  openDoc(entry);
}
async function saveLocal(entry) {
  const status = writer.open ? (text) => ($('#draftStatus').textContent = text) : message;
  try {
    await drafts.save(entry);
    status('已保存到本地草稿');
  } catch (e) {
    status('草稿保存失败 · ' + e.message);
  }
}
$('#meta .save-local').onclick = () => {
  active.draftId ??= crypto.randomUUID();
  saveLocal(entryFrom(active, active.title, active.body, active.cover, active.attachments));
};
$('#drafts').onclick = async () => {
  const dialog = $('#draftList');
  const list = $('#savedDrafts');
  list.replaceChildren();
  try {
    const savedEntries = await drafts.list();
    if (!savedEntries.length) list.append(node('p', '暂无本地草稿'));
    for (const { title, entry, updated, id } of savedEntries.sort((a, b) => b.updated - a.updated)) {
      const row = node('div', '');
      const read = node('button', title);
      read.append(node('small', new Date(updated).toLocaleString()));
      read.onclick = () => {
        dialog.close();
        previewEntry(
          entry,
          library.find((item) => item.draftId === id)
        );
      };
      const remove = node('button', '删除');
      remove.onclick = async () => {
        if (!confirm('删除本地草稿《' + title + '》？')) return;
        try {
          await drafts.remove(id);
          row.remove();
        } catch (e) {
          list.append(node('p', '删除失败 · ' + e.message));
        }
      };
      row.append(read, remove);
      list.append(row);
    }
  } catch (e) {
    list.append(node('p', '草稿读取失败 · ' + e.message));
  }
  dialog.showModal();
};

function compose(previous) {
  const draft = previous || { name: 'blog-' + Date.now(), section: 'blog' };
  draft.draftId ??= crypto.randomUUID();
  const attachments = new Map(draft.attachments);
  let cover = draft.cover;
  $('#writerTitle').textContent = previous ? '编辑正文' : '写博客';
  $('#draftTitle').value = draft.title || '';
  bodyInput.value = draft.body || '';
  $('#emoji').hidden = true;
  $('#draftStatus').textContent = '';
  countWords();
  function showCover(file) {
    cover = file;
    const source = coverSource(cover, saved(draft));
    showImage($('#writerCover img'), source);
    $('#writerCover span').textContent = source ? '更换封面' : '＋ 添加封面';
    $('#removeDraftCover').hidden = !source;
  }
  showCover(cover);
  pickImage('#writerCover', '#writerFile', showCover);
  $('#removeDraftCover').onclick = () => showCover(null);
  function insert(file) {
    const key = 'photo-' + crypto.randomUUID() + '.' + file.name.split('.').pop().toLowerCase();
    attachments.set(key, file);
    insertText('![图片](' + key + ')\n\n', '', '', true);
  }
  pickImage('#imageTool', '#insertImage', insert);
  bodyInput.onpaste = (e) => {
    const pictures = [...e.clipboardData.files].filter((f) => supported.test(f.name));
    if (pictures.length) {
      e.preventDefault();
      pictures.forEach(insert);
    }
  };
  const entry = () => entryFrom(draft, $('#draftTitle').value, bodyInput.value, cover, attachments);
  $('#writer .save-local').onclick = () => saveLocal(entry());
  $('#downloadDraft').onclick = () => {
    const file = entry().file;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  writer.returnValue = '';
  writer.onclose = () => {
    showImage($('#writerCover img'), null);
    if (writer.returnValue === 'preview') previewEntry(entry(), previous);
  };
  writer.showModal();
}
$('#cancelDraft').onclick = () => writer.close('cancel');
$('#write').onclick = $('#newBlog').onclick = () => compose();
$('#edit').onclick = () => compose(active);

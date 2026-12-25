'use strict';

const bodyInput = $('#draftBody');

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
  const icon = harborIcons.resolve(f.icon ?? previous?.icon);
  const cover = coverSource(f.cover, previous);
  showImage($('#previewIcon'), icon ? '../' + harborIcons.path(icon) : null);
  $('#iconName').textContent = ui(harborIcons.names[icon]) || '';
  showImage($('#previewCover'), cover);
  showImage($('#coverThumb'), cover);
  $('#pickCover span').textContent = cover ? ui('更换封面') : ui('＋ 选择封面');
  $('#clearCover').hidden = !cover;
  for (const b of $('#iconChoices').children) b.setAttribute('aria-pressed', b.dataset.key === icon);
  $('#summary').hidden = !f.description;
  $('#summary').textContent = f.description || '';
}
function iconCategory(category) {
  for (const tab of $('#iconTabs').children)
    tab.setAttribute('aria-pressed', tab.dataset.category === category);
  for (const button of $('#iconChoices').children)
    button.hidden = !Object.hasOwn(harborIcons[category], button.dataset.key);
}
for (const tab of $('#iconTabs').children) tab.onclick = () => iconCategory(tab.dataset.category);
function iconButton(icon, label) {
  const b = node('button', '');
  b.dataset.key = icon;
  b.setAttribute('aria-label', ui(label));
  const img = new Image();
  img.src = '../' + harborIcons.path(icon);
  img.alt = '';
  b.append(img);
  return b;
}
for (const [icon, label] of Object.entries(harborIcons.names)) {
  const b = iconButton(icon, label);
  b.onclick = () => {
    changed();
    active.icon = b.getAttribute('aria-pressed') === 'true' ? '' : icon;
    fill();
  };
  $('#iconChoices').append(b);
}
iconCategory('heroes');
function pickImage(button, input, onSelect) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    for (const file of files) {
      if (supported.test(file.name)) onSelect(file);
      else message(ui('不支持的图片格式'));
    }
  };
}
pickImage('#pickCover', '#coverFile', (file) => {
  changed();
  active.cover = file;
  fill();
  const target = active;
  if (typeof optimizeImage === 'function') {
    optimizeImage(file).then((next) => {
      if (next !== file && target.cover === file) {
        target.cover = next;
        if (active === target) fill();
      }
    });
  }
});
$('#clearCover').onclick = () => {
  changed();
  active.cover = null;
  fill();
};

function entryFrom(draft, title, body, cover, attachments) {
  const name = draft.name;
  const meta = {
    title: title.trim() || draft.defaultTitle || ui('未命名文章'),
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
    files: draft.files,
    checked: draft.checked ?? false,
    target: draft.target,
    original: draft.original,
  };
}

let autosaveTimer;
function scheduleAutosave(f) {
  clearTimeout(autosaveTimer);
  if (!f || !f.loaded || typeof drafts === 'undefined') return;
  const version = f.version;
  autosaveTimer = setTimeout(async () => {
    if (!f.loaded || !f.dirty || f.version !== version) return;
    if (typeof isBlank === 'function' && isBlank(f)) return;
    f.draftId ??= crypto.randomUUID();
    try {
      await drafts.save(snapshot(f), false, { auto: true });
      if (f.version === version) {
        f.autoSaved = true;
        if (active === f) $('#draftStatus').textContent = ui('已自动保存');
      }
    } catch {
      // Keep manual save state if autosave fails.
    }
  }, 3000);
}
function changed() {
  const firstChange = !active.dirty;
  active.dirty = true;
  active.autoSaved = false;
  if (firstChange) updateList();
  active.version = (active.version || 0) + 1;
  $('#draftStatus').textContent = ui('未保存');
  scheduleAutosave(active);
}
window.addEventListener('beforeunload', (event) => {
  if (library.some((f) => f.dirty)) {
    event.preventDefault();
    event.returnValue = true;
  }
});
function addDocuments(entries) {
  if (active && isBlank(active)) library = library.filter((f) => f !== active);
  library.unshift(...entries);
  mode = 'all';
  openPage = 1;
  $('#find').value = '';
  return openDoc(entries[0]);
}
function compose(section) {
  const name = section + '-' + Date.now();
  const title = section === 'blog' ? ui('未命名博客') : ui('未命名笔记');
  return addDocuments([
    {
      file: new File(['---\ntitle: ' + title + '\nsection: ' + section + '\n---\n'], name + '.md'),
      name,
      path: name + '.md',
      fresh: true,
      section,
    },
  ]);
}
$('#newBlog').onclick = () => compose('blog');
$('#newNote').onclick = () => compose('notes');
function snapshot(f = active) {
  return entryFrom(f, f.title, f.body, f.cover, f.attachments);
}
$('#save').onclick = async () => {
  clearTimeout(autosaveTimer);
  const f = active,
    version = f?.version;
  if (!f?.loaded) return;
  f.draftId ??= crypto.randomUUID();
  try {
    await drafts.save(snapshot());
    if (f.version === version) {
      f.dirty = false;
      f.autoSaved = false;
      updateList();
      if (active === f) $('#draftStatus').textContent = ui('已保存到本地');
    }
  } catch (err) {
    message(ui('草稿保存失败 · ') + err.message);
  }
};
function download() {
  const file = snapshot().file;
  const a = node('a', '');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function publishedEntry(post, includeCover = false) {
  const base = new URL(urlFor(post), location.href);
  const get = async (name) => {
    const res = await fetch(new URL(name, base), { cache: 'no-store' });
    if (!res.ok) throw Error(ui('无法读取 ') + name);
    return res;
  };

  const { html } = await (await get('article.json')).json();
  const root = document.createElement('template');
  root.innerHTML = html;
  const attachments = new Map();
  for (const el of root.content.querySelectorAll('img,video,a[download]')) {
    const key = el.tagName === 'A' ? 'href' : 'src';
    const url = new URL(el.getAttribute(key), base);
    const name = url.pathname.split('/').pop();
    if (!/^(?:file|image)-\d+\.[a-z0-9]+$/.test(name) || url.href !== new URL(name, base).href)
      throw Error(ui('资源地址不匹配'));
    if (!attachments.has(name)) {
      const blob = await (await get(name)).blob();
      attachments.set(name, new File([blob], el.download || name, { type: blob.type }));
    }
    el.setAttribute(key, name);
  }
  const md = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', emDelimiter: '*' });
  md.use(turndownPluginGfm.gfm);
  md.addRule('math', {
    filter: (n) => n.matches('span.tex-block,span.tex-inline'),
    replacement: (_, n) =>
      n.matches('.tex-block') ? '\n\n$$\n' + n.textContent + '\n$$\n\n' : '$' + n.textContent + '$',
  });
  md.addRule('video', { filter: 'video', replacement: (_, n) => '[视频](' + n.getAttribute('src') + ')' });
  md.addRule('refs', {
    filter: (n) => n.matches('sup:has(a[id^="fnref"])'),
    replacement: (_, n) => '[^' + n.firstChild.getAttribute('href').split('#fn')[1] + ']',
  });
  md.addRule('footnotes', {
    filter: (n) => n.matches('li[id^="fn"]'),
    replacement: (c, n) => '\n\n[^' + n.id.slice(2) + ']: ' + c.trim().replace(/\n/g, '\n    ') + '\n\n',
  });
  for (const a of root.content.querySelectorAll('li[id^="fn"] a[href*="#fnref"]')) a.remove();
  for (const hr of root.content.querySelectorAll('hr:has(+ section)')) hr.remove();
  const draft = { ...post, name: post.slug, target: post.slug, draftId: crypto.randomUUID() };
  let cover;
  if (includeCover && post.cover) {
    const blob = await (await get(post.cover)).blob();
    cover = new File([blob], post.cover, { type: blob.type });
  }
  const body = md.turndown(root.innerHTML);
  const entry = entryFrom(draft, post.title, body, cover, attachments);
  if (!includeCover) entry.source = { post, body };
  return entry;
}

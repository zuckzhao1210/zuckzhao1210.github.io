const today = new Date().toLocaleDateString('sv-SE');
const supported = /\.(?:png|jpe?g|gif|webp|avif)$/i;
const storyIcons = ['planet', 'bolt', 'flame', 'flower', 'eye', 'phones', 'captain'];
function splitTags(raw) {
  return (Array.isArray(raw) ? raw : String(raw || '').split(/[,，]/))
    .map((v) => String(v).trim().replace(/^#+/, '').trim())
    .filter(Boolean);
}
function pathOf(f) {
  return f.webkitRelativePath || f.name;
}
function resolveImage(raw, f) {
  if (f.attachments?.has(raw)) return f.attachments.get(raw);
  const files = f.files;
  if (!files) return null;
  let p;
  try {
    p = decodeURIComponent(raw.split(/[?#]/)[0]).replaceAll('\\', '/');
  } catch {
    return null;
  }
  if (!p || /^[a-z][a-z\d+.-]*:|^\/\//i.test(p)) return null;
  const parts = f.path.split('/').slice(0, -1);
  if (p.startsWith('/')) parts.splice(1);
  for (const part of p.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  let match = files.get(parts.join('/')) || files.get(f.path.split('/')[0] + '/' + p);
  if (!match && !f.path.includes('/')) match = files.get(p.split('/').pop());
  if (!match && !p.includes('/')) {
    const candidates = [...files.values()].filter((i) => i.name === p);
    if (candidates.length === 1) match = candidates[0];
  }
  return match;
}
function picture(raw, f) {
  const file = resolveImage(raw, f);
  return file && supported.test(file.name) ? file : null;
}
function load(f) {
  if (f.pending) return f.pending;

  f.pending = (async () => {
    try {
      let body = (await f.file.text()).replace(/\r\n?/g, '\n');

      let config = {};
      const header = body.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
      if (header) {
        try {
          config = jsyaml.load(header[1], { schema: jsyaml.JSON_SCHEMA }) || {};
        } catch {
          f.issue = '文档属性格式有误，已使用正文和文件名。';
        }
        body = body.slice(header[0].length);
      }
      const heading = body.match(/^\s*#\s+([^\n]+)/);
      f.defaultTitle = String(config.title || heading?.[1] || f.name);
      f.title = f.fresh ? '' : f.defaultTitle;
      if (['blog', 'notes'].includes(config.section)) f.section = config.section;
      f.topic = typeof config.topic === 'string' ? config.topic.trim() : undefined;
      f.tags = splitTags(config.tags).join(', ');
      f.slug = slugify(config.slug || f.name);
      f.date = String(config.date || today);
      f.description = typeof config.description === 'string' ? config.description : '';
      if (storyIcons.includes(config.icon) || config.icon === '') f.icon = config.icon;
      if (typeof config.cover === 'string' && config.cover && f.cover === undefined) {
        const file = resolveImage(config.cover, f);
        if (file && supported.test(file.name)) f.cover = file;
        else f.issue = '未找到封面图片 · ' + config.cover;
      }
      f.body =
        !f.draftId && heading && heading[1].trim() === f.defaultTitle.trim()
          ? body.slice(heading[0].length)
          : body;
      renderMarkdown(f);
      f.loaded = true;
    } catch {
      f.issue = '文稿读取失败，请重新选择文件。';
      f.failed = true;
      f.assets = [];
      f.html = '';
      f.tags = '';
      f.title = f.name;
      f.slug = f.name;
    }
  })();
  return f.pending;
}
function slugify(name) {
  return (
    String(name)
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'note'
  );
}
function sectionFor(f, old) {
  return (f.section ?? old?.section) === 'blog' ? 'blog' : 'notes';
}
function topicFor(f, old) {
  // An omitted topic preserves the published one. An explicit empty string clears it.
  return f.topic ?? old?.topic ?? '';
}
function prepare(f, old) {
  const slug = slugify(f.slug || f.name);
  const box = document.createElement('template');
  box.innerHTML = f.html;
  const assets = new Map(),
    names = new Map(),
    missing = [];
  for (const slot of box.content.querySelectorAll('[data-asset]')) {
    const { file, raw, alt, kind } = f.assets[slot.dataset.asset];
    if (!file) {
      missing.push(raw);
      slot.replaceWith(document.createTextNode(alt !== raw ? alt : ''));
      continue;
    }
    if (!names.has(file)) {
      const name =
        (kind ? 'file-' : 'image-') + (names.size + 1) + '.' + file.name.split('.').pop().toLowerCase();
      names.set(file, name);
      assets.set(name, file);
    }
    if (kind) {
      const media = box.content.ownerDocument.createElement(kind);
      if (kind === 'video') {
        media.controls = true;
        media.preload = 'metadata';
        media.setAttribute('src', names.get(file));
      } else {
        media.setAttribute('href', names.get(file));
        media.download = file.name;
        media.textContent = alt;
      }
      slot.replaceWith(media);
      continue;
    }
    const img = box.content.ownerDocument.createElement('img');
    img.setAttribute('src', names.get(file));
    img.alt = alt === raw ? '' : alt;
    slot.replaceWith(img);
  }
  const post = {
    slug,
    title: f.title || f.defaultTitle,
    date: old?.date || f.date || today,
    section: sectionFor(f, old),
    topic: topicFor(f, old),
    tags: splitTags(f.tags),
    description: f.description || '',
  };
  const icon = f.icon ?? old?.icon;
  if (storyIcons.includes(icon)) post.icon = icon;
  if (f.cover) {
    post.cover = 'cover.' + f.cover.name.split('.').pop().toLowerCase();
    assets.set(post.cover, f.cover);
  } else if (f.cover === undefined && old?.cover) {
    post.cover = old.cover;
  }
  return { post, html: box.innerHTML, assets, missing };
}

function renderMarkdown(f) {
  f.assets = [];
  const renderer = window.markdownit({ html: false });
  // Keep plain TeX in the stored HTML. The preview and static build each typeset it once.
  if (window.markdownitFootnote) renderer.use(window.markdownitFootnote);
  renderer.use(window.mdItPluginTex.tex, {
    delimiters: 'all',
    render(tex, display) {
      const kind = display ? 'tex-block' : 'tex-inline';
      return '<span class="' + kind + '">' + renderer.utils.escapeHtml(tex.trim()) + '</span>';
    },
  });
  renderer.renderer.rules.image = (tokens, i) => {
    const raw = tokens[i].attrGet('src') || '';
    const id = f.assets.length;
    f.assets.push({ raw, file: picture(raw, f), alt: tokens[i].content });
    return '<span data-asset="' + id + '"></span>';
  };
  renderer.core.ruler.after('inline', 'media', (state) => {
    for (const block of state.tokens) {
      const children = block.children;
      if (!children) continue;
      for (let i = 0; i < children.length; i++) {
        const t = children[i];
        if (t.type !== 'link_open') continue;
        const raw = t.attrGet('href');
        if (!/\.(?:mp4|webm|pdf|zip|docx?|xlsx?|pptx?|csv|txt)$/i.test(raw) || /^(?:[a-z]+:|\/\/)/i.test(raw))
          continue;
        const file = resolveImage(raw, f);
        if (!file && !/^asset-/.test(raw)) continue;
        const end = children.findIndex((v, j) => j > i && v.type === 'link_close');
        if (end < 0) continue;
        const alt =
          children
            .slice(i + 1, end)
            .map((v) => v.content)
            .join('') ||
          file?.name ||
          raw;
        t.type = 'local_media';
        t.meta = { raw, file, alt, kind: /\.(mp4|webm)$/i.test(raw) ? 'video' : 'a' };
        children.splice(i + 1, end - i);
      }
    }
  });
  renderer.renderer.rules.local_media = (tokens, i) =>
    '<span data-asset="' + (f.assets.push(tokens[i].meta) - 1) + '"></span>';
  renderer.renderer.rules.link_open = (tokens, i) => {
    const u = tokens[i].attrGet('href') || '';
    return /^(https?:\/\/|mailto:)/i.test(u) ? '<a href="' + renderer.utils.escapeHtml(u) + '">' : '<a>';
  };
  renderer.renderer.rules.link_close = () => '</a>';
  const original = renderer.renderer.rules.text;
  renderer.renderer.rules.text = (tokens, i, ...args) => {
    const text = tokens[i].content;
    if (!text.includes('![[')) return original(tokens, i, ...args);
    return renderer.utils.escapeHtml(text).replace(/!\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, (_, src) => {
      const id = f.assets.length;
      const raw = src.replaceAll('&amp;', '&');
      f.assets.push({ raw, file: picture(raw, f), alt: raw });
      return '<span data-asset="' + id + '"></span>';
    });
  };
  f.html = renderer.render(f.body);
}

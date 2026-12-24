const today = new Date().toLocaleDateString('sv-SE');
const supported = /\.(?:png|jpe?g|gif|webp|avif)$/i;
const storyIcons = ['planet', 'bolt', 'flame', 'flower', 'eye', 'phones'];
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
  let match = images.get(parts.join('/')) || images.get(f.path.split('/')[0] + '/' + p);
  if (!match && !f.path.includes('/')) match = images.get(p.split('/').pop());
  if (!match && !p.includes('/')) {
    const candidates = [...images.values()].filter((i) => i.name === p);
    if (candidates.length === 1) match = candidates[0];
  }
  return match;
}
function load(f) {
  if (f.pending) return f.pending;
  const epoch = session;
  f.pending = (async () => {
    try {
      let body = (await f.file.text()).replace(/\r\n?/g, '\n');
      if (epoch !== session) return;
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
      f.title = f.defaultTitle;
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
      f.body = heading && heading[1].trim() === f.defaultTitle.trim() ? body.slice(heading[0].length) : body;
      f.assets = [];
      const renderer = window.markdownit({ html: false });
      // Keep plain TeX in the stored HTML. The preview and static build each typeset it once.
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
        f.assets.push({ raw, file: resolveImage(raw, f), alt: tokens[i].content });
        return '<span data-asset="' + id + '"></span>';
      };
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
          f.assets.push({ raw, file: resolveImage(raw, f), alt: raw });
          return '<span data-asset="' + id + '"></span>';
        });
      };
      f.html = renderer.render(f.body);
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
    const { file, raw, alt } = f.assets[slot.dataset.asset];
    if (!file) {
      missing.push(raw);
      slot.replaceWith(document.createTextNode(alt !== raw ? alt : ''));
      continue;
    }
    if (!names.has(file)) {
      const name = 'image-' + (names.size + 1) + '.' + file.name.split('.').pop().toLowerCase();
      names.set(file, name);
      assets.set(name, file);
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

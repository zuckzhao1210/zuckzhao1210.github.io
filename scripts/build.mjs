import { cp, copyFile, mkdir, readFile, writeFile, rm, appendFile, readdir } from 'node:fs/promises';
import harborIcons from '../docs/icons.js';
import { article, escape, validSlug } from './render.mjs';
const read = (path) => readFile(path, 'utf8');
const out = '_site';
const siteUrl = (process.env.SITE_URL || 'https://zuckzhao1210.github.io').replace(/\/+$/, '');
const xmlEscape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]
  );
await rm(out, { force: true, recursive: true });
await cp('docs', out, { recursive: true });
// Keep the article index and the UI reading it on the same deployment.
const revision = process.env.GITHUB_SHA || 'local';
const pages = (await readdir(out)).filter((file) => file.endsWith('.html'));
const publicPages = pages.filter((p) => !['note.html', 'project.html', '404.html'].includes(p));
const themeInit =
  `<script>try{var t=localStorage.getItem('bilgewater.theme');document.documentElement.dataset.theme=t==='dark'||t==='light'?t:(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch{}</script>`;
for (const page of [...pages, 'admin/index.html', 'admin/oauth.html']) {
  const path = out + '/' + page;
  let html = await read(path);
  html = html.replace(
    /(?:src|href)="(?:(?:\.\.\/)?(?:icons|i18n|locale)\.js|callback\.js|article\.js|content\.js|navigation\.js|home\.js|scroll\.js|tokens\.css|harbor\.css|site\.css|pages\.css|studio\.css|studio\.js|(?:entrance|manager)\.(?:css|js)|login\.js|github\.js|markdown\.js|writer\.js|writer\.css|format\.js|drafts\.js|(?:\.\.\/)?story\.(?:js|css))"/g,
    (attr) => attr.slice(0, -1) + '?v=' + encodeURIComponent(revision) + '"'
  );
  if (!page.startsWith('admin/')) {
    html = html.replace('<link rel="stylesheet"', themeInit + '\n    <link rel="stylesheet"');
  }
  if (publicPages.includes(page)) {
    const pageUrl = page === 'index.html' ? siteUrl + '/' : siteUrl + '/' + page;
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    const descMatch = html.match(/<meta name="description" content="([^"]*)"/);
    const ogTitle = titleMatch ? titleMatch[1] : 'Bilgewater';
    const ogDesc = descMatch ? descMatch[1] : ogTitle;
    const seoHead =
      `<link rel="canonical" href="${pageUrl}" />` +
      `<link rel="alternate" type="application/rss+xml" title="Bilgewater RSS" href="feed.xml" />` +
      `<meta property="og:type" content="website" />` +
      `<meta property="og:site_name" content="Bilgewater" />` +
      `<meta property="og:title" content="${ogTitle}" />` +
      `<meta property="og:description" content="${ogDesc}" />` +
      `<meta property="og:url" content="${pageUrl}" />` +
      `<meta property="og:image" content="${siteUrl}/media/harbor.webp" />` +
      `<meta name="twitter:card" content="summary_large_image" />`;
    html = html.replace('</head>', seoHead + '\n  </head>');
  }
  await writeFile(path, html);
}
await mkdir(out + '/admin/vendor', { recursive: true });
await mkdir(out + '/posts', { recursive: true });
await mkdir(out + '/katex', { recursive: true });
await cp('node_modules/katex/dist/fonts', out + '/katex/fonts', { recursive: true });
await copyFile('node_modules/katex/dist/katex.min.css', out + '/katex/katex.min.css');
await copyFile('node_modules/katex/LICENSE', out + '/katex/LICENSE.txt');
await copyFile('node_modules/katex/dist/katex.min.js', out + '/admin/vendor/katex.min.js');
await copyFile('node_modules/@mdit/plugin-tex/dist/cdn.umd.js', out + '/admin/vendor/tex.js');
await copyFile('node_modules/@mdit/plugin-tex/LICENSE', out + '/admin/vendor/tex.LICENSE.txt');
for (const name of ['markdown-it', 'js-yaml', 'markdown-it-footnote']) {
  await copyFile(`node_modules/${name}/dist/${name}.min.js`, `${out}/admin/vendor/${name}.min.js`);
  await copyFile(`node_modules/${name}/LICENSE`, `${out}/admin/vendor/${name}.LICENSE.txt`);
}
for (const name of ['turndown', 'turndown-plugin-gfm', 'lucide-static']) {
  await copyFile('node_modules/' + name + '/LICENSE', out + '/admin/vendor/' + name + '.LICENSE.txt');
  if (name !== 'lucide-static')
    await copyFile('node_modules/' + name + '/dist/' + name + '.js', out + '/admin/vendor/' + name + '.js');
}
const symbols = [];
for (const name of 'panel-left library save sliders-horizontal feather notebook-pen file-up folder-open history maximize undo-2 redo-2 eraser heading bold italic strikethrough list list-tree quote minus code-xml brackets image video smile link sigma table paperclip ellipsis download'.split(
  ' '
)) {
  const svg = await read('node_modules/lucide-static/icons/' + name + '.svg');
  symbols.push(
    '<symbol id="' +
      name +
      '" viewBox="0 0 24 24">' +
      svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.indexOf('</svg>')) +
      '</symbol>'
  );
}
await writeFile(
  out + '/admin/vendor/icons.svg',
  '<svg xmlns="http://www.w3.org/2000/svg">' + symbols.join('') + '</svg>'
);
await copyFile('node_modules/highlight.js/styles/github-dark.css', out + '/code.css');
await copyFile('node_modules/highlight.js/LICENSE', out + '/highlight.LICENSE.txt');
const source = process.env.POSTS_DIR || 'published';
const catalog = JSON.parse(await read(source + '/index.json'));
const template = await read(out + '/note.html');
const index = { notes: [], blog: [] };
const searchRecords = [];
const prepared = [];
for (const post of catalog) {
  const { slug, title, date, tags = [], topic = '' } = post;
  const section = post.section === 'blog' ? 'blog' : 'notes';
  if (!validSlug(slug)) throw Error('Invalid article ID');
  const dir = out + '/posts/' + slug;
  await mkdir(dir);
  const icon = harborIcons.resolve(post.icon);
  let cover = '';
  let coverPath = '';
  if (/^cover\.(?:png|webp|gif|jpe?g|avif)$/.test(post.cover)) {
    await copyFile(source + '/' + slug + '/' + post.cover, dir + '/' + post.cover);
    coverPath = 'posts/' + encodeURIComponent(slug) + '/' + post.cover;
    cover = coverPath + '?v=' + encodeURIComponent(revision);
  }
  const rendered = article(await read(source + '/' + slug + '/body.html'), slug);
  for (const image of rendered.images) await copyFile(source + '/' + slug + '/' + image, dir + '/' + image);
  const description = post.description || Array.from(rendered.plain).slice(0, 120).join('');
  index[section].push({
    slug,
    title,
    date,
    topic,
    tags,
    description,
    icon,
    cover,
    words: rendered.words,
    readingMinutes: rendered.readingMinutes,
    post: true,
  });
  searchRecords.push({
    slug,
    section,
    title,
    date,
    topic,
    tags,
    description,
    icon,
    body: rendered.plain,
  });
  prepared.push({ post, slug, title, date, tags, topic, section, dir, icon, cover, coverPath, rendered, description });
}
const compareAsc = (a, b) =>
  String(a.date || '').localeCompare(String(b.date || '')) || a.slug.localeCompare(b.slug);
for (const item of prepared) {
  const { post, slug, title, date, tags, topic, section, dir, icon, cover, coverPath, rendered, description } = item;
  const sameTopic = topic
    ? prepared.filter((p) => p.section === section && p.topic === topic).sort(compareAsc)
    : [];
  const series = sameTopic.length > 1 ? sameTopic : prepared.filter((p) => p.section === section).sort(compareAsc);
  const pos = series.findIndex((p) => p.slug === slug);
  const prev = pos > 0 ? series[pos - 1] : null;
  const next = pos >= 0 && pos < series.length - 1 ? series[pos + 1] : null;
  const pager =
    prev || next
      ? `<nav class="post-pager" aria-label="Adjacent posts">${
          prev
            ? `<a class="pager-link pager-prev" href="posts/${encodeURIComponent(prev.slug)}/"><span class="mono" data-pager="prev">Previous</span><strong>${escape(prev.title)}</strong></a>`
            : '<span></span>'
        }${
          next
            ? `<a class="pager-link pager-next" href="posts/${encodeURIComponent(next.slug)}/"><span class="mono" data-pager="next">Next</span><strong>${escape(next.title)}</strong></a>`
            : ''
        }</nav>`
      : '';
  const metadata = [
    topic &&
      '<a class="topic-link" href="topics.html?topic=' +
        encodeURIComponent(topic) +
        '">' +
        escape(topic) +
        '</a>',
    ...tags.map(
      (t) => '<a class="tag" href="topics.html?tag=' + encodeURIComponent(t) + '">#' + escape(t) + '</a>'
    ),
  ].join(' ');
  const postUrl = `${siteUrl}/posts/${encodeURIComponent(slug)}/`;
  const ogImage = coverPath ? `${siteUrl}/${coverPath}` : `${siteUrl}/media/harbor.webp`;
  const mobileToc = rendered.toc
    ? `<details class="mobile-toc"><summary>Contents</summary><nav aria-label="Contents">${rendered.toc}</nav></details>`
    : '';
  const html = template
    .replace(
      '<head>',
      `<head><base href="/"><link rel="canonical" href="${postUrl}"><link rel="alternate" type="application/rss+xml" title="Bilgewater RSS" href="feed.xml"><meta property="og:type" content="article"><meta property="og:site_name" content="Bilgewater"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${postUrl}"><meta property="og:image" content="${ogImage}"><meta name="twitter:card" content="${cover ? 'summary_large_image' : 'summary'}"><link rel="stylesheet" href="code.css"><link rel="stylesheet" href="article.css?v=${encodeURIComponent(revision)}"><link rel="stylesheet" href="math.css"><link rel="stylesheet" href="story.css"><script defer src="story.js"></script><script defer src="article.js?v=${encodeURIComponent(revision)}"></script>`
    )
    .replace(/<title>Note( · [^<]+)<\/title>/, (_, suffix) => '<title>' + escape(title) + suffix + '</title>')
    .replace(/<meta name="description" content="[^"]*"/, () => '<meta name="description" content="' + escape(description) + '"')
    .replace(
      /<main[\s\S]*?<\/main>/,
      () => `<main id="top" data-page="post" data-section="${section}"><div class="wrap page">
 <div class="page-head"><a class="mono" href="${section}.html">${section === 'blog' ? 'Blog' : 'Notes'}</a>
 ${icon ? '<img class="story-icon" src="' + harborIcons.path(icon) + '" alt="">' : ''}<h1>${escape(title)}</h1>
 ${post.description ? '<p class="story-summary">' + escape(post.description) + '</p>' : ''}
 ${cover ? '<img class="story-cover" src="' + escape(cover) + '" alt="">' : ''}</div>
 <div class="read-grid"><aside><time class="mono">${escape(date)}</time><p class="mono reading-meta" data-words="${rendered.words}" data-minutes="${rendered.readingMinutes}">${rendered.words} words · ${rendered.readingMinutes} min</p><div>${metadata}</div><nav aria-label="Contents">${rendered.toc}</nav></aside>
 <div class="article-col">${mobileToc}<article class="markdown">${rendered.body}</article>${pager}</div></div></div></main>`
    );
  await writeFile(dir + '/index.html', html);
  // Reopen only published content, before syntax highlighting and KaTeX expand it.
  await writeFile(dir + '/article.json', JSON.stringify({ html: rendered.cleaned }));
}
for (const [section, posts] of Object.entries(index)) {
  const encoded = JSON.stringify(posts).replaceAll('<', '\\u003c');
  await appendFile(
    out + '/content.js',
    `\nwindow.homepage.${section} = ${encoded}.concat(window.homepage.${section} || []);\n`
  );
}
await appendFile(
  out + '/content.js',
  `\nwindow.homepage.searchIndexUrl = ${JSON.stringify('search-index.json?v=' + encodeURIComponent(revision))};\n`
);
await writeFile(out + '/search-index.json', JSON.stringify(searchRecords));
await writeFile(out + '/posts/index.json', JSON.stringify({ commit: revision, posts: catalog }));

// Generate RSS 2.0 feed, sitemap.xml, and robots.txt
const rssItems = [...prepared]
  .sort((a, b) => compareAsc(b, a))
  .map((item) => {
    const link = `${siteUrl}/posts/${encodeURIComponent(item.slug)}/`;
    const pubDate = item.date && !Number.isNaN(Date.parse(item.date)) ? new Date(item.date).toUTCString() : '';
    const categories = [item.topic, ...item.tags]
      .filter(Boolean)
      .map((c) => `      <category>${xmlEscape(c)}</category>`)
      .join('\n');
    return `    <item>
      <title>${xmlEscape(item.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>${pubDate ? `\n      <pubDate>${pubDate}</pubDate>` : ''}
      <description>${xmlEscape(item.description)}</description>${categories ? '\n' + categories : ''}
    </item>`;
  })
  .join('\n');
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/feed.xsl"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Bilgewater</title>
    <link>${siteUrl}/</link>
    <description>Personal homepage, robotics software and backend notes.</description>
    <atom:link href="${siteUrl}/feed.xml" rel="self" type="application/rss+xml" />
${rssItems}
  </channel>
</rss>
`;
await writeFile(out + '/feed.xml', rss);

const sitemapUrls = [
  ...publicPages.map((p) => ({
    loc: p === 'index.html' ? `${siteUrl}/` : `${siteUrl}/${p}`,
    lastmod: '',
  })),
  ...prepared.map((item) => ({
    loc: `${siteUrl}/posts/${encodeURIComponent(item.slug)}/`,
    lastmod: /^\d{4}-\d{2}-\d{2}$/.test(item.date || '') ? item.date : '',
  })),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) =>
      `  <url>\n    <loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n  </url>`
  )
  .join('\n')}
</urlset>
`;
await writeFile(out + '/sitemap.xml', sitemap);
await writeFile(out + '/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

console.log('Built', catalog.length, 'articles');

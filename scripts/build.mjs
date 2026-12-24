import { cp, copyFile, mkdir, readFile, writeFile, rm, appendFile, readdir } from 'node:fs/promises';
import { article, escape, validSlug } from './render.mjs';
const read = (path) => readFile(path, 'utf8');
const out = '_site';
await rm(out, { force: true, recursive: true });
await cp('docs', out, { recursive: true });
// Keep the article index and the UI reading it on the same deployment.
const revision = process.env.GITHUB_SHA || 'local';
const pages = (await readdir(out)).filter((file) => file.endsWith('.html'));
for (const page of [...pages, 'admin/index.html']) {
  const path = out + '/' + page;
  const html = await read(path);
  await writeFile(
    path,
    html.replace(
      /(?:src|href)="(?:content\.js|navigation\.js|home\.js|scroll\.js|pages\.css|studio\.css|studio\.js|github\.js|markdown\.js|writer\.js|writer\.css|format\.js|drafts\.js|(?:\.\.\/)?story\.(?:js|css))"/g,
      (attr) => attr.slice(0, -1) + '?v=' + encodeURIComponent(revision) + '"'
    )
  );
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
for (const name of ['markdown-it', 'js-yaml']) {
  await copyFile(`node_modules/${name}/dist/${name}.min.js`, `${out}/admin/vendor/${name}.min.js`);
  await copyFile(`node_modules/${name}/LICENSE`, `${out}/admin/vendor/${name}.LICENSE.txt`);
}
await copyFile('node_modules/highlight.js/styles/github-dark.css', out + '/code.css');
await copyFile('node_modules/highlight.js/LICENSE', out + '/highlight.LICENSE.txt');
const source = process.env.POSTS_DIR || 'published';
const catalog = JSON.parse(await read(source + '/index.json'));
const template = await read(out + '/note.html');
const index = { notes: [], blog: [] };
for (const post of catalog) {
  const { slug, title, date, tags, topic = '' } = post;
  const section = post.section === 'blog' ? 'blog' : 'notes';
  if (!validSlug(slug)) throw Error('Invalid article ID');
  const dir = out + '/posts/' + slug;
  await mkdir(dir);
  const icon = ['planet', 'bolt', 'flame', 'flower', 'eye', 'phones'].includes(post.icon) ? post.icon : '';
  let cover = '';
  if (/^cover\.(?:png|webp|gif|jpe?g|avif)$/.test(post.cover)) {
    await copyFile(source + '/' + slug + '/' + post.cover, dir + '/' + post.cover);
    cover = 'posts/' + encodeURIComponent(slug) + '/' + post.cover + '?v=' + encodeURIComponent(revision);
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
    body: rendered.plain,
    post: true,
  });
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
  const html = template
    .replace(
      '<head>',
      `<head><base href="/"><link rel="stylesheet" href="code.css"><link rel="stylesheet" href="article.css?v=${encodeURIComponent(revision)}"><link rel="stylesheet" href="math.css"><link rel="stylesheet" href="story.css"><script defer src="story.js"></script><script defer src="article.js"></script>`
    )
    .replace('<title>Note · Portfolio</title>', () => '<title>' + escape(title) + '</title>')
    .replace('Note · Portfolio', () => escape(description))
    .replace(
      /<main[\s\S]*?<\/main>/,
      () => `<main id="top" data-page="post" data-section="${section}"><div class="wrap page">
 <div class="page-head"><a class="mono" href="${section}.html">${section === 'blog' ? 'Blog' : 'Notes'}</a>
 ${icon ? '<img class="story-icon" src="media/' + icon + '.svg" alt="">' : ''}<h1>${escape(title)}</h1>
 ${post.description ? '<p class="story-summary">' + escape(post.description) + '</p>' : ''}
 ${cover ? '<img class="story-cover" src="' + escape(cover) + '" alt="">' : ''}</div>
 <div class="read-grid"><aside><time class="mono">${escape(date)}</time><div>${metadata}</div><nav aria-label="Contents">${rendered.toc}</nav></aside>
 <article class="markdown">${rendered.body}</article></div></div></main>`
    );
  await writeFile(dir + '/index.html', html);
}
for (const [section, posts] of Object.entries(index)) {
  const encoded = JSON.stringify(posts).replaceAll('<', '\\u003c');
  await appendFile(
    out + '/content.js',
    `\nwindow.homepage.${section} = ${encoded}.concat(window.homepage.${section} || []);\n`
  );
}
await writeFile(out + '/posts/index.json', JSON.stringify({ commit: revision, posts: catalog }));
console.log('Built', catalog.length, 'articles');

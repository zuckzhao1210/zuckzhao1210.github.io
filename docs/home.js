(() => {
  const data = window.homepage || {};
  const { t, watch } = i18n;
  const copyFor = key => i18n.lang === 'zh' ? data.zh?.[key] ?? data[key] : data[key];
  const $ = (selector) => document.querySelector(selector);
  const sectionIcons = {
    projects: 'cutlass',
    notes: 'compass',
    blog: 'cards',
    topics: 'anchor',
    archive: 'lantern',
  };
  const defaults = {
    projects: ['ship', 'cutlass', 'nautilus', 'anchor'],
    notes: ['compass', 'lantern', 'illaoi', 'anchor'],
    blog: ['twisted-fate', 'miss-fortune', 'graves', 'pyke'],
  };
  function iconFor(item) {
    const choices = defaults[item.type] || defaults.notes;
    return harborIcons.resolve(item.icon) || choices[item.index % choices.length] || choices[0];
  }
  function badge(id, cls = 'harbor-badge') {
    const img = element('img', '', cls);
    img.alt = '';
    img.src = harborIcons.path(id);
    img.width = 32;
    img.height = 32;
    return img;
  }
  const tabs = [...document.querySelectorAll('[role=tab]')];

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function linkURL(input, contact = false) {
    if (!input?.trim()) return '';
    try {
      const url = new URL(input, document.baseURI);
      if (['http:', 'https:'].includes(url.protocol) || (contact && url.protocol === 'mailto:'))
        return url.href;
    } catch {
      /* An incomplete address is shown as plain text. */
    }
    return '';
  }

  const page = $('main').dataset.page;
  const params = new URLSearchParams(location.search);
  if (page === 'post') {
    i18n.bind($('.page-head > a'));
    watch(() => $('.read-grid nav').setAttribute('aria-label', t('Contents')));
  } else i18n.bind($('main'));
  if (Object.hasOwn(sectionIcons, page)) $('.page-head h1').prepend(badge(sectionIcons[page]));
  const name = data.name || $('[data-name]').textContent;
  const groups = {};
  function link(label, href, style = 'row') {
    const a = element('a', label, style);
    a.href = href;
    a.append(element('i', '', 'arrow'));
    return a;
  }
  const types = ['projects', 'notes', 'blog'];
  for (const type of types) {
    const ids = new Set();
    groups[type] = (data[type] || [])
      .filter((i) => i.title)
      .map((item, index) => {
        const key = item.slug || item.title;
        let id = key,
          suffix = 2;
        while (ids.has(id)) id = key + '-' + suffix++;
        ids.add(id);
        return {
          ...item,
          type,
          id,
          topic: item.topic?.trim() || '',
          tags: [...new Set(item.tags || [])],
          index,
          href: item.post
            ? 'posts/' + encodeURIComponent(id) + '/'
            : type.slice(0, -1) + '.html?' + new URLSearchParams({ id }),
        };
      });
  }
  for (const [menu, ids] of [
    ['#fly-projects', ['cutlass', 'anchor']],
    ['#fly-notes', ['compass', 'lantern']],
  ]) {
    ids.forEach((id, i) => $(menu).children[i].prepend(badge(id)));
  }
  for (const item of groups.projects.slice(0, 2)) {
    const row = link(item.title, item.href);
    row.prepend(badge(iconFor(item)));
    $('#fly-projects').append(row);
  }
  const noteSections = byTopic(groups.notes);
  const noteTopics = [...noteSections.keys()]
    .filter(Boolean)
    .map((name) => ({ name, href: 'notes.html?topic=' + encodeURIComponent(name) }));
  for (const { name, href } of noteTopics) {
    const row = link(name, href);
    row.prepend(badge(iconFor(noteSections.get(name)[0])));
    $('#fly-notes').append(row);
  }
  const all = types.flatMap((type) => groups[type]);
  const pages = {
    projects: 'Projects',
    notes: 'Notes',
    blog: 'Blog',
    topics: 'Topics',
    archive: 'Archive',
    about: 'About me',
    'not-found': 'Page not found',
  };
  watch(() => {
    document.title =
    page === 'post'
      ? $('h1').textContent + ' · ' + name
      : page
        ? t(pages[page] || 'Details') + ' · ' + name
        : name;
  });
  document.querySelectorAll('[data-name]').forEach((el) => (el.textContent = name));
  if (data.footerQuote) {
    const quote = element('p', '', 'captain-quote');
    watch(() => quote.textContent = copyFor('footerQuote'));
    $('.foot-links').after(quote);
  }
  if (Array.from(name).length > 10) $('.signature').classList.add('compact');
  if (!page) {
    watch(() => {
      if (data.headline) $('#hero-h').textContent = copyFor('headline');
      if (data.intro) $('.hero__lead p').textContent = copyFor('intro');
      $('.hero__lead span').textContent = copyFor('introAuthor') || '';
    });
  }
  if ($('#bio')) {
    if (data.bio) watch(() => $('#bio').textContent = copyFor('bio'));
    if (data.avatar) $('#avatar').src = data.avatar;
    for (const contact of data.links || []) {
      const url = linkURL(contact.url, true);
      if (!url || !contact.label) continue;
      $('#links').append(link(contact.label, url, 'contact'));
      $('#links').hidden = false;
    }
  }
  if (page !== 'post')
    watch(() => $('meta[name=description]').content =
      (page === 'about' && copyFor('bio')) || (page ? document.title : copyFor('intro') || name));

  function artFor(item) {
    if (item.cover) {
      const art = element('div', '', 'art photo');
      const img = element('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = item.cover;
      art.append(img);
      return art;
    }
    const icon = iconFor(item);
    const art = element('div', '', 'art emblem');
    const crest = badge(icon, 'crest');
    crest.loading = 'lazy';
    if (item.companions) {
      art.classList.add('spread');
      art.append(badge(item.companions[0], 'flank'), crest, badge(item.companions[1], 'flank'));
    } else art.append(crest);
    return art;
  }
  function card(item) {
    const row = element(item.href ? 'a' : 'article', '', 'entry');
    if (item.href) row.href = item.href;
    const info = element('div', '', 'entry-text');
    const meta = [item.date, page !== 'notes' && item.topic, ...(item.tags || []).map((t) => '#' + t)]
      .filter(Boolean)
      .join(' / ');
    if (meta) info.append(element('p', meta, 'mono'));
    info.append(element('h3', item.title));
    if (item.description) info.append(element('p', item.description));
    if (item.href) info.append(element('i', '', 'arrow'));
    row.append(info, artFor(item));
    return row;
  }
  function empty(type, icon) {
    const companions = {
      ship: ['anchor', 'cutlass'],
      'twisted-fate': ['graves', 'cards'],
      compass: ['lantern', 'anchor'],
    };
    const placeholder = card({ title: 'No ' + type + ' yet.', icon, companions: companions[icon] });
    i18n.bind(placeholder);
    return placeholder;
  }
  const collection = $('#collection');
  function filters(choices) {
    const bar = element('nav', '', 'filters');
    watch(() => bar.setAttribute('aria-label', t('Filter')));
    for (const [label, url, current, localize] of choices) {
      const a = element('a', label);
      if (localize) i18n.bind(a);
      a.href = url;
      if (current) a.setAttribute('aria-current', 'page');
      bar.append(a);
    }
    collection.append(bar);
  }
  function byTopic(items) {
    const sections = new Map();
    for (const item of items) {
      if (!sections.has(item.topic)) sections.set(item.topic, []);
      sections.get(item.topic).push(item);
    }
    return sections;
  }
  function topic(name = '', type = '') {
    const q = new URLSearchParams();
    if (type) q.set('type', type);
    if (name) q.set('topic', name);
    return 'topics.html' + (q.size ? '?' + q : '');
  }
  function row(item) {
    const a = link(item.title, item.href);
    const byline = element('span', '', 'mono');
    const label = document.createTextNode('');
    const update = () => label.data = [item.date, t(pages[item.type])].filter(Boolean).join(' / ');
    if (item.text) update();
    else watch(update);
    byline.append(label);
    byline.prepend(badge(iconFor(item)));
    a.prepend(byline);
    return a;
  }
  function gallery(list) {
    const track = element('div', '', 'gallery');
    track.append(...list.map(card));
    if (list.length > 1) {
      const controls = element('div', '', 'gallery-controls');
      const counter = element('span', '', 'mono');
      const prev = element('button', ''),
        next = element('button', '');
      for (const [btn, label, offset] of [
        [prev, 'Previous project', -1],
        [next, 'Next project', 1],
      ]) {
        watch(() => btn.setAttribute('aria-label', t(label)));
        btn.append(element('i', '', 'arrow'));
        btn.onclick = () => track.scrollBy({ left: offset * track.clientWidth });
      }
      controls.append(counter, prev, next);
      collection.append(controls);
      function update() {
        const n = Math.round(track.scrollLeft / track.clientWidth);
        counter.textContent = n + 1 + ' / ' + list.length;
        prev.disabled = n === 0;
        next.disabled = n === list.length - 1;
      }
      track.onscroll = update;
      collection.append(track);
      update();
    } else collection.append(track);
  }
  if (page === 'projects') {
    const list = groups.projects;
    const tag = params.get('tag');
    const options = [...new Set(list.flatMap((i) => i.tags))];
    if (options.length || tag)
      filters([
        ['All', page + '.html', !tag, true],
        ...options.map((t) => ['#' + t, page + '.html?tag=' + encodeURIComponent(t), t === tag]),
      ]);
    const matches = tag ? list.filter((i) => i.tags.includes(tag)) : list;
    if (!matches.length) collection.append(empty(page, 'ship'));
    else gallery(matches);
  }
  if (page === 'notes') {
    const tag = params.get('tag');
    const selected = params.get('topic');
    if (noteTopics.length || tag || selected)
      filters([
        ['All', 'notes.html', !selected && !tag, true],
        ...noteTopics.map(({ name, href }) => [name, href, name === selected]),
      ]);
    if (tag) collection.append(element('h2', '#' + tag));
    for (const [name, notes] of noteSections) {
      if (selected && name !== selected) continue;
      const matches = tag ? notes.filter((i) => i.tags.includes(tag)) : notes;
      if (!matches.length) continue;
      const section = element('section', '', 'note-group');
      const heading = element('h2', name || 'Uncategorized');
      if (!name) i18n.bind(heading);
      heading.append(element('span', String(matches.length).padStart(2, '0'), 'mono'));
      section.append(heading, ...matches.map(card));
      collection.append(section);
    }
    if (!collection.querySelector('.entry')) collection.append(empty('notes', 'compass'));
  }
  if (page === 'blog') {
    const posts = groups.blog.sort((a, b) => b.date.localeCompare(a.date));
    if (posts.length) collection.append(...posts.map(card));
    else collection.append(empty('posts', 'twisted-fate'));
  }
  if (page === 'topics') {
    const type = types.includes(params.get('type')) ? params.get('type') : '';
    const items = groups[type] || all;
    const tag = params.get('tag');
    const selected = params.get('topic');
    filters([
      ['All', topic(), !type && !tag && !selected, true],
      ...types.map((t) => [pages[t], topic('', t), type === t && !tag && !selected, true]),
    ]);
    const topics = byTopic(items);
    topics.delete('');
    if (tag || selected) {
      collection.append(element('h2', tag ? '#' + tag : selected));
      const matches = tag ? items.filter((i) => i.tags.includes(tag)) : topics.get(selected) || [];
      if (!matches.length) {
        const empty = element('p', 'No matches.');
        i18n.bind(empty);
        collection.append(empty);
      }
      collection.append(...matches.map(row));
    } else if (!topics.size) collection.append(empty('topics', 'anchor'));
    else
      for (const [t, entries] of topics) {
        const a = link(t, topic(t, type));
        const tally = element('span', String(entries.length).padStart(2, '0'), 'mono');
        tally.prepend(badge(iconFor(entries[0])));
        a.prepend(tally);
        collection.append(a);
      }
  }
  if (page === 'archive') {
    const selectedType = ['notes', 'blog'].includes(params.get('type')) ? params.get('type') : '';
    filters([
      ['All', 'archive.html', !selectedType, true],
      ['Notes', 'archive.html?type=notes', selectedType === 'notes', true],
      ['Blog', 'archive.html?type=blog', selectedType === 'blog', true],
    ]);
    const pool = selectedType ? groups[selectedType] : [...groups.notes, ...groups.blog];
    const byYear = new Map();
    for (const item of pool) {
      const year = String(item.date || '').match(/^\d{4}/)?.[0] || 'Undated';
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(item);
    }
    if (!byYear.size) collection.append(empty(selectedType === 'blog' ? 'posts' : 'notes', 'lantern'));
    for (const year of [...byYear.keys()].sort((a, b) => (Number(b) || 0) - (Number(a) || 0))) {
      const items = byYear.get(year).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const heading = element('h2', year);
      if (year === 'Undated') i18n.bind(heading);
      collection.append(heading, ...items.map(row));
    }
  }
  if (page === 'project' || page === 'note') {
    const type = page + 's';
    const list = groups[type];
    const item = list.find((i) => i.id === params.get('id'));
    const back = $('.page-head a');
    back.href = type + '.html';
    watch(() => {
      back.textContent = t(pages[type]);
      $('h1').textContent = item?.title || t('Entry not found');
      document.title = $('h1').textContent + ' · ' + name;
    });
    if (item?.post) {
      location.replace(item.href);
      return;
    }
    if (item) {
      $('meta[name=description]').content = item.description || document.title;
      const intro = element('div', '', 'detail');
      const copy = element('div');
      if (item.date) copy.append(element('p', item.date, 'mono'));
      if (item.description) copy.append(element('p', item.description, 'summary'));
      if (item.topic) copy.append(link(item.topic, topic(item.topic), 'topic-link'));
      for (const t of item.tags) {
        const a = element('a', '#' + t, 'tag');
        a.href = 'topics.html?tag=' + encodeURIComponent(t);
        copy.append(a);
      }
      const external = linkURL(item.url);
      if (external) {
        const button = link(page === 'note' ? 'Read original' : 'Visit project', external, 'btn btn--primary');
        i18n.bind(button);
        copy.append(button);
      }
      intro.append(copy, artFor(item));
      collection.append(intro);
      if (item.body)
        collection.append(
          element('article', Array.isArray(item.body) ? item.body.join('\n\n') : item.body, 'prose')
        );
      if (list.length > 1) collection.append(row(list[(item.index + 1) % list.length]));
    }
  }
  const searchIndex = [
    { title: 'Home', href: './', text: [name, data.intro, data.headline, data.zh?.intro, data.zh?.headline] },
    ...Object.entries(pages)
      .filter(([id]) => id !== 'not-found')
      .map(([id, title]) => ({
        title,
        href: id + '.html',
        text: id === 'about' ? [data.bio, data.zh?.bio] : [],
      })),
    ...all.map((i) => ({
      slug: i.slug || i.id,
      title: i.title,
      href: i.href,
      type: i.type,
      icon: i.icon,
      index: i.index,
      date: i.date,
      body: i.body || '',
      text: [i.description, i.body, i.date, i.topic, ...i.tags.map((t) => '#' + t)],
    })),
  ];
  let fullIndexLoaded = false;
  let fullIndexPromise = null;
  function loadFullSearchIndex() {
    if (fullIndexLoaded || fullIndexPromise || !data.searchIndexUrl || typeof fetch !== 'function') return;
    fullIndexPromise = fetch(data.searchIndexUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((records) => {
        if (!Array.isArray(records)) return;
        const bySlug = new Map(records.map((r) => [r.slug, r]));
        for (const item of searchIndex) {
          if (!item.type || !item.slug) continue;
          const record = bySlug.get(item.slug);
          if (record?.body) {
            item.body = record.body;
            item.text.push(record.body);
          }
        }
        fullIndexLoaded = true;
        if (input.value.trim()) renderSearch();
      })
      .catch(() => {});
  }
  function highlightText(target, text, terms) {
    if (!terms.length || !text) {
      target.append(document.createTextNode(text || ''));
      return;
    }
    const escaped = terms.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const re = new RegExp('(' + escaped + ')', 'gi');
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > last) target.append(document.createTextNode(text.slice(last, m.index)));
      target.append(element('mark', m[0]));
      last = m.index + m[0].length;
    }
    if (last < text.length) target.append(document.createTextNode(text.slice(last)));
  }
  function snippetFor(item, terms) {
    const source = item.body || item.text.find((v) => typeof v === 'string' && v.trim()) || '';
    if (!source || !terms.length) return '';
    const lower = source.toLowerCase();
    let hit = -1;
    for (const term of terms) {
      const idx = lower.indexOf(term);
      if (idx >= 0 && (hit < 0 || idx < hit)) hit = idx;
    }
    if (hit < 0) return '';
    const start = Math.max(0, hit - 28);
    const end = Math.min(source.length, hit + 84);
    return (start > 0 ? '…' : '') + source.slice(start, end).trim() + (end < source.length ? '…' : '');
  }
  const input = $('#search input');
  const results = $('#results');
  function renderSearch() {
    const query = input.value.trim().toLowerCase();
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];
    const matches = searchIndex.filter((i) => {
      if (!terms.length) return !i.type;
      const hay = [i.title, i.type ? '' : t(i.title), ...i.text].join(' ').toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
    results.replaceChildren(
      ...matches.map((i) => {
        if (!i.type) return link(t(i.title), i.href);
        const a = row(i);
        if (terms.length) {
          const titleNode = [...a.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
          if (titleNode) {
            const box = element('span', '', 'search-match');
            const titleEl = element('span', '', 'search-title');
            highlightText(titleEl, titleNode.data, terms);
            box.append(titleEl);
            const snippet = snippetFor(i, terms);
            if (snippet) {
              const excerpt = element('small', '', 'search-snippet');
              highlightText(excerpt, snippet, terms);
              box.append(excerpt);
            }
            titleNode.replaceWith(box);
          }
        }
        return a;
      })
    );
    if (!matches.length) results.append(element('p', t('No results.')));
  }
  input.onfocus = loadFullSearchIndex;
  input.oninput = () => {
    loadFullSearchIndex();
    renderSearch();
  };
  input.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') results.querySelector('a')?.click();
    if (e.key === 'ArrowDown') results.querySelector('a')?.focus();
  };
  function select(id) {
    for (const tab of tabs) {
      const active = tab.id === id;
      tab.setAttribute('aria-selected', active);
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  const emptyIcons = { projects: 'ship', notes: 'compass', blog: 'twisted-fate' };
  for (const [index, tab] of tabs.entries()) {
    const list = groups[tab.id] || [];
    tab.prepend(badge(sectionIcons[tab.id]));
    tab.querySelector('span').textContent = String(list.length).padStart(2, '0');
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    panel.append(...list.slice(0, 3).map(card));
    if (!list.length) panel.append(empty(tab.id, emptyIcons[tab.id] || 'compass'));
    const more = link('View all ' + tab.id, tab.id + '.html', 'btn btn--primary');
    i18n.bind(more);
    panel.append(more);
    tab.onclick = () => {
      history.replaceState(null, '', '#' + tab.id);
      select(tab.id);
    };
    tab.onkeydown = (event) => {
      const key = event.key;
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return;
      event.preventDefault();
      const next =
        key === 'Home'
          ? tabs[0]
          : key === 'End'
            ? tabs.at(-1)
            : tabs[(index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      next.click();
    };
  }
  function sync() {
    if (tabs.some((tab) => location.hash === '#' + tab.id)) {
      select(location.hash.slice(1));
    } else if (tabs.length && !groups.projects.length) {
      const fallback = tabs.find((tab) => (groups[tab.id] || []).length > 0);
      if (fallback) select(fallback.id);
    }
  }
  window.addEventListener('hashchange', sync);
  sync();
})();

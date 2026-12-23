(() => {
  const data = window.homepage || {};
  const $ = (selector) => document.querySelector(selector);
  const icons = ['planet', 'bolt', 'flame', 'flower', 'eye', 'phones'];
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

  if (data.name) {
    document.title = data.name;
    document.querySelectorAll('[data-name]').forEach((el) => (el.textContent = data.name));
    if (Array.from(data.name).length > 10) $('.signature').classList.add('compact');
  }
  if (data.headline) $('#hero-h').textContent = data.headline;
  if (data.intro) {
    $('.hero__lead').textContent = data.intro;
    $('meta[name=description]').content = data.intro;
  }
  if (data.bio) $('#bio').textContent = data.bio;
  if (data.avatar) $('#avatar').src = data.avatar;
  for (const contact of data.links || []) {
    const url = linkURL(contact.url, true);
    if (!url || !contact.label) continue;
    const a = element('a', contact.label);
    a.href = url;
    a.append(element('i', '', 'arrow'));
    $('#links').append(a);
    $('#links').hidden = false;
  }

  function card(item, index) {
    const url = linkURL(item.url);
    const row = element(url ? 'a' : 'article', '', 'entry');
    if (url) row.href = url;
    const info = element('div', '', 'entry-text');
    if (item.date) info.append(element('p', item.date, 'mono'));
    info.append(element('h3', item.title));
    if (item.description) info.append(element('p', item.description));
    if (url) info.append(element('i', '', 'arrow'));
    const icon = icons.includes(item.icon) ? item.icon : icons[index % icons.length];
    const art = element('div', '', 'art ' + icon);
    const image = element('img');
    image.alt = '';
    image.loading = 'lazy';
    image.src = 'media/' + icon + '.svg';
    art.append(image);
    row.append(info, art);
    return row;
  }

  function select(id) {
    for (const tab of tabs) {
      const active = tab.id === id;
      tab.setAttribute('aria-selected', active);
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
    document.querySelectorAll('.nav__link').forEach((a) => {
      if (a.hash === '#' + id && location.hash === a.hash) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  for (const [index, tab] of tabs.entries()) {
    const entries = (data[tab.id] || []).filter((item) => item.title);
    tab.querySelector('span').textContent = String(entries.length).padStart(2, '0');
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    if (!entries.length) {
      panel.append(card({ title: 'No ' + tab.id + ' yet.', icon: index ? 'bolt' : 'planet' }, 0));
    } else {
      panel.append(...entries.map(card));
    }
    tab.onclick = () => {
      history.replaceState(null, '', '#' + tab.id);
      select(tab.id);
    };
    tab.onkeydown = (event) => {
      const key = event.key;
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return;
      event.preventDefault();
      const next = key === 'Home' ? tabs[0] : key === 'End' ? tabs.at(-1) : tabs[1 - index];
      next.focus();
      next.click();
    };
  }
  function sync() {
    if (tabs.some((tab) => location.hash === '#' + tab.id)) select(location.hash.slice(1));
    else document.querySelectorAll('.nav__link').forEach((a) => a.removeAttribute('aria-current'));
  }
  window.addEventListener('hashchange', sync);
  sync();
})();

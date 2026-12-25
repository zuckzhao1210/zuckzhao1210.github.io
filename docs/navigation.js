(() => {
  const header = document.querySelector('.nav');
  const bar = header.querySelector('nav');
  bar.replaceChildren(bar.querySelector('.nav__logo'));
  function group(key, label, secondary, href) {
    return `<div class="nav__item">
<a class="nav__link" href="${key}.html">${label}</a>
<button class="disclose" aria-controls="fly-${key}" aria-expanded="false" aria-label="${label} menu"><i class="arrow down"></i></button>
<div class="flyout" id="fly-${key}" hidden><a href="${key}.html">All ${key}<i class="arrow"></i></a><a href="${href}">${secondary}<i class="arrow"></i></a></div></div>`;
  }
  bar.insertAdjacentHTML(
    'beforeend',
    `
<button class="nav__toggle" aria-label="Menu" aria-controls="sections" aria-expanded="false"><span></span></button>
<div id="sections">
${group('projects', 'Projects', 'By topic', 'topics.html?type=projects')}
${group('notes', 'Notes', 'Archive', 'archive.html')}
<a href="blog.html" class="nav__link">Blog</a>
<a href="topics.html" class="nav__link">Topics</a>
<a href="about.html" class="nav__link mobile-about">About me</a>
</div>
<button class="search-btn" aria-label="Search" aria-haspopup="dialog" aria-keyshortcuts="/">
<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 1h8v2h2v2h2v7h-2v2h2v2h2v2h2v2h-4v-2h-2v-2h-2v-1H4v-2H2v-2H0V5h2V3h2zM5 3v2H3v6h2v2h6v-2h2V5h-2V3z"/></svg></button>
<button class="theme-toggle" type="button" data-theme-toggle aria-label="Toggle theme"></button>
<button class="language" type="button" data-language></button>
<a class="nav-cta" href="about.html">About me <i class="arrow"></i></a>`
  );
  document.querySelector('footer').innerHTML = `
      <div class="wrap foot-links">
        <span data-name>Bilgewater</span>
        <a class="admin-link" href="admin/">Admin</a>
        <a class="rss-link" href="feed.xml">RSS</a>
        <a class="back-to-top" href="#top">Back to top <i class="arrow up"></i></a>
      </div>
      <div class="signature wrap" aria-hidden="true">
        <img src="media/captain.png" width="36" height="36" alt="" /><span data-name>Bilgewater</span>
      </div>
      <div class="sunset" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    `;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<dialog aria-label="Search" id="search">
<div class="query"><input type="search" autofocus placeholder="Search" aria-label="Search site" autocomplete="off"><button aria-label="Close search">Esc</button></div>
<div id="results" aria-live="polite"></div></dialog>`
  );
  i18n.bind(header);
  i18n.bind(document.querySelector('footer'));
  i18n.bind(document.querySelector('#search'));
  i18n.renderLanguage();
  // Theme switcher (follows system preference until explicitly toggled)
  const themeKey = 'bilgewater.theme';
  const themeMedia = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
  const themeBtn = bar.querySelector('[data-theme-toggle]');
  let savedTheme = null;
  try {
    const v = localStorage.getItem(themeKey);
    if (v === 'dark' || v === 'light') savedTheme = v;
  } catch {}
  const currentTheme = () => savedTheme || (themeMedia?.matches ? 'dark' : 'light');
  const sunIcon =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
  const moonIcon =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
  function applyTheme() {
    const theme = currentTheme();
    document.documentElement.dataset.theme = theme;
    if (themeBtn) {
      themeBtn.innerHTML = theme === 'dark' ? sunIcon : moonIcon;
      themeBtn.setAttribute(
        'aria-label',
        i18n.t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
      );
      themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
    }
  }
  if (themeBtn) {
    themeBtn.onclick = () => {
      savedTheme = currentTheme() === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(themeKey, savedTheme);
      } catch {}
      applyTheme();
    };
  }
  themeMedia?.addEventListener?.('change', () => {
    if (!savedTheme) applyTheme();
  });
  i18n.watch(applyTheme);
  // Optional cookieless analytics (enabled only when configured in content.js)
  const analytics = window.homepage?.analytics;
  if (analytics?.cloudflareToken) {
    const s = document.createElement('script');
    s.defer = true;
    s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.dataset.cfBeacon = JSON.stringify({ token: analytics.cloudflareToken });
    document.head.append(s);
  }
  if (analytics?.goatcounter) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = analytics.goatcounter;
    document.head.append(s);
  }
  const { page, section } = document.querySelector('main').dataset;
  const active =
    { archive: 'notes', post: section || 'notes', project: 'projects', note: 'notes' }[page] || page;
  if (active === 'blog') document.querySelector('.admin-link').href = 'admin/?write=blog';
  for (const a of bar.querySelectorAll('a')) {
    if (a.getAttribute('href') === active + '.html')
      a.setAttribute('aria-current', active === page ? 'page' : 'location');
  }
  const items = [...header.querySelectorAll('.nav__item')];
  const desktop = matchMedia('(min-width: 851px)');
  let opened;
  let hoverOnly = false;
  function expand(next, hovering = false) {
    hoverOnly = hovering;
    for (const item of items) {
      item.querySelector('.disclose').setAttribute('aria-expanded', item === next);
      item.querySelector('.flyout').hidden = item !== next;
    }
    opened = next;
  }
  for (const item of items) {
    const button = item.querySelector('.disclose');
    const submenu = item.querySelector('.flyout');
    item.addEventListener('pointerenter', (event) => {
      if (desktop.matches && event.pointerType === 'mouse' && opened !== item) expand(item, true);
    });
    item.addEventListener('pointerleave', (event) => {
      if (
        desktop.matches &&
        event.pointerType === 'mouse' &&
        !item.contains(document.activeElement) &&
        opened === item
      )
        expand();
    });
    button.onclick = () => expand(opened === item && !hoverOnly ? null : item);
    item.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      expand(item);
      const links = [...submenu.querySelectorAll('a')];
      const index = links.indexOf(e.target);
      const forward = e.key === 'ArrowDown';
      links[
        index < 0
          ? forward
            ? 0
            : links.length - 1
          : (index + (forward ? 1 : -1) + links.length) % links.length
      ].focus();
    });
  }
  document.addEventListener('focusin', (e) => {
    if (opened && !opened.contains(e.target)) expand();
  });
  document.addEventListener('pointerdown', (e) => {
    if (opened && !opened.contains(e.target)) expand();
  });

  const toggle = bar.querySelector('.nav__toggle');
  const dialog = document.querySelector('#search');
  function closeMenu() {
    expand();
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.onclick = () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    expand();
    toggle.setAttribute('aria-expanded', !open);
  };
  desktop.addEventListener('change', closeMenu);
  for (const event of ['pointerdown', 'focusin'])
    document.addEventListener(event, (e) => {
      if (!header.contains(e.target)) closeMenu();
    });
  window.addEventListener('pageshow', () => {
    closeMenu();
    dialog.close();
  });
  function search() {
    closeMenu();
    dialog.showModal();
    const input = dialog.querySelector('input');
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  }
  bar.querySelector('.search-btn').onclick = search;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  document.addEventListener('keydown', (e) => {
    if (dialog.open) return;
    if (e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      search();
    }
    if (e.key !== 'Escape') return;
    if (opened) {
      const parent = opened;
      expand();
      parent.querySelector('button').focus();
    } else if (toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      toggle.focus();
    }
  });
})();

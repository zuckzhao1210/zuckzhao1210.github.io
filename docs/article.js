document.addEventListener('DOMContentLoaded', () => {
  const markdown = document.querySelector('.markdown');
  if (!markdown) return;
  decorateStory(markdown, i18n.watch);
  const top = document.querySelector('.foot-links .back-to-top');
  if (top) top.href = location.pathname + '#top';

  // Reading word count and estimated time
  const readingMeta = document.querySelector('.reading-meta');
  if (readingMeta) {
    const words = Number(readingMeta.dataset.words) || 0;
    const minutes = Number(readingMeta.dataset.minutes) || 1;
    i18n.watch(() => {
      readingMeta.textContent =
        i18n.lang === 'zh'
          ? `${words.toLocaleString()} 字 · 约 ${minutes} 分钟`
          : `${words.toLocaleString()} words · ${minutes} min read`;
    });
  }

  // Mobile TOC and post pager i18n
  const mobileToc = document.querySelector('.mobile-toc');
  if (mobileToc) {
    const summary = mobileToc.querySelector('summary');
    const nav = mobileToc.querySelector('nav');
    i18n.watch(() => {
      if (summary) summary.textContent = i18n.t('Contents');
      if (nav) nav.setAttribute('aria-label', i18n.t('Contents'));
    });
    mobileToc.addEventListener('click', (e) => {
      if (e.target.closest('a')) mobileToc.open = false;
    });
  }
  const pager = document.querySelector('.post-pager');
  if (pager) {
    i18n.watch(() => {
      pager.setAttribute('aria-label', i18n.t('Adjacent posts'));
      for (const el of pager.querySelectorAll('[data-pager]')) {
        el.textContent = i18n.t(el.dataset.pager === 'prev' ? 'Previous' : 'Next');
      }
    });
  }

  // Code block copy buttons
  for (const pre of markdown.querySelectorAll('pre')) {
    const b = document.createElement('button');
    let label = 'Copy';
    const show = (value) => {
      label = value;
      b.textContent = i18n.t(value);
    };
    i18n.watch(() => show(label));
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code').textContent);
        show('Copied');
      } catch {
        show('Select to copy');
      }
      setTimeout(() => show('Copy'), 1600);
    };
    pre.prepend(b);
  }

  // Heading anchor copy buttons
  const headings = [...markdown.querySelectorAll('h2[id], h3[id]')];
  for (const heading of headings) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'heading-anchor';
    btn.textContent = '#';
    let copied = false;
    const syncLabel = () => {
      const tip = i18n.t(copied ? 'Link copied' : 'Copy section link');
      btn.setAttribute('aria-label', tip);
      btn.title = tip;
    };
    i18n.watch(syncLabel);
    btn.onclick = async () => {
      const url = location.origin + location.pathname + '#' + heading.id;
      try {
        history.replaceState(null, '', '#' + heading.id);
      } catch {}
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
        btn.textContent = '✓';
        syncLabel();
        setTimeout(() => {
          copied = false;
          btn.textContent = '#';
          syncLabel();
        }, 1600);
      } catch {}
    };
    heading.append(btn);
  }

  // TOC ScrollSpy
  const tocLinks = [...document.querySelectorAll('.read-grid nav a[href*="#"]')];
  if (headings.length && tocLinks.length) {
    const byId = new Map();
    for (const a of tocLinks) {
      const id = a.getAttribute('href').split('#')[1];
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push(a);
    }
    let currentId = '';
    const activate = (id) => {
      if (!id || id === currentId) return;
      currentId = id;
      for (const a of tocLinks) a.removeAttribute('aria-current');
      for (const a of byId.get(id) || []) a.setAttribute('aria-current', 'true');
    };
    const updateActive = () => {
      const offset = 96;
      let active = headings[0].id;
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= offset) active = h.id;
        else break;
      }
      activate(active);
    };
    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(updateActive, {
        rootMargin: '-72px 0px -70% 0px',
        threshold: [0, 1],
      });
      headings.forEach((h) => observer.observe(h));
    }
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  // Image lightbox
  const zoomables = [...document.querySelectorAll('.markdown img, .page-head .story-cover')];
  if (zoomables.length) {
    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'lightbox-close';
    closeBtn.textContent = '×';
    const figure = document.createElement('figure');
    const preview = document.createElement('img');
    const caption = document.createElement('figcaption');
    figure.append(preview, caption);
    dialog.append(closeBtn, figure);
    document.body.append(dialog);
    i18n.watch(() => closeBtn.setAttribute('aria-label', i18n.t('Close image')));
    const close = () => dialog.open && dialog.close();
    closeBtn.onclick = close;
    dialog.onclick = (e) => {
      if (e.target === dialog) close();
    };
    for (const img of zoomables) {
      img.classList.add('zoomable');
      img.tabIndex = 0;
      const open = () => {
        preview.src = img.currentSrc || img.src;
        preview.alt = img.alt || '';
        caption.textContent = img.alt || '';
        caption.hidden = !img.alt;
        dialog.showModal();
      };
      img.addEventListener('click', open);
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    }
  }

  // Optional Giscus comments (enabled when window.homepage.comments is configured)
  const commentsCfg = window.homepage?.comments;
  if (commentsCfg?.repo && commentsCfg?.repoId && commentsCfg?.category && commentsCfg?.categoryId) {
    const col = document.querySelector('.article-col') || markdown.parentElement;
    const host = document.createElement('section');
    host.className = 'post-comments';
    const title = document.createElement('h2');
    title.className = 'comments-head';
    const badge = document.createElement('img');
    badge.className = 'harbor-badge';
    badge.src = 'media/icons/lantern.png';
    badge.alt = '';
    badge.width = 24;
    badge.height = 24;
    const label = document.createElement('span');
    title.append(badge, label);
    host.append(title);
    i18n.watch(() => {
      const text = i18n.t('Comments');
      label.textContent = text;
      host.setAttribute('aria-label', text);
    });
    const giscusTheme = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      if (location.protocol === 'https:') {
        return location.origin + (dark ? '/giscus-dark.css' : '/giscus-light.css');
      }
      return dark ? 'dark_dimmed' : 'light';
    };
    const giscusLang = () => (i18n.lang === 'zh' ? 'zh-CN' : 'en');
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.repo = commentsCfg.repo;
    script.dataset.repoId = commentsCfg.repoId;
    script.dataset.category = commentsCfg.category;
    script.dataset.categoryId = commentsCfg.categoryId;
    script.dataset.mapping = commentsCfg.mapping || 'pathname';
    script.dataset.strict = '0';
    script.dataset.reactionsEnabled = '1';
    script.dataset.emitMetadata = '0';
    script.dataset.inputPosition = commentsCfg.inputPosition || 'bottom';
    script.dataset.theme = giscusTheme();
    script.dataset.lang = giscusLang();
    script.dataset.loading = 'lazy';
    host.append(script);
    col.append(host);
    const syncGiscus = () => {
      const iframe = host.querySelector('iframe.giscus-frame');
      iframe?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme: giscusTheme(), lang: giscusLang() } } },
        'https://giscus.app'
      );
    };
    if (typeof MutationObserver === 'function') {
      new MutationObserver(syncGiscus).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'lang'],
      });
    }
  }
});

'use strict';
const i18n = (() => {
  const key = 'bilgewater.language';
  const original = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  let lang = original;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'en' || saved === 'zh') lang = saved;
  } catch {
    // When storage is disabled the switch still works on this page.
  }
  const translations = new Map();
  const updates = [];
  function t(text) {
    return lang === original ? text : translations.get(text) ?? text;
  }
  function watch(render) {
    updates.push(render);
    render();
  }
  // Bind only the interface shell before inserting user data. Never traverse
  // published content, uploaded Markdown, a draft or an editor preview.
  function bind(root) {
    const labels = [];
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (el.matches('script, style, noscript, [data-language], [data-name]')) continue;
      for (const attr of ['aria-label', 'placeholder', 'alt', 'title']) {
        const value = el.getAttribute(attr);
        if (translations.has(value)) labels.push(() => el.setAttribute(attr, t(value)));
      }
      for (const child of el.childNodes) {
        if (child.nodeType !== 3) continue;
        const text = child.data;
        const value = text.trim();
        if (translations.has(value)) labels.push(() => { child.data = text.replace(value, () => t(value)); });
      }
    }
    watch(() => labels.forEach(render => render()));
  }
  function renderLanguage() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    for (const b of document.querySelectorAll('[data-language]')) {
      b.textContent = lang === 'zh' ? 'EN' : '中文';
      b.lang = lang === 'zh' ? 'en' : 'zh-CN';
      b.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到中文');
    }
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-language]')) return;
    lang = lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem(key, lang); } catch { /* Per-page preference only. */ }
    renderLanguage();
    updates.forEach(render => render());
  });
  renderLanguage();
  return {
    get lang() { return lang; },
    add(messages) {
      for (const [source, target] of Object.entries(messages)) translations.set(source, target);
    },
    t, watch, bind, renderLanguage,
  };
})();

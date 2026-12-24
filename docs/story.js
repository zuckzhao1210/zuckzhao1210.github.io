'use strict';
// Keep callouts as standard Markdown blockquotes in the source.
function decorateStory(root) {
  const hints = {
    NOTE: ['compass', '笔记'],
    TIP: ['lantern', '提示'],
    IMPORTANT: ['cards', '重点'],
    WARNING: ['keg', '注意'],
    CAUTION: ['cutlass', '警告'],
  };
  for (const quote of root.querySelectorAll('blockquote')) {
    const first = quote.firstElementChild?.firstChild;
    if (first?.nodeType !== Node.TEXT_NODE) continue;
    const match = first.data.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
    if (!match) continue;
    const type = match[1].toUpperCase();
    const [icon, label] = hints[type];
    const head = document.createElement('strong');
    const img = new Image();
    img.alt = '';
    img.src = new URL('icons/' + icon + '.png', document.querySelector('link[rel=icon]').href).href;
    head.append(img, label);
    first.deleteData(0, match[0].length);
    quote.dataset.callout = type;
    quote.prepend(head);
  }
}

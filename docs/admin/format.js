'use strict';
function countWords() {
  const count = Array.from(bodyInput.value.replace(/\s/g, '')).length;
  $('#wordCount').textContent = count.toLocaleString() + ' 字';
}
function insertText(before, fallback = '', after = '', block = false) {
  const box = bodyInput;
  const start = box.selectionStart,
    end = box.selectionEnd;
  const selected = box.value.slice(start, end);
  const text = selected || fallback;
  if (block && start && !box.value.slice(0, start).endsWith('\n\n')) before = '\n\n' + before;
  if (block && end < box.value.length) after += '\n\n';
  if (!fallback && block) {
    box.setRangeText(before + after, start, start, 'end');
    box.focus();
    countWords();
    $('#draftStatus').textContent = '';
    return;
  }
  box.focus();
  box.setRangeText(before + text + after, start, end, 'end');
  const at = start + before.length;
  if (!selected && text) box.setSelectionRange(at, at + text.length);
  countWords();
  $('#draftStatus').textContent = '';
}
function formatButton(label, glyph, action) {
  const button = node('button', '');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  if (glyph.startsWith('M')) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('d', glyph);
    svg.append(path);
    button.append(svg);
  } else button.textContent = glyph;
  button.onmousedown = (e) => e.preventDefault();
  button.onclick = action;
  $('#format').append(button);
  return button;
}
const formats = [
  ['标题', 'H₂', '## ', '小标题', '', true],
  ['加粗', 'M7 4h6a4 4 0 0 1 0 8H7zm0 8h7a4 4 0 0 1 0 8H7z', '**', '粗体', '**'],
  ['斜体', 'M11 4h9M4 20h9M15 4 9 20', '*', '斜体', '*'],
  ['删除线', 'M18 7c0-5-12-5-12 0 0 2 2 3 6 5M3 12h18M6 17c0 5 12 5 12 0', '~~', '删除线', '~~'],
  ['引用', 'M4 6h6v6l-4 6H4l3-6H4zM14 6h6v6l-4 6h-2l3-6h-3z', '> ', '引用', '', true],
  ['列表', 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5', '- ', '列表项', '', true],
  [
    '链接',
    'M10 14l4-4M7 11 5 13a4 4 0 0 0 6 6l3-3M10 8l3-3a4 4 0 0 1 6 6l-2 2',
    '[',
    '链接文字',
    '](https://)',
  ],
  ['代码块', 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16', '```\n', '代码', '\n```', true],
  ['公式', '∑', '$', 'x^2', '$'],
  [
    '表格',
    'M3 4h18v16H3zM3 10h18M3 15h18M12 10v10',
    '| 列一 | 列二 |\n| --- | --- |\n| ',
    '内容',
    ' | 内容 |',
    true,
  ],
  ['提示块', 'M8 17v-2a7 7 0 1 1 8 0v2zM9 21h6', '> [!TIP]\n> ', '提示内容', '', true],
  ['分隔线', 'M4 12h16', '---', '', '', true],
];
for (const [label, glyph, ...args] of formats) formatButton(label, glyph, () => insertText(...args));
formatButton('插入图片', 'M3 3h18v18H3zM3 18l7-7 5 5 3-3 3 3M15 8h1', null).id = 'imageTool';
const emojis = $('#emoji');
const toggle = formatButton(
  '表情与符号',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9v1M15 9v1',
  () => {
    emojis.hidden = !emojis.hidden;
    toggle.setAttribute('aria-expanded', !emojis.hidden);
  }
);
for (const symbol of [
  '💡',
  '📌',
  '🧭',
  '🔥',
  '⭐',
  '✅',
  '⚠️',
  '❌',
  '🤖',
  '🧠',
  '🛠️',
  '🚀',
  '😊',
  '👍',
  '🎉',
  '❤️',
]) {
  const b = node('button', symbol);
  b.type = 'button';
  b.onclick = () => {
    insertText(symbol);
    toggle.click();
  };
  emojis.append(b);
}
writer.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return;
  const format = { b: 1, i: 2, k: 6 }[e.key.toLowerCase()];
  if (format && e.target === bodyInput) {
    e.preventDefault();
    insertText(...formats[format].slice(2));
  }
  if (e.key.toLowerCase() === 's') {
    e.preventDefault();
    $('#writer .save-local').click();
  }
});
writer.oninput = () => {
  countWords();
  $('#draftStatus').textContent = '';
};
if (new URLSearchParams(location.search).get('write') === 'blog') compose();

'use strict';
const popup = $('#popup');
const main = $('#editor');
function icon(el, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', 'vendor/icons.svg#' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  el.prepend(svg);
}
for (const el of document.querySelectorAll('[data-icon]')) icon(el, el.dataset.icon);
function refresh() {
  clearTimeout(previewTimer);
  if (!active?.loaded) return;
  renderMarkdown(active);
  renderPreview(active);
}
function setView(view) {
  main.dataset.view = view;
  for (const button of $('#views').children)
    button.setAttribute('aria-pressed', button.dataset.view === view);
  if (view !== 'edit') refresh();
}
for (const item of $('#views').children) item.onclick = () => setView(item.dataset.view);
$('#focus').onclick = () => {
  const focus = main.classList.toggle('focused');
  $('#focus').setAttribute('aria-pressed', focus);
  if (focus) {
    panels('library', false);
    panels('meta', false);
  } else layout();
};
bodyInput.addEventListener('scroll', () => {
  if (main.dataset.view !== 'split') return;
  const view = $('#preview');
  const range = bodyInput.scrollHeight - bodyInput.clientHeight;
  if (range > 0) view.scrollTop = ((view.scrollHeight - view.clientHeight) * bodyInput.scrollTop) / range;
});
function count() {
  $('#wordCount').textContent =
    Array.from(bodyInput.value.replace(/\s/g, '')).length.toLocaleString() + ui(' 字');
}
function resetEditor() {
  active.undo ??= [];
  active.redo ??= [];
  count();
  syncHistory();
  if (main.dataset.view === 'read') setView('edit');
}
function state() {
  return { text: bodyInput.value, start: bodyInput.selectionStart, end: bodyInput.selectionEnd };
}
function syncHistory() {
  $('#undo').disabled = !active.undo.length;
  $('#redo').disabled = !active.redo.length;
}
function update() {
  active.body = bodyInput.value;
  changed();
  count();
  syncHistory();
  clearTimeout(previewTimer);
  previewTimer = setTimeout(refresh, 240);
}
function remember(before) {
  if (before.text === bodyInput.value) return;
  active.undo.push(before);
  if (active.undo.length > 100) active.undo.shift();
  active.redo.length = 0;
  update();
}
function travel(from, to) {
  const prev = active[from].pop();
  if (!prev) return;
  active[to].push(state());
  bodyInput.value = prev.text;
  bodyInput.focus();
  bodyInput.setSelectionRange(prev.start, prev.end);
  update();
}
let beforeInput, composition;
bodyInput.oncompositionstart = () => (composition = state());
bodyInput.oncompositionend = () => {
  remember(composition);
  composition = null;
};
bodyInput.onbeforeinput = (e) => {
  if (/^history/.test(e.inputType)) {
    e.preventDefault();
    e.inputType === 'historyUndo' ? undo() : redo();
    return;
  }
  beforeInput = state();
};
bodyInput.oninput = () => {
  if (!composition) remember(beforeInput || { text: active.body, start: 0, end: 0 });
  beforeInput = null;
};
function replace(
  value,
  start = bodyInput.selectionStart,
  end = bodyInput.selectionEnd,
  offset = value.length,
  length = 0
) {
  const before = state();
  bodyInput.focus();
  bodyInput.setRangeText(value, start, end, 'end');
  bodyInput.setSelectionRange(start + offset, start + offset + length);
  remember(before);
}
const selection = () => bodyInput.value.slice(bodyInput.selectionStart, bodyInput.selectionEnd);
function wrap(left, hint, right = left, block = false) {
  const { text, start, end } = state(),
    sel = selection();
  if (
    !block &&
    start >= left.length &&
    text.slice(start - left.length, start) === left &&
    text.slice(end, end + right.length) === right
  ) {
    replace(sel, start - left.length, end + right.length, 0, sel.length);
    return;
  }
  if (block) {
    if (start && !text.slice(0, start).endsWith('\n\n')) left = '\n\n' + left;
    if (end < text.length) right += '\n\n';
  }
  const content = sel || ui(hint);
  replace(left + content + right, start, end, left.length, content.length);
}
function block(markup) {
  const { text, start } = state();
  replace((start ? '\n\n' : '') + markup + '\n\n', start, start);
}
function lines(convert) {
  const { text, start, end } = state();
  const a = text.slice(0, start).lastIndexOf('\n') + 1;
  const b = text.indexOf('\n', Math.max(start, end - 1));
  const value = text
    .slice(a, b < 0 ? text.length : b)
    .split('\n')
    .map(convert)
    .join('\n');
  replace(value, a, b < 0 ? text.length : b, value.length);
}
function clear() {
  const clean = (line) =>
    line
      .replace(/^(?:#{1,6} |>\s?|[-*+] |\d+\. )/, '')
      .replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/(\*\*|~~|__|`|\*)(.+?)\1/g, '$2');
  if (selection()) replace(selection().split('\n').map(clean).join('\n'));
  else lines(clean);
}
function menu(button, options, cls = '') {
  popup.className = cls;
  popup.replaceChildren();
  for (const [label, action] of options) {
    const b = node('button', ui(label));
    b.onclick = () => {
      popup.hidePopover();
      action(button);
    };
    popup.append(b);
  }
  popup.showPopover();
  const r = button.getBoundingClientRect();
  popup.style.left = Math.max(6, Math.min(innerWidth - popup.offsetWidth - 6, r.left)) + 'px';
  popup.style.top = Math.max(6, Math.min(innerHeight - popup.offsetHeight - 6, r.bottom + 6)) + 'px';
}
function ask(title, fields, done) {
  const dialog = $('#insert');
  $('#insert h2').textContent = ui(title);
  $('#fields').replaceChildren();
  const inputs = fields.map(([name, value, type = 'text']) => {
    const label = node('label', ui(name));
    const input = node('input', '');
    input.type = type;
    input.value = value;
    if (type === 'number') {
      input.min = 1;
      input.required = true;
    }
    if (type === 'url') {
      input.pattern = 'https?://.+';
      input.required = true;
    }
    label.append(input);
    $('#fields').append(label);
    return input;
  });
  $('#cancelInsert').onclick = () => dialog.close();
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    dialog.close();
    done(...inputs.map((i) => i.value));
  };
  dialog.showModal();
  inputs[0].select();
}
function link() {
  ask(
    '插入链接',
    [
      ['链接文字', selection()],
      ['网址', 'https://', 'url'],
    ],
    (label, url) => replace('[' + (label || url).replace(/[\[\]]/g, '') + '](<' + new URL(url).href + '>)')
  );
}
function table() {
  ask(
    '插入表格',
    [
      ['列数', 3, 'number'],
      ['正文行数', 2, 'number'],
    ],
    (columns, rows) => {
      const row = (value) => '| ' + Array.from({ length: +columns }, (_, i) => value(i)).join(' | ') + ' |';
      block(
        [
          row((i) => ui('列 ') + (i + 1)),
          row(() => '---'),
          ...Array.from({ length: +rows }, () => row(() => ' ')),
        ].join('\n')
      );
    }
  );
}
function note() {
  const { text, end } = state();
  let i = 1;
  while (text.includes('[^' + i + ']')) i++;
  const mark = '[^' + i + ']';
  const hint = ui('注释内容');
  const result = text.slice(0, end) + mark + text.slice(end) + '\n\n' + mark + ': ' + hint;
  replace(result, 0, text.length, result.length - hint.length, hint.length);
}
function outline(b) {
  const { text } = state();
  const tokens = window.markdownit().parse(text, {});
  const options = [];
  for (const [i, t] of tokens.entries())
    if (t.type === 'heading_open') {
      const pos = text
        .split('\n')
        .slice(0, t.map[0])
        .reduce((total, line) => total + line.length + 1, 0);
      options.push([
        t.tag.toUpperCase() + '   ' + tokens[i + 1].content,
        () => {
          bodyInput.focus();
          bodyInput.setSelectionRange(pos, pos);
          bodyInput.scrollTop = (bodyInput.scrollHeight * pos) / text.length;
        },
      ]);
    }
  if (options.length) menu(b, options);
  else message(ui('正文暂无标题'));
}

async function optimizeImage(file) {
  if (
    !file ||
    file.size < 80 * 1024 ||
    !/\.(?:png|jpe?g)$/i.test(file.name) ||
    typeof createImageBitmap !== 'function'
  ) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxEdge = 2048;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    const nextName = file.name.replace(/\.(?:png|jpe?g)$/i, '.webp');
    return new File([blob], nextName, { type: 'image/webp', lastModified: file.lastModified });
  } catch {
    return file;
  }
}

function insertFile(file) {
  const picture = supported.test(file.name);
  if (!picture && !/\.(mp4|webm|pdf|zip|docx?|xlsx?|pptx?|csv|txt)$/i.test(file.name))
    return message(ui('不支持该文件格式 · ') + file.name);
  const target = active;
  const key = 'asset-' + crypto.randomUUID() + '.' + file.name.split('.').pop().toLowerCase();
  target.attachments.set(key, file);
  block((picture ? '!' : '') + '[' + file.name.replace(/[\[\]\\\n]/g, '') + '](' + key + ')');
  if (picture) {
    optimizeImage(file).then((optimized) => {
      if (optimized !== file && target.attachments?.get(key) === file) {
        target.attachments.set(key, optimized);
        if (active === target) refresh();
      }
    });
  }
}
function pick(accept) {
  const input = $('#upload'),
    target = active;
  input.accept = accept;
  input.value = '';
  input.onchange = () => {
    if (target === active) [...input.files].forEach(insertFile);
  };
  input.click();
}
bodyInput.onpaste = (e) => {
  const files = [...e.clipboardData.files];
  if (files.length) {
    e.preventDefault();
    files.forEach(insertFile);
  }
};
const undo = () => travel('undo', 'redo'),
  redo = () => travel('redo', 'undo');
const bold = () => wrap('**', '粗体'),
  italic = () => wrap('*', '斜体');
const tools = [
  ['undo-2', '撤销', undo, 'undo'],
  ['redo-2', '重做', redo, 'redo'],
  ['eraser', '清格式', clear],
  [
    'heading',
    '标题',
    (b) =>
      menu(
        b,
        ['正文', '一级标题', '二级标题', '三级标题', '四级标题', '五级标题', '六级标题'].map((label, i) => [
          label,
          () => lines((l) => (i ? '#'.repeat(i) + ' ' : '') + l.replace(/^#{1,6}\s+/, '')),
        ])
      ),
  ],
  ['bold', '加粗', bold],
  ['italic', '斜体', italic],
  [
    'list',
    '列表',
    (b) =>
      menu(
        b,
        ['无序列表', '有序列表'].map((label, i) => [
          label,
          () => lines((l, j) => (i ? j + 1 + '. ' : '- ') + l.replace(/^(\d+\.|[-+*]) /, '')),
        ])
      ),
  ],
  ['list-tree', '目录', outline],
  ['quote', '引用', () => lines((l) => '> ' + l)],
  ['minus', '分隔线', () => block('---')],
  [
    'code-xml',
    '代码块',
    () => ask('代码块', [['语言', '']], (lang) => wrap('```' + lang.trim() + '\n', '代码', '\n```', true)),
  ],
  ['brackets', '注释', note],
  ['image', '图片', () => pick('.jpg,.jpeg,.png,.gif,.webp,.avif')],
  ['video', '视频', () => pick('.mp4,.webm')],
  [
    'smile',
    '表情',
    (b) =>
      menu(
        b,
        Array.from('😀😆🥰🤩🥳😅😎🤔🙃😭👏👍🐳🐙🦜🦀⚓⛵💡📌🔥⭐✅🚀').map((x) => [x, () => replace(x)]),
        'symbols'
      ),
  ],
  ['link', '链接', link],
  [
    'sigma',
    '公式',
    (b) =>
      menu(b, [
        ['行内公式', () => wrap('$', 'x^2')],
        ['独立公式', () => wrap('$$\n', 'x^2', '\n$$', true)],
      ]),
  ],
  ['table', '表格', table],
  ['paperclip', '附件', () => pick('.pdf,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt')],
  [
    'file-up',
    '导入',
    (b) =>
      menu(b, [
        ['Markdown 文件', () => $('#import').click()],
        ['本地文件夹', () => $('#folder').click()],
      ]),
  ],
  ['history', '备份', () => openManager('draft')],
  ['strikethrough', '删除线', () => wrap('~~', '删除线')],
  ['code-xml', '行内代码', () => wrap('`', '代码')],
  ['quote', '提示块', () => wrap('> [!TIP]\n> ', '提示内容', '', true)],
  ['download', '导出 Markdown', download],
];
const bar = $('#format');
function makeTool([glyph, label, action, id]) {
  const button = node('button', label);
  if (id) button.id = id;
  button.setAttribute('aria-label', label);
  icon(button, glyph);
  button.onclick = () => action(button);
  bar.append(button);
  return button;
}
const buttons = tools.slice(0, 21).map(makeTool);
let countVisible;
const more = makeTool([
  'ellipsis',
  '更多',
  (b) =>
    menu(
      b,
      tools.slice(countVisible).map(([, label, action]) => [label, action])
    ),
]);
function fit() {
  if (!bar.clientWidth) return;
  countVisible = Math.max(
    0,
    Math.min(buttons.length, Math.floor((bar.clientWidth - 16) / more.offsetWidth) - 1)
  );
  buttons.forEach((b, i) => (b.hidden = i >= countVisible));
}
i18n.bind(bar);
i18n.watch(() => {
  if (active?.loaded) {
    for (const b of $('#iconChoices').children)
      b.setAttribute('aria-label', ui(harborIcons.names[b.dataset.key]));
    for (const f of library) {
      if (f.fresh) f.defaultTitle = f.section === 'blog' ? ui('未命名博客') : ui('未命名笔记');
    }
    $('#issue').textContent = issueLabel(active.issue);
    count();
    fill();
    renderPreview(active);
    if (active.dirty) $('#draftStatus').textContent = ui(active.autoSaved ? '已自动保存' : '未保存');
    else if ($('#draftStatus').textContent) $('#draftStatus').textContent = ui('已保存到本地');
  }
  fit();
});
new ResizeObserver(fit).observe(bar);
fit();
document.addEventListener('keydown', (e) => {
  if (!GitHub.connected || e.isComposing || $('dialog[open]') || busy) return;
  if (e.ctrlKey || e.metaKey) {
    const key = e.key.toLowerCase();
    const action =
      key === 's'
        ? () => $('#save').click()
        : e.target === bodyInput &&
          { b: bold, i: italic, k: link, z: e.shiftKey ? redo : undo, y: redo }[key];
    if (action) {
      e.preventDefault();
      action();
    }
  } else if (e.target === bodyInput) {
    if (e.key === 'Tab' && selection()) {
      e.preventDefault();
      lines((l) => (e.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l));
    }
    if (e.key === 'Enter' && !e.shiftKey && !selection()) {
      const { text, start } = state();
      const m = text
        .slice(0, start)
        .split('\n')
        .pop()
        .match(/^(\s*)([-*+>]|(\d+)\.) (.*)$/);
      if (m) {
        e.preventDefault();
        if (m[4]) replace('\n' + m[1] + (m[3] ? Number(m[3]) + 1 + '.' : m[2]) + ' ');
        else replace('', start - m[0].length, start);
      }
    }
  }
});
function enterStudio(posts) {
  setCatalog(posts);
  if (!active) compose(new URLSearchParams(location.search).get('write') === 'notes' ? 'notes' : 'blog');
  else refresh();
}

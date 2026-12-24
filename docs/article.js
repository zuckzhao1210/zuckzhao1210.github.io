document.addEventListener('DOMContentLoaded', () => {
  decorateStory(document.querySelector('.markdown'), i18n.watch);
  const top = document.querySelector('.foot-links .back-to-top');
  if (top) top.href = location.pathname + '#top';
  for (const pre of document.querySelectorAll('.markdown pre')) {
    const b = document.createElement('button');
    let label = 'Copy';
    const show = value => {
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
});

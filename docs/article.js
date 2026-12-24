document.addEventListener('DOMContentLoaded', () => {
  decorateStory(document.querySelector('.markdown'));
  const top = document.querySelector('.foot-links .back-to-top');
  if (top) top.href = location.pathname + '#top';
  for (const pre of document.querySelectorAll('.markdown pre')) {
    const b = document.createElement('button');
    b.textContent = '复制';
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code').textContent);
        b.textContent = '已复制';
      } catch {
        b.textContent = '复制失败';
      }
      setTimeout(() => (b.textContent = '复制'), 1600);
    };
    pre.prepend(b);
  }
});

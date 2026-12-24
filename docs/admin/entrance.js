'use strict';
const studioSession = (() => {
  const gate = document.querySelector('#entrance');
  const button = gate.querySelector('button');
  const label = button.querySelector('span');
  const status = gate.querySelector('[role=status]');
  let attempt,
    workspace,
    ready = false;

  function lock(text = '') {
    attempt?.abort();
    GitHub.disconnect();
    if (workspace) {
      workspace.inert = true;
      workspace.hidden = true;
      for (const dialog of workspace.querySelectorAll('dialog[open]')) dialog.close('cancel');
      for (const menu of workspace.querySelectorAll('[popover]:popover-open')) menu.hidePopover();
    }
    document.title = '登录 · 比尔吉沃特创作中心';
    gate.hidden = false;
    status.textContent = text;
  }

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = false;
      script.src = source.getAttribute('src');
      script.onload = resolve;
      script.onerror = () => reject(Error('创作中心加载失败，请刷新重试。'));
      document.head.append(script);
    });
  }
  async function start() {
    if (attempt) {
      attempt.abort();
      return;
    }
    const controller = new AbortController();
    attempt = controller;
    const { signal } = controller;
    label.textContent = '取消登录';
    status.textContent = '正在等待 GitHub 授权…';
    try {
      const candidate = await authorize(signal);
      signal.throwIfAborted();
      status.textContent = '正在核对账号和仓库权限…';
      const result = await GitHub.connect(candidate);
      signal.throwIfAborted();
      button.disabled = true;
      if (!ready) {
        status.textContent = '正在加载创作中心…';
        document.body.append(document.querySelector('#studioTemplate').content);
        workspace = document.querySelector('#workspace');
        const scripts = document.querySelector('#editorScripts').content.querySelectorAll('script');
        await Promise.all([...scripts].map(loadScript));
        if (typeof enterStudio !== 'function') throw Error('创作中心加载失败，请刷新重试。');
        ready = true;
      }
      signal.throwIfAborted();
      if (!GitHub.connected) throw Error('请重新登录。');
      enterStudio(result.posts);
      gate.hidden = true;
      workspace.hidden = false;
      workspace.inert = false;
      document.title = '比尔吉沃特创作中心';
    } catch (error) {
      const cancelled = signal.aborted;
      lock(cancelled ? '已取消登录。' : error.message);
      if (!cancelled && error.link) {
        const link = document.createElement('a');
        link.href = error.link;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = error.label;
        status.append(' ', link);
      }
    } finally {
      attempt = null;
      button.disabled = false;
      label.textContent = '使用 GitHub 登录';
      if (workspace && !ready) {
        label.textContent = '刷新重试';
        button.onclick = () => location.reload();
      }
    }
  }
  button.onclick = start;
  window.addEventListener('pagehide', () => lock());
  return { lock };
})();

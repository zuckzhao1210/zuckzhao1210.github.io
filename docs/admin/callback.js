'use strict';
(() => {
  let stateLabel = '正在返回管理页…';
  function show(label) {
    stateLabel = label;
    status.textContent = ui(label);
  }
  const params = new URLSearchParams(location.search);
  history.replaceState(null, '', location.pathname);
  const state = params.get('state');
  const status = document.querySelector('[role=status]');
  i18n.watch(() => {
    document.title = ui('GitHub 登录 · Bilgewater');
    show(stateLabel);
  });
  if (!/^[A-Za-z0-9_-]{43}$/.test(state)) {
    show('登录请求无效，请返回管理页重试。');
    return;
  }
  const channel = new BroadcastChannel('portfolio-login-' + state);
  channel.onmessage = (event) => {
    if (event.data === 'received') {
      channel.close();
      show('已返回管理页，可以关闭此窗口。');
      window.close();
    }
  };
  channel.postMessage({ code: params.get('code'), state, error: params.get('error') });
  setTimeout(() => {
    channel.close();
    show('请返回原管理页检查登录状态。');
  }, 5000);
})();

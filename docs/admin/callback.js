'use strict';
(() => {
  const params = new URLSearchParams(location.search);
  history.replaceState(null, '', location.pathname);
  const state = params.get('state');
  const status = document.querySelector('[role=status]');
  if (!/^[A-Za-z0-9_-]{43}$/.test(state)) {
    status.textContent = '登录请求无效，请返回管理页重试。';
    return;
  }
  const channel = new BroadcastChannel('portfolio-login-' + state);
  channel.onmessage = (event) => {
    if (event.data === 'received') {
      channel.close();
      status.textContent = '已返回管理页，可以关闭此窗口。';
      window.close();
    }
  };
  channel.postMessage({ code: params.get('code'), state, error: params.get('error') });
  setTimeout(() => {
    channel.close();
    status.textContent = '请返回原管理页检查登录状态。';
  }, 5000);
})();

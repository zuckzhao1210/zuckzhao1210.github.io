'use strict';
const oauthOrigin = 'https://portfolio-login-zuckzhao1210.zuckzhao1210.workers.dev';
async function authorize(signal) {
  const base64url = (bytes) =>
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');
  const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = random(),
    verifier = random();
  const popup = window.open('about:blank', '_blank', 'popup,width=620,height=760');
  if (!popup) throw Error(ui('浏览器拦截了 GitHub 登录窗口，请允许弹窗后重试。'));
  popup.opener = null;
  const channel = new BroadcastChannel('portfolio-login-' + state);
  try {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = base64url(new Uint8Array(hash));
    signal.throwIfAborted();
    const code = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(ui('登录超时，请重试。'))), 600000);
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          popup.close();
          reject(Error(ui('取消登录')));
        },
        { once: true }
      );
      channel.onmessage = (event) => {
        if (event.data?.state !== state) return;
        clearTimeout(timer);
        channel.postMessage('received');
        if (!event.data.code || event.data.error) reject(Error(ui('GitHub 授权未完成。')));
        else resolve(event.data.code);
      };
      popup.location.replace(oauthOrigin + '/login?' + new URLSearchParams({ state, challenge }));
    });
    const response = await fetch(oauthOrigin + '/exchange', {
      method: 'POST',
      signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, verifier }),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) {
      const reasons = {
        owner: ui('请使用 zuckzhao1210 登录。'),
        installation: ui('请为 zuckzhao1210 安装主页应用 zuckzhaopage。'),
        contents: ui('应用缺少 Contents 读写权限。请修改权限并批准更新。'),
        repository: ui('请仅授权 zuckzhao1210.github.io 仓库。'),
        authorization: ui('授权码无效或已过期，请重新登录。'),
      };
      const problem = Error(reasons[data.error] || ui('GitHub 登录服务暂时不可用，请稍后重试。'));
      if (data.error === 'installation' || data.error === 'repository') {
        problem.link = 'https://github.com/settings/apps/zuckzhaopage/installations';
        problem.label = ui('管理安装 ↗');
      } else if (data.error === 'contents') {
        problem.link = 'https://github.com/settings/apps/zuckzhaopage/permissions';
        problem.label = ui('配置权限 ↗');
      }
      throw problem;
    }
    return data.access_token;
  } finally {
    channel.close();
  }
}

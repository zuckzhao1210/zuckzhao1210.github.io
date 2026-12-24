'use strict';
const GitHub = (() => {
  const owner = 'zuckzhao1210',
    repo = owner + '/' + owner + '.github.io';
  const root = 'https://api.github.com';
  let token = '',
    base = null;
  async function api(path, method = 'GET', body, auth = token) {
    const headers = { Accept: 'application/vnd.github+json' };
    if (auth) headers.Authorization = 'Bearer ' + auth;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(root + path, {
      method,
      headers,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      if (response.status === 401) {
        disconnect();
        throw Error(ui('登录已过期，请重新登录。'));
      }
      if (response.status === 403)
        throw Error(ui('GitHub 拒绝访问，请检查仓库授权和 Contents 读写权限。') + (detail.message || ''));
      if (response.status === 409 || (response.status === 422 && method === 'PATCH'))
        throw Error(ui('远端版本已变化，请重新连接并核对文章。'));
      throw Error('GitHub ' + response.status + ' · ' + (detail.message || path));
    }
    return response.json();
  }
  const request = (path, ...args) => api('/repos/' + repo + path, ...args);
  const ref = async () => (await request('/git/ref/heads/main')).object.sha;
  async function connect(candidate) {
    const user = await api('/user', 'GET', null, candidate);
    if (user.login.toLowerCase() !== owner) throw Error(ui('请使用 ') + owner + ui(' 登录。'));
    const head = (await request('/git/ref/heads/main', 'GET', null, candidate)).object.sha;
    const file = await request('/contents/published/index.json?ref=' + head, 'GET', null, candidate);
    const posts = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0)))
    );
    token = candidate;
    base = { head, posts };
    return base;
  }
  function disconnect() {
    token = '';
    base = null;
  }
  function base64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  async function publish(entries, remove, progress) {
    const { head, posts } = base;
    if ((await ref()) !== head) throw Error(ui('远端已有新提交，请退出后重新登录，核对最新文章。'));
    const parent = await request('/git/commits/' + head);
    const changes = [];
    const next = [...posts];
    for (const { post, html, assets, metadataOnly } of entries) {
      const index = next.findIndex(p => p.slug === post.slug);
      if (metadataOnly && !remove) {
        if (index < 0) throw Error(ui('文章已不在仓库中。'));
        next[index] = post;
        continue;
      }
      if (index >= 0) next.splice(index, 1);
      const path = 'published/' + post.slug;
      let sha = null;
      if (!remove) {
        const tree = [{ path: 'body.html', mode: '100644', type: 'blob', content: html }];
        // A post replaces its entire directory. Reuse an unchanged cover from the reviewed revision.
        if (post.cover && !assets.has(post.cover)) {
          const previous = await request(
            '/contents/published/' +
              encodeURIComponent(post.slug) +
              '/' +
              encodeURIComponent(post.cover) +
              '?ref=' +
              head
          );
          tree.push({ path: post.cover, mode: '100644', type: 'blob', sha: previous.sha });
        }
        const uploaded = new Map();
        for (const [name, file] of assets) {
          if (uploaded.has(file)) {
            tree.push({ path: name, mode: '100644', type: 'blob', sha: uploaded.get(file) });
            continue;
          }
          progress(ui('正在上传资源 · ') + name);
          const blob = await request('/git/blobs', 'POST', {
            encoding: 'base64',
            content: await base64(file),
          });
          tree.push({ path: name, mode: '100644', type: 'blob', sha: blob.sha });
          uploaded.set(file, blob.sha);
        }
        const sub = await request('/git/trees', 'POST', { tree });
        sha = sub.sha;
        next.unshift(post);
      }
      changes.push({ path, mode: '040000', type: 'tree', sha });
    }
    next.sort((a, b) => b.date.localeCompare(a.date));
    changes.push({
      path: 'published/index.json',
      mode: '100644',
      type: 'blob',
      content: JSON.stringify(next, null, 2) + '\n',
    });
    progress(ui('正在提交文章…'));
    const tree = await request('/git/trees', 'POST', { base_tree: parent.tree.sha, tree: changes });
    if (tree.sha === parent.tree.sha) throw Error(ui('文章内容没有变化。'));
    const commit = await request('/git/commits', 'POST', {
      message: (remove ? 'Withdraw ' : entries.every(e => e.metadataOnly) ? 'Update metadata for ' : 'Publish ') + entries.length + ' portfolio note(s)',
      tree: tree.sha,
      parents: [head],
    });
    await request('/git/refs/heads/main', 'PATCH', { sha: commit.sha, force: false });
    base = { head: commit.sha, posts: next };
    return base;
  }
  async function state(sha) {
    const result = await request(
      '/actions/workflows/pages.yml/runs?head_sha=' + sha + '&per_page=1',
      'GET',
      null,
      ''
    );
    return result.workflow_runs[0];
  }
  return {
    connect,
    disconnect,
    publish,
    state,
    get connected() {
      return Boolean(token);
    },
  };
})();

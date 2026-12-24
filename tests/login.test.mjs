import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../auth/worker.mjs';
const env = { APP_CLIENT_ID: 'example', APP_CLIENT_SECRET: 'never-return-this' };
const origin = 'https://zuckzhao1210.github.io';
const worker = 'https://example.workers.dev';
const request = (site = origin) =>
  new Request(worker + '/exchange', {
    method: 'POST',
    headers: { origin: site, 'content-type': 'application/json' },
    body: JSON.stringify({ code: 'test-code', verifier: 'a'.repeat(43) }),
  });
test('Login uses fixed redirect and S256 PKCE', async () => {
  const state = 'c'.repeat(43);
  const r = await handle(
    new Request(
      worker + '/login?challenge=' + 'b'.repeat(43) + '&state=' + state + '&redirect_uri=https://example.com'
    ),
    env
  );
  assert.equal(r.status, 302);
  const dest = new URL(r.headers.get('location'));
  assert.equal(dest.origin, 'https://github.com');
  assert.equal(dest.searchParams.get('redirect_uri'), origin + '/admin/oauth.html');
  assert.equal(dest.searchParams.get('state'), state);
  assert.equal(dest.searchParams.get('code_challenge_method'), 'S256');
  assert(!dest.href.includes(env.APP_CLIENT_SECRET));
});
test('Exchange refuses foreign sites and non-owner GitHub accounts', async () => {
  const r = await handle(request('https://example.com'), env, () => assert.fail('unexpected API access'));
  assert.equal(r.status, 403);
  const rejected = await handle(request(), env, async (url) =>
    Response.json(url.endsWith('/user') ? { id: 12 } : { access_token: 'not-for-this-user' })
  );
  assert.equal(rejected.status, 403);
  assert.deepEqual(await rejected.json(), { error: 'owner' });
});
test('Only the site installation can authorize the editor', async () => {
  for (const count of [1, 2]) {
    const r = await handle(request(), env, async (url, o) => {
      if (url.endsWith('access_token')) {
        assert.equal(o.body.get('code_verifier'), 'a'.repeat(43));
        assert.equal(o.body.get('client_secret'), env.APP_CLIENT_SECRET);
        return Response.json({ access_token: 'access', refresh_token: 'private' });
      }
      if (url.endsWith('/user')) return Response.json({ id: 65933120 });
      if (url.endsWith('/installations'))
        return Response.json({
          installations: [{ id: 123, account: { id: 65933120 }, permissions: { contents: 'write' } }],
        });
      return Response.json({ total_count: count, repositories: [{ id: 1509251897 }] });
    });
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.status, count === 1 ? 200 : 403);
    assert.deepEqual(await r.json(), count === 1 ? { access_token: 'access' } : { error: 'repository' });
  }
});
test('Report missing installation separately from insufficient Contents permission', async () => {
  for (const [installations, error] of [
    [[], 'installation'],
    [[{ id: 123, account: { id: 65933120 }, permissions: { contents: 'read' } }], 'contents'],
    [[{ id: 123, account: { id: 65933120 }, permissions: {} }], 'contents'],
  ]) {
    const response = await handle(request(), env, async (url) => {
      if (url.endsWith('access_token')) return Response.json({ access_token: 'access' });
      if (url.endsWith('/user')) return Response.json({ id: 65933120 });
      assert(url.endsWith('/user/installations'));
      return Response.json({ installations });
    });
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error });
  }
});

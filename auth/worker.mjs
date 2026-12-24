const origin = 'https://zuckzhao1210.github.io';
const redirect = origin + '/admin/oauth.html';
const owner = 65933120;
const nonce = /^[A-Za-z0-9_-]{43}$/;
const headers = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'Content-Type',
  'x-content-type-options': 'nosniff',
  vary: 'Origin',
};
const reply = (status, data) => Response.json(data, { status, headers });
export async function handle(request, env, send = fetch) {
  const url = new URL(request.url);
  if (url.pathname === '/login' && request.method === 'GET') {
    const state = url.searchParams.get('state'),
      challenge = url.searchParams.get('challenge');
    if (!nonce.test(state) || !nonce.test(challenge)) return reply(400, { error: 'invalid_request' });
    if (!env.APP_CLIENT_ID || !env.APP_CLIENT_SECRET) return reply(503, { error: 'not_configured' });
    const dest = new URL('https://github.com/login/oauth/authorize');
    dest.search = new URLSearchParams({
      client_id: env.APP_CLIENT_ID,
      redirect_uri: redirect,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      login: 'zuckzhao1210',
    });
    return new Response(null, { status: 302, headers: { ...headers, location: dest.href } });
  }
  if (url.pathname !== '/exchange') return reply(404, { error: 'not_found' });
  if (request.headers.get('origin') !== origin) return reply(403, { error: 'origin' });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST' || !request.headers.get('content-type')?.startsWith('application/json'))
    return reply(400, { error: 'invalid_request' });
  const { code, verifier } = (await request.json().catch(() => null)) || {};
  if (typeof code !== 'string' || !code || !nonce.test(verifier))
    return reply(400, { error: 'invalid_request' });
  if (!env.APP_CLIENT_ID || !env.APP_CLIENT_SECRET) return reply(503, { error: 'not_configured' });
  const response = await send('https://github.com/login/oauth/access_token', {
    method: 'POST',
    redirect: 'error',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'portfolio-publisher',
    },
    body: new URLSearchParams({
      client_id: env.APP_CLIENT_ID,
      client_secret: env.APP_CLIENT_SECRET,
      redirect_uri: redirect,
      code,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) return reply(502, { error: 'github' });
  const result = await response.json();
  if (!result.access_token) return reply(401, { error: 'authorization' });
  const authHeaders = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-publisher',
    Authorization: 'Bearer ' + result.access_token,
  };
  const identity = await send('https://api.github.com/user', { headers: authHeaders, redirect: 'error' });
  if (!identity.ok) return reply(502, { error: 'github' });
  if ((await identity.json()).id !== owner) return reply(403, { error: 'owner' });
  const installations = await send('https://api.github.com/user/installations', {
    headers: authHeaders,
    redirect: 'error',
  });
  if (!installations.ok) return reply(502, { error: 'github' });
  const installation = (await installations.json()).installations.find((i) => i.account?.id === owner);
  if (!installation) return reply(403, { error: 'installation' });
  if (installation.permissions?.contents !== 'write') return reply(403, { error: 'contents' });
  const repos = await send('https://api.github.com/user/installations/' + installation.id + '/repositories', {
    headers: authHeaders,
    redirect: 'error',
  });
  if (!repos.ok) return reply(502, { error: 'github' });
  const available = await repos.json();
  if (available.total_count !== 1 || available.repositories[0]?.id !== 1509251897)
    return reply(403, { error: 'repository' });
  return reply(200, { access_token: result.access_token });
}
export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch {
      return reply(502, { error: 'github' });
    }
  },
};

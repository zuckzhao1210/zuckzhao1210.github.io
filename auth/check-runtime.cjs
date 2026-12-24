// Use the Workers runtime for outgoing Requests; Node fetch accepts more redirect modes.
const { Miniflare, convertV4MiniflareOptions } = require('miniflare');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const read = (name) => readFileSync(join(__dirname, name), 'utf8');
const settings = JSON.parse(read('wrangler.jsonc').replace(/,\s*}/g, '}'));
test('OAuth exchange can reach GitHub but must never forward credentials on redirects', async () => {
  let redirect = false;
  const calls = [];
  const runtime = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: read(settings.main),
      compatibilityDate: settings.compatibility_date,
      compatibilityFlags: settings.compatibility_flags || [],
      bindings: { APP_CLIENT_ID: 'example', APP_CLIENT_SECRET: 'fixture' },
      outboundService: async (request) => {
        calls.push(request.url);
        if (redirect) return Response.redirect('https://example.org/refused', 307);
        return Response.json({ error: 'bad_verification_code' });
      },
    })
  );
  const endpoint = 'https://github.com/login/oauth/access_token';
  const exchange = () =>
    runtime.dispatchFetch('https://worker.local/exchange', {
      method: 'POST',
      headers: { Origin: 'https://zuckzhao1210.github.io', 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'synthetic', verifier: 'a'.repeat(43) }),
    });
  try {
    const denied = await exchange();
    assert.deepEqual(calls, [endpoint]);
    assert.equal(denied.status, 401);
    assert.deepEqual(await denied.json(), { error: 'authorization' });
    redirect = true;
    const stopped = await exchange();
    assert.equal(stopped.status, 502);
    assert.deepEqual(calls, [endpoint, endpoint]);
  } finally {
    await runtime.dispose();
  }
});

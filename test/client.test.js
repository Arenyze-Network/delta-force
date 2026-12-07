const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { DeltaForce, DeltaForceClient, ArenyzeApiError, ArenyzeWebhookSignatureError, verifyWebhookSignature, EVENT_TYPES, LEADERBOARD_KINDS, PRICE_RANGES } = require('../src');

/**
 * A fetch stand-in that records every call and answers from `reply`.
 * @param {(url: string, init: any) => { status?: number, body?: any, headers?: Record<string, string> }} [reply]
 */
function mockFetch(reply = () => ({ body: { ok: true } })) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const r = reply(url, init);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { 'content-type': 'application/json', ...(r.headers || {}) },
    });
  };
  fn.calls = calls;
  return fn;
}

const BASE = 'https://public-api.arenyze.com/deltaforce/api';

test('requires an apiKey; DeltaForce is an alias', () => {
  assert.throws(() => new DeltaForceClient({}), /apiKey/);
  assert.equal(DeltaForce, DeltaForceClient);
  assert.deepEqual(LEADERBOARD_KINDS, ['kd', 'extraction', 'points', 'matches', 'stash']);
  assert.deepEqual(PRICE_RANGES, ['24h', '7d', '30d', '90d', 'all']);
  assert.equal(EVENT_TYPES.length, 8);
});

test('sends the api-key header', async () => {
  const fetch = mockFetch(() => ({ body: { slug: 'golden-gazelle', price: 1840000, points: [] } }));
  const df = new DeltaForce({ apiKey: 'test-key', fetch });
  const { price } = await df.itemPrices('golden-gazelle', { range: '7d' });
  assert.equal(price, 1840000);
  assert.equal(fetch.calls[0].url, `${BASE}/items/golden-gazelle/prices?range=7d`);
  assert.equal(fetch.calls[0].init.headers['api-key'], 'test-key');
  assert.match(fetch.calls[0].init.headers['User-Agent'], /^arenyze-delta-force\//);
});

test('every documented endpoint maps to the right path', async () => {
  const fetch = mockFetch();
  const df = new DeltaForceClient({ apiKey: 'k', fetch });
  const cases = [
    [() => df.getPlayer('1234567890'), '/players/1234567890'],
    [() => df.players.get('Hack Claw'), '/players/Hack%20Claw'],
    [() => df.players.search('hack'), '/players/search?q=hack'],
    [() => df.getItem('golden-gazelle'), '/items/golden-gazelle'],
    [() => df.items.list({ q: 'gas', market: true, sort: 'change', page: 2 }), '/items?q=gas&sort=change&market=1&page=2'],
    [() => df.items.list({ type: 'weapon', quality: 5 }), '/items?type=weapon&quality=5'],
    [() => df.items.prices('golden-gazelle'), '/items/golden-gazelle/prices'],
    [() => df.market.movers({ limit: 5 }), '/market/movers?limit=5'],
    [() => df.market.overview(), '/overview'],
    [() => df.leaderboards.get('points', { ranked: true, limit: 10 }), '/leaderboards/points?ranked=1&limit=10'],
    [() => df.game.operators(), '/operators'],
    [() => df.game.operator('luna'), '/operators/luna'],
    [() => df.game.maps(), '/maps'],
    [() => df.game.map('zero-dam'), '/maps/zero-dam'],
    [() => df.game.seasons(), '/seasons'],
    [() => df.game.types(), '/types'],
    [() => df.game.search('m4', { limit: 3 }), '/search?q=m4&limit=3'],
  ];
  for (const [call, path] of cases) {
    await call();
    assert.equal(fetch.calls.at(-1).url, BASE + path);
  }
});

test('validates parameters before calling the API (as rejected promises)', async () => {
  const fetch = mockFetch();
  const df = new DeltaForceClient({ apiKey: 'k', fetch });
  await assert.rejects(df.players.get(''), /key/);
  await assert.rejects(df.players.get('search'), /key/);
  await assert.rejects(df.items.get('Golden Gazelle'), /slug/);
  await assert.rejects(df.items.prices('golden-gazelle', { range: '1y' }), /range/);
  await assert.rejects(df.items.list({ sort: 'random' }), /sort/);
  await assert.rejects(df.leaderboards.get('wins'), /kind/);
  await assert.rejects(df.leaderboards.get(), /kind/);
  await assert.rejects(df.game.search(''), /query/);
  assert.equal(fetch.calls.length, 0);
});

test('API errors become ArenyzeApiError and rate-limit headers are kept', async () => {
  const fetch = mockFetch(() => ({
    status: 404,
    body: { error: 'NOT_FOUND', message: 'No Delta Force player with this name or ID' },
    headers: { 'x-ratelimit-limit': '120', 'x-ratelimit-remaining': '119', 'x-quota-limit': '50000', 'x-quota-used': '42' },
  }));
  const df = new DeltaForceClient({ apiKey: 'k', fetch });
  await assert.rejects(df.getPlayer('nobody'), (err) => {
    assert.ok(err instanceof ArenyzeApiError);
    assert.equal(err.status, 404);
    assert.equal(err.code, 'NOT_FOUND');
    return true;
  });
  assert.deepEqual(df.rateLimit, { limit: 120, remaining: 119, quotaLimit: 50000, quotaUsed: 42 });
});

test('webhook signatures are verified as documented', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ id: 'evt_9', type: 'deltaforce.price_changed', player: 'item:golden-gazelle', data: { item: 'golden-gazelle', change: 0.211 } });
  const t = Math.floor(Date.now() / 1000);
  const v1 = crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  const header = `t=${t},v1=${v1}`;

  const df = new DeltaForceClient({ apiKey: 'k', fetch: mockFetch() });
  assert.equal(verifyWebhookSignature(body, header, secret), true);
  assert.equal(df.webhooks.verifySignature(Buffer.from(body), header, secret), true);
  assert.equal(df.webhooks.verifySignature(body, header, 'whsec_other'), false);
  assert.equal(df.webhooks.verifySignature(body, header, secret, { now: t - 400 }), false);
  assert.equal(df.webhooks.constructEvent(body, header, secret).data.change, 0.211);
  assert.throws(() => df.webhooks.constructEvent(body, '', secret), ArenyzeWebhookSignatureError);
});

test('Discord item card goes to Discord without the API key', async () => {
  const fetch = mockFetch(() => ({ status: 204 }));
  const url = 'https://discord.com/api/webhooks/123/abc';
  const df = new DeltaForceClient({ apiKey: 'k', fetch });
  const res = await df.webhooks.createDiscordItemWebhook(url, {
    slug: 'golden-gazelle', name: 'Golden Gazelle', url: '/items/golden-gazelle', icon: { url: '/img/items/golden-gazelle.webp' },
    price: 1840000, price24h: 1520000, price7d: 2000000, priceAt: '2026-12-06T10:00:00.000Z',
  });
  assert.equal(res.success, true);
  const call = fetch.calls[0];
  assert.equal(call.init.headers['api-key'], undefined);
  const embed = JSON.parse(call.init.body).embeds[0];
  assert.equal(embed.url, 'https://deltaforce.arenyze.com/items/golden-gazelle');
  assert.equal(embed.thumbnail.url, 'https://deltaforce.arenyze.com/img/items/golden-gazelle.webp');
  assert.deepEqual(embed.fields.map((f) => f.value), ['1,840,000 Koen', '+21.1%', '-8%']);
  await assert.rejects(df.webhooks.createDiscordItemWebhook('https://example.com/hook', { slug: 'x' }), /Discord webhook URL/);
});

test('ES module named import works (as in the docs)', async () => {
  const mod = await import('../src/index.js');
  assert.equal(typeof mod.DeltaForce, 'function');
  assert.equal(mod.DeltaForce, mod.default.DeltaForceClient);
});

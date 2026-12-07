# @arenyze/delta-force

Official Arenyze SDK for the **Delta Force** API: player profiles and stats, auction-house item prices with history, market movers, leaderboards, operators and maps, plus signed webhook events when a price moves.

```sh
npm install @arenyze/delta-force
```

```js
import { DeltaForce } from '@arenyze/delta-force';

const df = new DeltaForce({ apiKey: process.env.ARENYZE_KEY });
const { price, price24h, points } = await df.itemPrices('golden-gazelle', { range: '7d' });
```

You get an API key from the [Arenyze Workbench](https://workbench.arenyze.com) (API keys). The same key works for every game on Arenyze.

## Players

```js
const profile = await df.players.get('1234567890');      // Delta Force ID or in-game name
profile.player.levelOperations;                          // 41
profile.stats.ranked.rankedPoints;                       // 4210
profile.stash.latest.assets_net;                         // net stash value, Koen

const { players } = await df.players.search('hack');     // players already tracked on Arenyze
```

A profile older than the refresh window is updated from the game when you request it, the same rule as a page view on deltaforce.arenyze.com.

## Items and prices

Prices are in Koen and refresh once an hour.

```js
const { items } = await df.items.list({ q: 'gazelle', market: true, sort: 'change' });
const item = await df.items.get('golden-gazelle');       // price, price24h, price7d, priceAt
const history = await df.items.prices('golden-gazelle', { range: '30d' });
history.points;                                          // [{ t, low, high, avg, ref }]
```

| Option | Values |
|---|---|
| `range` | `24h`, `7d` (default), `30d`, `90d`, `all` |
| `sort` | `name`, `price`, `cheap`, `quality`, `change`, `slots` |
| `market` | `true` = only items tradable on the auction house |

## Market and leaderboards

```js
const { up, down, marketAt } = await df.market.movers({ limit: 5 });
const board = await df.leaderboards.get('points', { ranked: true, limit: 25 });
```

Leaderboards rank the players tracked on Arenyze, not the in-game boards: `kd`, `extraction`, `points`, `matches`, `stash`.

## Game data

```js
await df.game.operators();  await df.game.operator('luna');
await df.game.maps();       await df.game.map('zero-dam');
await df.game.seasons();    await df.game.types();
await df.game.search('m4');
```

## Webhooks

Subscribe an endpoint (or a flow) to Delta Force events in the Workbench. Item events take an item subject, for example `deltaforce:item:golden-gazelle`.

| Event | Subject |
|---|---|
| `deltaforce.price_changed` | item |
| `deltaforce.market_movers`, `deltaforce.item_added`, `deltaforce.item_removed` | global |
| `deltaforce.ranked_points_changed`, `deltaforce.level_changed`, `deltaforce.stash_value_changed`, `deltaforce.renamed` | player |

```js
app.post('/arenyze', express.raw({ type: 'application/json' }), (req, res) => {
  const event = df.webhooks.constructEvent(req.body, req.get('Arenyze-Signature'), process.env.WHSEC);
  if (event.type === 'deltaforce.price_changed') console.log(event.text);
  res.sendStatus(204);
});
```

`constructEvent` throws `ArenyzeWebhookSignatureError` when the signature is wrong or older than 5 minutes.

### Discord

```js
await df.webhooks.createDiscordItemWebhook(DISCORD_WEBHOOK_URL, await df.items.get('golden-gazelle'));
```

This posts a price card: price, 24 h and 7-day change. The API key is never sent to Discord.

## In the browser

A secret key must stay on your server. In code that runs in a browser or an app, use a **publishable key** (`az_pub_…`), created in the [Workbench](https://workbench.arenyze.com) → API keys. It works only from the sites you list, only on read-only endpoints, with a per-visitor limit, so it can stay in your page.

```js
import { DeltaForce } from '@arenyze/delta-force';

const df = new DeltaForce({ apiKey: 'az_pub_...' });
const { price } = await df.itemPrices('golden-gazelle', { range: '7d' });
```

The client warns in the console when it finds a secret key in a browser. See [publishable keys](https://docs.arenyze.com/authentication#publishable).

## Errors and limits

Failed calls throw `ArenyzeApiError`, which carries `status`, `code` (`NOT_FOUND`, `RATE_LIMITED`, …), `retryAfter` and `body`.
After each call, `df.rateLimit` holds `{ limit, remaining, quotaLimit, quotaUsed }`.

## License

MIT

const pkg = require('../package.json');
const createHttpClient = require('./utils/httpClient');
const Players = require('./resources/Players');
const Items = require('./resources/Items');
const Market = require('./resources/Market');
const Leaderboards = require('./resources/Leaderboards');
const Game = require('./resources/Game');
const Webhooks = require('./resources/Webhooks');

const DEFAULT_BASE_URL = 'https://public-api.arenyze.com/deltaforce/api';

/** @typedef {import('./utils/httpClient').RateLimitInfo} RateLimitInfo */

/**
 * @typedef {Object} DeltaForceClientConfig
 * @property {string} apiKey Your Arenyze API key (Workbench → API keys): the secret key on a server, a publishable key (`az_pub_…`) in browser code.
 * @property {string} [baseUrl] Override the API host, e.g. for a staging deployment.
 * @property {number} [timeout=15000] Milliseconds before a request is aborted (0 = never).
 * @property {typeof fetch} [fetch] Custom fetch implementation (defaults to the global one).
 */

class DeltaForceClient {
  /**
   * @param {DeltaForceClientConfig} config - Configuration options
   */
  constructor(config) {
    if (!config || !config.apiKey) {
      throw new Error('Missing required config parameter: apiKey');
    }

    /** @type {string} */
    this.apiKey = config.apiKey;

    /** @type {string} */
    this.baseUrl = String(config.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');

    /**
     * Rate-limit and quota headers of the last API answer, or `null` before the first call.
     * @type {RateLimitInfo | null}
     */
    this.rateLimit = null;

    this.httpClient = createHttpClient({
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      defaultBaseUrl: DEFAULT_BASE_URL,
      userAgent: `arenyze-delta-force/${pkg.version}`,
      timeout: config.timeout,
      fetch: config.fetch,
      onRateLimit: (info) => {
        this.rateLimit = info;
      },
    });

    this.players = new Players(this);
    this.items = new Items(this);
    this.market = new Market(this);
    this.leaderboards = new Leaderboards(this);
    this.game = new Game(this);
    this.webhooks = new Webhooks(this);
  }

  // Shortcuts for the calls most apps start with.

  /**
   * Player profile by Delta Force ID or in-game name. See `players.get()`.
   * @param {string | number} key
   */
  getPlayer(key) {
    return this.players.get(key);
  }

  /**
   * One item with its current price. See `items.get()`.
   * @param {string} slug
   */
  getItem(slug) {
    return this.items.get(slug);
  }

  /**
   * Price history of an item. See `items.prices()`.
   * @param {string} slug
   * @param {import('./resources/Items').PriceParams} [params]
   */
  itemPrices(slug, params) {
    return this.items.prices(slug, params);
  }
}

DeltaForceClient.DEFAULT_BASE_URL = DEFAULT_BASE_URL;

module.exports = DeltaForceClient;

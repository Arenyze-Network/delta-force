const Resource = require('./Resource');

/** The auction house as a whole. */
class Market {
  /**
   * @param {import('./Resource').ClientLike} client - The main client instance
   */
  constructor(client) {
    this._r = new Resource(client);
  }

  /**
   * Items that rose and fell the most in the last 24 h, and when the market was last updated.
   * @param {{ limit?: number }} [params] 1–50, default 10 per side.
   * @returns {Promise<{ period: '24h', marketAt: string | null, up: any[], down: any[] }>}
   */
  async movers(params = {}) {
    return this._r._get('/market/movers', { limit: params.limit });
  }

  /**
   * Database and market summary: counts, current season, last market update, movers, top items.
   * @returns {Promise<any>}
   */
  async overview() {
    return this._r._get('/overview');
  }
}

module.exports = Market;

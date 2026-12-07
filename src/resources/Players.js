const Resource = require('./Resource');
const { segment } = require('../utils/buildUrl');
const { requireString } = require('../utils/validate');

/**
 * Player profiles: Operations and Warfare levels, overall / ranked / season stats,
 * stash value and history. Addressed by Delta Force ID (digits) or in-game name.
 */
class Players {
  /**
   * @param {import('./Resource').ClientLike} client - The main client instance
   */
  constructor(client) {
    this._r = new Resource(client);
  }

  /**
   * Full profile. A profile older than the refresh window is updated from the game
   * on the way (the same rule as a page view on deltaforce.arenyze.com).
   * @param {string | number} key Delta Force ID, e.g. `1234567890`, or in-game name.
   * @returns {Promise<any>}
   */
  async get(key) {
    const k = requireString(key, 'key');
    if (k.toLowerCase() === 'search' || k.toLowerCase() === 'lookup') {
      throw new TypeError('Invalid key. Pass a Delta Force ID or in-game name');
    }
    return this._r._get(`/players/${segment(k)}`);
  }

  /**
   * Players already tracked on Arenyze whose name or ID matches (no game lookup).
   * @param {string} query Name or Delta Force ID.
   * @returns {Promise<{ players: any[] }>}
   */
  async search(query) {
    return this._r._get('/players/search', { q: requireString(query, 'query') });
  }
}

module.exports = Players;

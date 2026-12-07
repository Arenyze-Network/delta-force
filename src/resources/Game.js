const Resource = require('./Resource');
const { segment } = require('../utils/buildUrl');
const { requireString } = require('../utils/validate');

/** Game data: operators, maps, seasons, item types, and a search across all of it. */
class Game {
  /**
   * @param {import('./Resource').ClientLike} client - The main client instance
   */
  constructor(client) {
    this._r = new Resource(client);
  }

  /** @returns {Promise<{ operators: any[] }>} */
  async operators() {
    return this._r._get('/operators');
  }

  /**
   * @param {string} slug
   * @returns {Promise<any>}
   */
  async operator(slug) {
    return this._r._get(`/operators/${segment(requireString(slug, 'slug'))}`);
  }

  /** @returns {Promise<{ maps: any[] }>} */
  async maps() {
    return this._r._get('/maps');
  }

  /**
   * @param {string} slug
   * @returns {Promise<any>}
   */
  async map(slug) {
    return this._r._get(`/maps/${segment(requireString(slug, 'slug'))}`);
  }

  /** @returns {Promise<{ seasons: any[] }>} */
  async seasons() {
    return this._r._get('/seasons');
  }

  /** Item types (for `items.list({ type })`). @returns {Promise<{ types: { type: string, label: string, slug: string }[] }>} */
  async types() {
    return this._r._get('/types');
  }

  /**
   * Items, operators and maps whose name matches.
   * @param {string} query
   * @param {{ limit?: number }} [params] 1–20, default 10.
   * @returns {Promise<{ results: any[] }>}
   */
  async search(query, params = {}) {
    return this._r._get('/search', { q: requireString(query, 'query'), limit: params.limit });
  }
}

module.exports = Game;

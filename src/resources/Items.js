const Resource = require('./Resource');
const { segment } = require('../utils/buildUrl');
const { requireString, optionalOneOf } = require('../utils/validate');

/** @typedef {'24h' | '7d' | '30d' | '90d' | 'all'} PriceRange */
/** @typedef {'name' | 'price' | 'cheap' | 'quality' | 'change' | 'slots'} ItemSort */

/**
 * @typedef {Object} ItemListParams
 * @property {string} [q] Name contains.
 * @property {string} [type] Item type, see `game.types()`.
 * @property {string} [sub] Sub-type.
 * @property {number} [quality] Rarity 0–6.
 * @property {ItemSort} [sort] Default `name` (`price` when `market` is true).
 * @property {boolean} [market] Only items tradable on the auction house.
 * @property {number} [page] 60 items per page.
 */

/**
 * @typedef {Object} PriceParams
 * @property {PriceRange} [range='7d']
 */

/** @type {readonly PriceRange[]} */
const RANGES = ['24h', '7d', '30d', '90d', 'all'];
/** @type {readonly ItemSort[]} */
const SORTS = ['name', 'price', 'cheap', 'quality', 'change', 'slots'];

/** @param {unknown} slug */
function requireSlug(slug) {
  const s = requireString(slug, 'slug');
  if (!/^[a-z0-9-]{1,140}$/.test(s)) {
    throw new TypeError('Invalid slug. Item slugs are lowercase with dashes, e.g. golden-gazelle (see items.list())');
  }
  return s;
}

/**
 * The item database with auction-house prices (Koen). Prices are refreshed once an hour.
 */
class Items {
  /**
   * @param {import('./Resource').ClientLike} client - The main client instance
   */
  constructor(client) {
    this._r = new Resource(client);
  }

  /**
   * Items, filtered and sorted, with their current price, 24 h and 7-day prices.
   * @param {ItemListParams} [params]
   * @returns {Promise<any>}
   */
  async list(params = {}) {
    return this._r._get('/items', {
      q: params.q,
      type: params.type,
      sub: params.sub,
      quality: params.quality,
      sort: optionalOneOf(params.sort, 'sort', SORTS),
      market: params.market ? 1 : undefined,
      page: params.page,
    });
  }

  /**
   * One item in full: stats, description, price, where it drops.
   * @param {string} slug e.g. `golden-gazelle`.
   * @returns {Promise<any>}
   */
  async get(slug) {
    return this._r._get(`/items/${segment(requireSlug(slug))}`);
  }

  /**
   * Price history: low / high / average per bucket, plus the current price.
   * @param {string} slug
   * @param {PriceParams} [params]
   * @returns {Promise<any>}
   */
  async prices(slug, params = {}) {
    return this._r._get(`/items/${segment(requireSlug(slug))}/prices`, { range: optionalOneOf(params.range, 'range', RANGES) });
  }
}

Items.RANGES = RANGES;
Items.SORTS = SORTS;

module.exports = Items;

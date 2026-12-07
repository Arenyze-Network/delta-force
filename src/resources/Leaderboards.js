const Resource = require('./Resource');
const { optionalOneOf } = require('../utils/validate');

/** @typedef {'kd' | 'extraction' | 'points' | 'matches' | 'stash'} LeaderboardKind */

/** @type {readonly LeaderboardKind[]} */
const KINDS = ['kd', 'extraction', 'points', 'matches', 'stash'];

/** Leaderboards of the players tracked on Arenyze (not the in-game boards). */
class Leaderboards {
  /**
   * @param {import('./Resource').ClientLike} client - The main client instance
   */
  constructor(client) {
    this._r = new Resource(client);
  }

  /**
   * @param {LeaderboardKind} kind `kd`, `extraction`, `points` (ranked points), `matches` or `stash`.
   * @param {{ ranked?: boolean, limit?: number }} [params] `ranked`: ranked stats only; `limit` 1–100, default 50.
   * @returns {Promise<{ board: LeaderboardKind, ranked: boolean, scope: string, entries: any[] }>}
   */
  async get(kind, params = {}) {
    const k = optionalOneOf(kind, 'kind', KINDS);
    if (!k) throw new TypeError(`Missing required parameter: kind (${KINDS.join(', ')})`);
    return this._r._get(`/leaderboards/${k}`, { ranked: params.ranked ? 1 : undefined, limit: params.limit });
  }
}

Leaderboards.KINDS = KINDS;

module.exports = Leaderboards;

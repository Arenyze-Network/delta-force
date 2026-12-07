const { verifyWebhookSignature, toBuffer } = require('../utils/signature');
const { ArenyzeApiError, ArenyzeWebhookSignatureError } = require('../errors');

/** @typedef {import('../utils/signature').VerifyOptions} VerifyOptions */

/**
 * Delta Force events an Arenyze webhook endpoint or flow can subscribe to.
 * Item events use the subject `item:<slug>` (e.g. `deltaforce:item:golden-gazelle`),
 * player events the Delta Force ID; global feeds need no subject.
 */
const EVENT_TYPES = Object.freeze([
  'deltaforce.price_changed',
  'deltaforce.market_movers',
  'deltaforce.item_added',
  'deltaforce.item_removed',
  'deltaforce.ranked_points_changed',
  'deltaforce.level_changed',
  'deltaforce.stash_value_changed',
  'deltaforce.renamed',
]);

const SITE_URL = 'https://deltaforce.arenyze.com';
const DEFAULT_COLOR = 0x9be15d;
const DISCORD_WEBHOOK = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+(?:\?.*)?$/;

/** @param {unknown} n */
const koen = (n) => (n === null || n === undefined || n === '' || !Number.isFinite(Number(n)) ? 'N/A' : `${Math.round(Number(n)).toLocaleString('en-US')} Koen`);
/** @param {unknown} now @param {unknown} before */
function change(now, before) {
  const a = Number(now), b = Number(before);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !b || now === null || before === null) return 'N/A';
  const p = Math.round(((a - b) / b) * 1000) / 10;
  return `${p > 0 ? '+' : ''}${p}%`;
}

/**
 * Arenyze webhooks (receiving signed events) and Discord messages (sending an item price card).
 */
class Webhooks {
  /**
   * @param {{ httpClient: { post: (url: string, data?: any) => Promise<{ headers: Record<string, string> }> } }} client
   */
  constructor(client) {
    this.client = client;
  }

  /**
   * Check the `Arenyze-Signature` header of a delivery.
   * @param {string | Buffer | Uint8Array} rawBody The body exactly as received.
   * @param {string | null | undefined} signatureHeader
   * @param {string} secret The endpoint secret (`whsec_…`).
   * @param {VerifyOptions} [options]
   * @returns {boolean}
   */
  verifySignature(rawBody, signatureHeader, secret, options) {
    return verifyWebhookSignature(rawBody, signatureHeader, secret, options);
  }

  /**
   * Verify a delivery and return the parsed event. Throws
   * `ArenyzeWebhookSignatureError` when the signature is wrong or too old.
   * @param {string | Buffer | Uint8Array} rawBody
   * @param {string | null | undefined} signatureHeader
   * @param {string} secret
   * @param {VerifyOptions} [options]
   * @returns {any}
   */
  constructEvent(rawBody, signatureHeader, secret, options) {
    if (!verifyWebhookSignature(rawBody, signatureHeader, secret, options)) {
      throw new ArenyzeWebhookSignatureError('Invalid or expired Arenyze webhook signature');
    }
    return JSON.parse(toBuffer(rawBody).toString('utf8'));
  }

  /**
   * Post an item price card to a Discord channel webhook, built from `items.get()`
   * (or an entry of `items.list()` / `market.movers()`). The API key is never sent to Discord.
   * @param {string} webhookUrl Discord channel webhook URL.
   * @param {any} item
   * @param {{ message?: string, title?: string, color?: number }} [options]
   * @returns {Promise<{ success: true, messageId: string | undefined, sentAt: string }>}
   */
  async createDiscordItemWebhook(webhookUrl, item, options = {}) {
    if (!webhookUrl || !item) {
      throw new TypeError('Missing required parameters: webhookUrl and item are required');
    }
    if (!DISCORD_WEBHOOK.test(webhookUrl)) {
      throw new TypeError('Invalid Discord webhook URL format');
    }
    /** @type {{ embeds: any[], content?: string }} */
    const payload = { embeds: [this._createItemEmbed(item, options)] };
    if (options.message) {
      payload.content = options.message;
    }
    try {
      const response = await this.client.httpClient.post(webhookUrl, payload);
      return { success: true, messageId: response.headers['x-discord-message-id'], sentAt: new Date().toISOString() };
    } catch (error) {
      if (error instanceof ArenyzeApiError && error.status === 404) {
        throw new ArenyzeApiError('Discord webhook not found - check the webhook URL', { status: 404, code: 'DISCORD_WEBHOOK_NOT_FOUND', body: error.body });
      }
      if (error instanceof ArenyzeApiError && (error.status === 401 || error.status === 403)) {
        throw new ArenyzeApiError('Discord webhook unauthorized - the webhook may be deleted or disabled', { status: error.status, code: 'DISCORD_WEBHOOK_UNAUTHORIZED', body: error.body });
      }
      throw error;
    }
  }

  /**
   * @param {any} item
   * @param {{ title?: string, color?: number }} options
   */
  _createItemEmbed(item, options) {
    const url = typeof item.url === 'string' ? (item.url.startsWith('/') ? SITE_URL + item.url : item.url) : `${SITE_URL}/items/${encodeURIComponent(item.slug || '')}`;
    const icon = item.icon && typeof item.icon.url === 'string' ? (item.icon.url.startsWith('/') ? SITE_URL + item.icon.url : item.icon.url) : null;
    return {
      title: options.title || item.name || item.slug || 'Item',
      url,
      color: options.color ?? DEFAULT_COLOR,
      fields: [
        { name: 'Price', value: koen(item.price), inline: true },
        { name: '24h', value: change(item.price, item.price24h), inline: true },
        { name: '7 days', value: change(item.price, item.price7d), inline: true },
      ],
      ...(icon ? { thumbnail: { url: icon } } : {}),
      footer: { text: 'Delta Force · Arenyze' },
      timestamp: item.priceAt || new Date().toISOString(),
    };
  }
}

Webhooks.EVENT_TYPES = EVENT_TYPES;

module.exports = Webhooks;

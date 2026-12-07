const DeltaForceClient = require('./DeltaForceClient');
const { ArenyzeApiError, ArenyzeWebhookSignatureError } = require('./errors');
const { verifyWebhookSignature } = require('./utils/signature');
const Webhooks = require('./resources/Webhooks');
const Items = require('./resources/Items');
const Leaderboards = require('./resources/Leaderboards');

/** Short alias: `new DeltaForce({ apiKey })`. */
const DeltaForce = DeltaForceClient;
const EVENT_TYPES = Webhooks.EVENT_TYPES;
const PRICE_RANGES = Items.RANGES;
const ITEM_SORTS = Items.SORTS;
const LEADERBOARD_KINDS = Leaderboards.KINDS;

module.exports = {
  DeltaForce,
  DeltaForceClient,
  ArenyzeApiError,
  ArenyzeWebhookSignatureError,
  verifyWebhookSignature,
  EVENT_TYPES,
  PRICE_RANGES,
  ITEM_SORTS,
  LEADERBOARD_KINDS,
};

// TypeScript declarations for @arenyze/delta-force

/// <reference types="node" />

export type PriceRange = '24h' | '7d' | '30d' | '90d' | 'all';
export type ItemSort = 'name' | 'price' | 'cheap' | 'quality' | 'change' | 'slots';
export type LeaderboardKind = 'kd' | 'extraction' | 'points' | 'matches' | 'stash';
export type DeltaForceEventType =
  | 'deltaforce.price_changed' | 'deltaforce.market_movers' | 'deltaforce.item_added' | 'deltaforce.item_removed'
  | 'deltaforce.ranked_points_changed' | 'deltaforce.level_changed' | 'deltaforce.stash_value_changed' | 'deltaforce.renamed';

export interface DeltaForceClientConfig {
  /** Your Arenyze API key (Workbench → API keys): the secret key on a server, a publishable key (`az_pub_…`) in browser code. */
  apiKey: string;
  /** Override the API host, e.g. for a staging deployment. */
  baseUrl?: string;
  /** Milliseconds before a request is aborted (default 15000, 0 = never). */
  timeout?: number;
  /** Custom fetch implementation (defaults to the global one). */
  fetch?: typeof fetch;
}

export interface RateLimitInfo {
  /** Requests allowed per minute on this game. */
  limit: number | null;
  /** Requests left in the current minute. */
  remaining: number | null;
  /** Monthly calls of the plan (all games). */
  quotaLimit: number | null;
  /** Calls used this month (all games). */
  quotaUsed: number | null;
}

// ── Results ──────────────────────────────────────────────────────────────

export interface StatBlock {
  kdRatio?: number | null;
  extractionRate?: number | null;
  matchesPlayed?: number | null;
  rankedPoints?: number | null;
  [stat: string]: unknown;
}

export interface PlayerProfile {
  player: {
    id: number; deltaForceId: string; name: string; levelOperations: number | null; levelWarfare: number | null;
    nameHistory?: { name: string; seenAt: string }[]; registeredAt?: string | null; firstSeenAt?: string; lastFetchedAt?: string; url: string;
  };
  season: { id?: number | string; name: string } | null;
  stats: { overall: StatBlock | null; ranked: StatBlock | null; season: StatBlock | null; seasonRanked: StatBlock | null };
  /** Net stash value in Koen (`assets_net`) and its history. */
  stash: { latest: { assets_net: number | null; [k: string]: unknown } | null; history: unknown[] } | null;
  standing?: unknown;
  history?: unknown[];
  [k: string]: unknown;
}

export interface PlayerSummary {
  id: number; deltaForceId: string; name: string; levelOperations: number | null; levelWarfare: number | null; url: string;
}

export interface ItemSummary {
  id?: number; slug: string; name: string; type?: string; quality?: number | null; url: string;
  icon?: { url: string } | null;
  /** Koen; null for items not on the auction house. */
  price: number | null; price24h: number | null; price7d: number | null; priceAt?: string | null;
  [k: string]: unknown;
}

export interface ItemList {
  items: ItemSummary[]; total: number; page: number; pages?: number; [k: string]: unknown;
}

export interface PriceHistory {
  slug: string; name: string; range: PriceRange; currency: 'Koen';
  price: number | null; price24h: number | null; price7d: number | null; referencePrice: number | null; priceAt: string | null;
  points: { t: string; low: number | null; high: number | null; avg: number | null; ref: number | null }[];
}

export interface Movers {
  period: '24h'; marketAt: string | null; up: ItemSummary[]; down: ItemSummary[];
}

export interface Leaderboard {
  board: LeaderboardKind; ranked: boolean; scope: string;
  entries: {
    position: number; id: number; deltaForceId: string; name: string; levelOperations: number | null; value: number | null;
    matches: number | null; kd: number | null; extractionRate: number | null; rankedPoints: number | null; url: string;
  }[];
}

export interface WebhookEvent<T = Record<string, unknown>> {
  id: string;
  type: DeltaForceEventType | string;
  game: 'deltaforce' | string;
  /** Delta Force ID for player events, `item:<slug>` for item events, absent for global feeds. */
  player?: string;
  occurred_at: string;
  text: string;
  data: T;
}

/** `data` of `deltaforce.price_changed`. */
export interface PriceChangedData {
  /** Item slug. */
  item: string; name: string; display: string; type?: string; url: string; icon?: string | null;
  from: { price: number; at: string };
  to: { price: number; price24h: number | null; price7d: number | null; at: string };
  /** Ratio since the previous market update: 0.21 = +21 %. */
  change: number | null;
  /** Koen. */
  delta: number;
  currency: 'Koen';
}

// ── Resources ────────────────────────────────────────────────────────────

export class Players {
  /** Profile by Delta Force ID or in-game name (refreshed from the game when stale). */
  get(key: string | number): Promise<PlayerProfile>;
  /** Players already tracked on Arenyze whose name or ID matches. */
  search(query: string): Promise<{ players: PlayerSummary[] }>;
}

export interface ItemListParams {
  q?: string; type?: string; sub?: string; quality?: number; sort?: ItemSort;
  /** Only items tradable on the auction house. */
  market?: boolean;
  /** 60 items per page. */
  page?: number;
}

export class Items {
  static RANGES: readonly PriceRange[];
  static SORTS: readonly ItemSort[];
  list(params?: ItemListParams): Promise<ItemList>;
  get(slug: string): Promise<ItemSummary & Record<string, unknown>>;
  prices(slug: string, params?: { range?: PriceRange }): Promise<PriceHistory>;
}

export class Market {
  movers(params?: { limit?: number }): Promise<Movers>;
  overview(): Promise<Record<string, unknown>>;
}

export class Leaderboards {
  static KINDS: readonly LeaderboardKind[];
  get(kind: LeaderboardKind, params?: { ranked?: boolean; limit?: number }): Promise<Leaderboard>;
}

export class Game {
  operators(): Promise<{ operators: Record<string, unknown>[] }>;
  operator(slug: string): Promise<Record<string, unknown>>;
  maps(): Promise<{ maps: Record<string, unknown>[] }>;
  map(slug: string): Promise<Record<string, unknown>>;
  seasons(): Promise<{ seasons: Record<string, unknown>[] }>;
  types(): Promise<{ types: { type: string; label: string; slug: string }[] }>;
  search(query: string, params?: { limit?: number }): Promise<{ results: Record<string, unknown>[] }>;
}

export interface VerifyOptions {
  /** Reject deliveries older (or newer) than this many seconds (default 300, 0 = off). */
  toleranceSeconds?: number;
  /** Current time in seconds, for tests. */
  now?: number;
}
export type RawBody = string | Buffer | Uint8Array;

export class Webhooks {
  static EVENT_TYPES: readonly DeltaForceEventType[];
  verifySignature(rawBody: RawBody, signatureHeader: string | null | undefined, secret: string, options?: VerifyOptions): boolean;
  constructEvent<T = Record<string, unknown>>(rawBody: RawBody, signatureHeader: string | null | undefined, secret: string, options?: VerifyOptions): WebhookEvent<T>;
  createDiscordItemWebhook(webhookUrl: string, item: ItemSummary, options?: { message?: string; title?: string; color?: number }): Promise<{ success: true; messageId: string | undefined; sentAt: string }>;
}

// ── Client ───────────────────────────────────────────────────────────────

export class DeltaForceClient {
  static DEFAULT_BASE_URL: string;
  constructor(config: DeltaForceClientConfig);
  apiKey: string;
  baseUrl: string;
  /** Rate-limit and quota headers of the last answer, or null before the first call. */
  rateLimit: RateLimitInfo | null;
  players: Players;
  items: Items;
  market: Market;
  leaderboards: Leaderboards;
  game: Game;
  webhooks: Webhooks;
  getPlayer(key: string | number): Promise<PlayerProfile>;
  getItem(slug: string): Promise<ItemSummary & Record<string, unknown>>;
  itemPrices(slug: string, params?: { range?: PriceRange }): Promise<PriceHistory>;
}
/** Alias of DeltaForceClient. */
export { DeltaForceClient as DeltaForce };

export class ArenyzeApiError extends Error {
  /** HTTP status, or 0 when no answer arrived (timeout, network). */
  status: number;
  /** API error code (`NOT_FOUND`, `RATE_LIMITED`, …) or `TIMEOUT` / `NETWORK_ERROR`. */
  code: string;
  /** Parsed response body. */
  body: any;
  url?: string;
  /** Seconds to wait, sent with `429` answers. */
  retryAfter: number | null;
  response: { status: number; data: any; headers: Record<string, string> };
}
export class ArenyzeWebhookSignatureError extends Error {}

export function verifyWebhookSignature(rawBody: RawBody, signatureHeader: string | null | undefined, secret: string, options?: VerifyOptions): boolean;

export const EVENT_TYPES: readonly DeltaForceEventType[];
export const PRICE_RANGES: readonly PriceRange[];
export const ITEM_SORTS: readonly ItemSort[];
export const LEADERBOARD_KINDS: readonly LeaderboardKind[];

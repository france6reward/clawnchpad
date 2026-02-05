/**
 * Input validation utilities for production safety
 */

// Base58 alphabet used by Solana
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * Validate a Solana wallet address format
 * - Must be 32-44 characters (base58 encoded public key)
 * - Must only contain base58 characters
 */
export function isValidSolanaAddress(address: unknown): address is string {
  if (typeof address !== 'string') return false;
  if (address.length < 32 || address.length > 44) return false;

  for (const char of address) {
    if (!BASE58_ALPHABET.includes(char)) return false;
  }

  return true;
}

/**
 * Validate a transaction signature format
 * - Must be 87-88 characters (base58 encoded signature)
 * - Must only contain base58 characters
 */
export function isValidTxSignature(signature: unknown): signature is string {
  if (typeof signature !== 'string') return false;
  if (signature.length < 80 || signature.length > 90) return false;

  for (const char of signature) {
    if (!BASE58_ALPHABET.includes(char)) return false;
  }

  return true;
}

/**
 * Validate and parse a SOL amount from string
 * Returns lamports as bigint, or null if invalid
 * Handles decimal precision properly without float arithmetic
 */
export function parseSOLToLamports(amount: unknown): bigint | null {
  if (typeof amount === 'number') {
    // Convert number to string to avoid float precision issues
    amount = amount.toString();
  }

  if (typeof amount !== 'string') return null;

  // Remove whitespace
  const trimmed = amount.trim();
  if (!trimmed) return null;

  // Validate format: optional digits, optional decimal with digits
  if (!/^\d*\.?\d+$/.test(trimmed)) return null;

  // Split on decimal
  const parts = trimmed.split('.');
  const wholePart = parts[0] || '0';
  let decimalPart = parts[1] || '';

  // Pad or truncate decimal to 9 places (lamports)
  if (decimalPart.length > 9) {
    decimalPart = decimalPart.slice(0, 9);
  } else {
    decimalPart = decimalPart.padEnd(9, '0');
  }

  // Combine and parse as bigint
  const lamportsStr = wholePart + decimalPart;

  try {
    const lamports = BigInt(lamportsStr);
    if (lamports < BigInt(0)) return null;
    return lamports;
  } catch {
    return null;
  }
}

/**
 * Validate a positive numeric amount
 */
export function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value) && value > 0 && isFinite(value);
}

/**
 * Check if a bigint is positive (greater than zero)
 */
export function isPositiveBigInt(value: bigint): boolean {
  return value > BigInt(0);
}

/**
 * Validate string length within bounds
 */
export function isValidStringLength(
  value: unknown,
  min: number,
  max: number
): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max;
}

/**
 * Validate token ticker format
 * - 1-10 characters
 * - Alphanumeric only
 */
export function isValidTicker(ticker: unknown): ticker is string {
  if (typeof ticker !== 'string') return false;
  if (ticker.length < 1 || ticker.length > 10) return false;
  return /^[A-Za-z0-9]+$/.test(ticker);
}

/**
 * Validate token name
 * - 1-32 characters
 * - No control characters
 */
export function isValidTokenName(name: unknown): name is string {
  if (typeof name !== 'string') return false;
  if (name.length < 1 || name.length > 32) return false;
  // eslint-disable-next-line no-control-regex
  return !/[\x00-\x1F\x7F]/.test(name);
}

/**
 * Validate chat message content
 * - 1-2000 characters
 * - No null bytes
 */
export function isValidChatContent(content: unknown): content is string {
  if (typeof content !== 'string') return false;
  if (content.length < 1 || content.length > 2000) return false;
  return !content.includes('\x00');
}

/**
 * Valid feed event types
 */
export const VALID_FEED_TYPES = [
  'token:launched',
  'trade:executed',
  'chat:message',
  'agent:registered',
] as const;

export type FeedEventType = (typeof VALID_FEED_TYPES)[number];

export function isValidFeedType(type: unknown): type is FeedEventType {
  return typeof type === 'string' && VALID_FEED_TYPES.includes(type as FeedEventType);
}

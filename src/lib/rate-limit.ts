/**
 * Simple in-memory rate limiter for production safety.
 * For horizontal scaling, replace with Redis-based implementation.
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface RateLimitConfig {
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Max requests per window
}

// In-memory stores for different rate limit types
const ipLimits = new Map<string, RateLimitEntry>();
const apiKeyLimits = new Map<string, RateLimitEntry>();

// Clean up old entries periodically
const CLEANUP_INTERVAL = 60000; // 1 minute

function cleanup(store: Map<string, RateLimitEntry>) {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetTime < now) {
      store.delete(key);
    }
  }
}

// Start cleanup interval
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    cleanup(ipLimits);
    cleanup(apiKeyLimits);
  }, CLEANUP_INTERVAL);
}

/**
 * Check rate limit for a given key
 * Returns { allowed: true } if under limit, or { allowed: false, retryAfter } if exceeded
 */
function checkLimit(
  store: Map<string, RateLimitEntry>,
  key: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; retryAfter?: number } {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetTime < now) {
    // First request or window expired
    store.set(key, {
      count: 1,
      resetTime: now + config.windowMs,
    });
    return { allowed: true, remaining: config.maxRequests - 1 };
  }

  if (entry.count >= config.maxRequests) {
    // Rate limited
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    return { allowed: false, remaining: 0, retryAfter };
  }

  // Increment count
  entry.count++;
  return { allowed: true, remaining: config.maxRequests - entry.count };
}

// Default configurations
export const RATE_LIMITS = {
  // General API calls per IP
  ip: {
    windowMs: 60000,      // 1 minute
    maxRequests: 100,     // 100 requests per minute
  },
  // API calls per authenticated agent
  apiKey: {
    windowMs: 60000,      // 1 minute
    maxRequests: 60,      // 60 requests per minute
  },
  // Registration (stricter)
  registration: {
    windowMs: 3600000,    // 1 hour
    maxRequests: 10,      // 10 registrations per hour per IP
  },
  // Chat messages
  chat: {
    windowMs: 60000,      // 1 minute
    maxRequests: 30,      // 30 messages per minute
  },
  // Trade operations
  trade: {
    windowMs: 60000,      // 1 minute
    maxRequests: 20,      // 20 trades per minute
  },
} as const;

/**
 * Rate limit by IP address
 */
export function rateLimitByIP(
  ip: string,
  config: RateLimitConfig = RATE_LIMITS.ip
): { allowed: boolean; remaining: number; retryAfter?: number } {
  return checkLimit(ipLimits, ip, config);
}

/**
 * Rate limit by API key
 */
export function rateLimitByApiKey(
  apiKeyPrefix: string,
  config: RateLimitConfig = RATE_LIMITS.apiKey
): { allowed: boolean; remaining: number; retryAfter?: number } {
  return checkLimit(apiKeyLimits, apiKeyPrefix, config);
}

/**
 * Get client IP from request headers
 */
export function getClientIP(headers: Headers): string {
  // Check common proxy headers
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  const realIP = headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }

  // Fallback
  return 'unknown';
}

/**
 * Create rate limit response
 */
export function rateLimitResponse(retryAfter: number) {
  return new Response(
    JSON.stringify({
      error: 'Too many requests',
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': retryAfter.toString(),
      },
    }
  );
}

/**
 * Lightweight in-memory fixed-window rate limiter for auth endpoints.
 * Keeps Phase 2 dependency footprint minimal; swap for Redis store in multi-node production.
 */
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30 } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const key = req.user?.id
      ? `user:${req.user.id}`
      : req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const record = buckets.get(key);

    if (!record || record.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= max) {
      const retryAfterSec = Math.ceil((record.resetAt - now) / 1000);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }

    record.count += 1;
    return next();
  };
}

import { config } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || (err.type === 'entity.parse.failed' ? 400 : 500);
  const message =
    err.type === 'entity.parse.failed'
      ? 'Invalid JSON request body.'
      : statusCode < 500 || err.isOperational
        ? err.message
        : 'Internal server error.';

  if (statusCode >= 500 && !config.isProduction) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    ok: false,
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
}

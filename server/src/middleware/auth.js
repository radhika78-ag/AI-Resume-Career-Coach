import { config } from '../config/env.js';
import { getDb } from '../db/connection.js';
import { hashSessionToken } from '../utils/password.js';
import { AppError } from '../utils/httpError.js';

export function getCookieOptions(expiresDate) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
    expires: expiresDate,
  };
}

/**
 * Protects routes by validating the HttpOnly opaque session cookie against
 * the SHA-256 hashed token stored in SQLite sessions table.
 */
export function requireAuth(req, _res, next) {
  try {
    const rawToken = req.cookies?.[config.sessionCookieName];
    if (!rawToken || typeof rawToken !== 'string') {
      return next(new AppError(401, 'Authentication required. Please sign in.'));
    }

    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const session = db
      .prepare(
        `SELECT s.id AS session_id, s.expires_at,
                u.id AS user_id, u.email, u.full_name, u.created_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash);

    if (!session) {
      return next(new AppError(401, 'Invalid or expired session. Please sign in again.'));
    }

    if (new Date(session.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(session.session_id);
      return next(new AppError(401, 'Session expired. Please sign in again.'));
    }

    req.sessionId = session.session_id;
    req.user = {
      id: session.user_id,
      email: session.email,
      fullName: session.full_name,
      createdAt: session.created_at,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

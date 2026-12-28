import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { validateProfileUpdateInput, computeInitials } from '../utils/validation.js';

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function serializeProfile(userRow, profileRow) {
  const fullName = profileRow?.full_name || userRow.full_name;
  return {
    userId: userRow.id,
    email: userRow.email,
    fullName,
    headline: profileRow?.headline || '',
    targetCareer: profileRow?.target_career || '',
    bio: profileRow?.bio || '',
    phone: profileRow?.phone || '',
    location: profileRow?.location || '',
    education: profileRow?.education || '',
    skills: safeJsonParse(profileRow?.skills_json, []),
    experience: safeJsonParse(profileRow?.experience_json, []),
    linkedin: profileRow?.linkedin_url || '',
    github: profileRow?.github_url || '',
    portfolioUrl: profileRow?.portfolio_url || '',
    avatarInitials: profileRow?.avatar_initials || computeInitials(fullName),
    memberSince: userRow.created_at,
    updatedAt: profileRow?.updated_at || userRow.updated_at,
  };
}

export function getProfile(req, res, next) {
  try {
    const db = getDb();
    const userRow = db
      .prepare('SELECT id, email, full_name, created_at, updated_at FROM users WHERE id = ?')
      .get(req.user.id);

    if (!userRow) {
      return next(new AppError(404, 'User account not found.'));
    }

    const profileRow = db
      .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
      .get(req.user.id);

    return res.status(200).json({
      ok: true,
      profile: serializeProfile(userRow, profileRow),
    });
  } catch (err) {
    return next(err);
  }
}

export function updateProfile(req, res, next) {
  try {
    const validation = validateProfileUpdateInput(req.body);
    if (!validation.valid) {
      return next(new AppError(400, 'Please correct the invalid profile fields.', validation.errors));
    }

    const db = getDb();
    const userId = req.user.id;
    const updates = validation.data;

    let current = db
      .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
      .get(userId);

    const userRow = db
      .prepare('SELECT id, email, full_name, created_at, updated_at FROM users WHERE id = ?')
      .get(userId);

    if (!userRow) {
      return next(new AppError(404, 'User account not found.'));
    }

    if (!current) {
      db.prepare(
        'INSERT INTO user_profiles (user_id, full_name, avatar_initials) VALUES (?, ?, ?)'
      ).run(userId, userRow.full_name, computeInitials(userRow.full_name));
      current = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId);
    }

    const nextFullName = updates.fullName ?? current.full_name ?? userRow.full_name;
    const nextAvatar = computeInitials(nextFullName);

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(
        `UPDATE user_profiles
         SET full_name = ?,
             headline = ?,
             target_career = ?,
             bio = ?,
             phone = ?,
             location = ?,
             education = ?,
             skills_json = ?,
             experience_json = ?,
             linkedin_url = ?,
             github_url = ?,
             portfolio_url = ?,
             avatar_initials = ?,
             updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(
        nextFullName,
        updates.headline ?? current.headline,
        updates.targetCareer ?? current.target_career,
        updates.bio ?? current.bio,
        updates.phone ?? current.phone,
        updates.location ?? current.location,
        updates.education ?? current.education,
        updates.skills !== undefined ? JSON.stringify(updates.skills) : current.skills_json,
        updates.experience !== undefined
          ? JSON.stringify(updates.experience)
          : current.experience_json,
        updates.linkedinUrl ?? current.linkedin_url,
        updates.githubUrl ?? current.github_url,
        updates.portfolioUrl ?? current.portfolio_url,
        nextAvatar,
        userId
      );

      if (updates.fullName !== undefined) {
        db.prepare(
          `UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(nextFullName, userId);
      }

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const freshUser = db
      .prepare('SELECT id, email, full_name, created_at, updated_at FROM users WHERE id = ?')
      .get(userId);
    const freshProfile = db
      .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
      .get(userId);

    return res.status(200).json({
      ok: true,
      profile: serializeProfile(freshUser, freshProfile),
    });
  } catch (err) {
    return next(err);
  }
}

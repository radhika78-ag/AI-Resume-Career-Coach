import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import {
  validateResumePayload,
  validateAiSummaryInput,
  validateAiProjectInput,
  validateAiExperienceInput,
  normalizeResumeData,
} from '../utils/validation.js';
import {
  generateResumeSummary,
  generateProjectDescription,
  generateExperienceBullets,
} from '../services/geminiService.js';

function safeParseJson(raw) {
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function serializeResume(row) {
  const data = normalizeResumeData(safeParseJson(row.data_json));
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    template: row.template,
    isPrimary: Boolean(row.is_primary),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...data,
  };
}

function parseResumeId(rawId) {
  const id = Number.parseInt(rawId, 10);
  if (!Number.isInteger(id) || id <= 0 || String(id) !== String(rawId)) {
    return null;
  }
  return id;
}

export function listResumes(req, res, next) {
  try {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, user_id, title, template, data_json, is_primary, created_at, updated_at
         FROM resumes
         WHERE user_id = ?
         ORDER BY is_primary DESC, updated_at DESC, id DESC`
      )
      .all(req.user.id);

    return res.status(200).json({
      ok: true,
      resumes: rows.map(serializeResume),
    });
  } catch (err) {
    return next(err);
  }
}

export function getResume(req, res, next) {
  try {
    const id = parseResumeId(req.params.id);
    if (!id) {
      return next(new AppError(400, 'Invalid resume ID.'));
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, user_id, title, template, data_json, is_primary, created_at, updated_at
         FROM resumes
         WHERE id = ? AND user_id = ?`
      )
      .get(id, req.user.id);

    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }

    return res.status(200).json({
      ok: true,
      resume: serializeResume(row),
    });
  } catch (err) {
    return next(err);
  }
}

export function createResume(req, res, next) {
  try {
    const validation = validateResumePayload(req.body, { isUpdate: false });
    if (!validation.valid) {
      return next(new AppError(400, 'Please correct the resume fields.', validation.errors));
    }

    const { title, template, data, isPrimary } = validation.data;
    const db = getDb();
    const userId = req.user.id;
    const existingCount =
      db.prepare('SELECT COUNT(*) AS cnt FROM resumes WHERE user_id = ?').get(userId)?.cnt || 0;
    const makePrimary = Boolean(isPrimary) || existingCount === 0;

    db.exec('BEGIN IMMEDIATE;');
    let insertedId;
    try {
      if (makePrimary) {
        db.prepare('UPDATE resumes SET is_primary = 0 WHERE user_id = ?').run(userId);
      }

      const info = db
        .prepare(
          `INSERT INTO resumes (user_id, title, template, data_json, is_primary, source_type, version)
           VALUES (?, ?, ?, ?, ?, 'builder', 1)`
        )
        .run(userId, title, template, JSON.stringify(data), makePrimary ? 1 : 0);

      insertedId = Number(info.lastInsertRowid);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const row = db
      .prepare(
        `SELECT id, user_id, title, template, data_json, is_primary, created_at, updated_at
         FROM resumes
         WHERE id = ?`
      )
      .get(insertedId);

    return res.status(201).json({
      ok: true,
      resume: serializeResume(row),
    });
  } catch (err) {
    return next(err);
  }
}

export function updateResume(req, res, next) {
  try {
    const id = parseResumeId(req.params.id);
    if (!id) {
      return next(new AppError(400, 'Invalid resume ID.'));
    }

    const validation = validateResumePayload(req.body, { isUpdate: true });
    if (!validation.valid) {
      return next(new AppError(400, 'Please correct the resume fields.', validation.errors));
    }

    const db = getDb();
    const userId = req.user.id;
    const existing = db
      .prepare(
        `SELECT id, user_id, title, template, data_json, is_primary
         FROM resumes
         WHERE id = ? AND user_id = ?`
      )
      .get(id, userId);

    if (!existing) {
      return next(new AppError(404, 'Resume not found.'));
    }

    const updates = validation.data;
    const nextTitle = updates.title ?? existing.title;
    const nextTemplate = updates.template ?? existing.template;
    const nextDataJson =
      updates.data !== undefined ? JSON.stringify(updates.data) : existing.data_json;
    const nextPrimary =
      updates.isPrimary !== undefined ? (updates.isPrimary ? 1 : 0) : existing.is_primary;

    db.exec('BEGIN IMMEDIATE;');
    try {
      if (updates.isPrimary === true) {
        db.prepare('UPDATE resumes SET is_primary = 0 WHERE user_id = ?').run(userId);
      }

      db.prepare(
        `UPDATE resumes
         SET title = ?,
             template = ?,
             data_json = ?,
             is_primary = ?,
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(nextTitle, nextTemplate, nextDataJson, nextPrimary, id, userId);

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const fresh = db
      .prepare(
        `SELECT id, user_id, title, template, data_json, is_primary, created_at, updated_at
         FROM resumes
         WHERE id = ? AND user_id = ?`
      )
      .get(id, userId);

    return res.status(200).json({
      ok: true,
      resume: serializeResume(fresh),
    });
  } catch (err) {
    return next(err);
  }
}

export function deleteResume(req, res, next) {
  try {
    const id = parseResumeId(req.params.id);
    if (!id) {
      return next(new AppError(400, 'Invalid resume ID.'));
    }

    const db = getDb();
    const info = db
      .prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (info.changes === 0) {
      return next(new AppError(404, 'Resume not found.'));
    }

    return res.status(200).json({
      ok: true,
      message: 'Resume deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// Gemini AI Resume Content Generation (authenticated, backend-only)
// =============================================================================

export async function aiGenerateSummary(req, res, next) {
  try {
    const validation = validateAiSummaryInput(req.body);
    if (!validation.valid) {
      return next(
        new AppError(
          400,
          validation.errors.context || 'Insufficient information to generate a summary.',
          validation.errors
        )
      );
    }

    const result = await generateResumeSummary(validation.data);
    return res.status(200).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function aiGenerateProjectDescription(req, res, next) {
  try {
    const validation = validateAiProjectInput(req.body);
    if (!validation.valid) {
      return next(
        new AppError(
          400,
          validation.errors.description || 'Project title or description is required.',
          validation.errors
        )
      );
    }

    const result = await generateProjectDescription(validation.data);
    return res.status(200).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function aiGenerateExperienceBullets(req, res, next) {
  try {
    const validation = validateAiExperienceInput(req.body);
    if (!validation.valid) {
      return next(
        new AppError(
          400,
          validation.errors.description || 'Role or description notes are required.',
          validation.errors
        )
      );
    }

    const result = await generateExperienceBullets(validation.data);
    return res.status(200).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

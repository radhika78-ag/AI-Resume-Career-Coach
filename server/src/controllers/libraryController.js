import path from 'node:path';
import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { cleanString } from '../utils/validation.js';
import {
  extractResumeTextFromFile,
  cleanupTempFile,
} from '../services/resumeParserService.js';
import {
  savePersistentResumeFile,
  deletePersistentResumeFile,
  serializeLibraryItem,
  getResumeRowForUser,
  getActiveResumeRowForUser,
} from '../services/activeResumeService.js';

function defaultTitleFromFilename(filename) {
  const base = path.basename(String(filename || 'Resume')).replace(/\.[^/.]+$/, '');
  return cleanString(base.replace(/[_-]+/g, ' '), 120) || 'Uploaded Resume';
}

export function listLibrary(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        `SELECT * FROM resumes
         WHERE user_id = ?
         ORDER BY is_primary DESC, updated_at DESC, id DESC`
      )
      .all(req.user.id);

    const items = rows.map((r) => serializeLibraryItem(r));
    const active = items.find((i) => i.isActive) || null;

    return res.status(200).json({
      ok: true,
      resumes: items,
      activeResume: active,
    });
  } catch (err) {
    return next(err);
  }
}

export function getActiveResume(req, res, next) {
  try {
    const row = getActiveResumeRowForUser(req.user.id);
    return res.status(200).json({
      ok: true,
      activeResume: row ? serializeLibraryItem(row) : null,
    });
  } catch (err) {
    return next(err);
  }
}

export function previewLibraryItem(req, res, next) {
  try {
    const row = getResumeRowForUser(req.user.id, req.params.id);
    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }
    return res.status(200).json({
      ok: true,
      resume: serializeLibraryItem(row, { includePreview: true }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/library/upload
 * Uploads a PDF/DOCX resume into persistent private storage, extracts text into SQLite,
 * creates a new record (v1 by default), and marks it active if it is the user's first
 * resume or if setActive=true.
 */
export async function uploadToLibrary(req, res, next) {
  const tempPath = req.file?.path;
  let savedStoredName = null;
  try {
    if (!req.file) {
      return next(new AppError(400, 'Please select a PDF or DOCX resume file to upload.'));
    }

    const parsed = await extractResumeTextFromFile(req.file);
    savedStoredName = await savePersistentResumeFile(req.user.id, tempPath, parsed.fileType);

    const db = getDb();
    const userId = req.user.id;
    const customTitle = cleanString(req.body?.title, 140);
    const title = customTitle || defaultTitleFromFilename(parsed.displayName);
    const wantActive =
      req.body?.setActive === 'true' || req.body?.setActive === true;

    const existingCount =
      db.prepare('SELECT COUNT(*) AS cnt FROM resumes WHERE user_id = ?').get(userId)?.cnt || 0;
    const makeActive = wantActive || existingCount === 0;

    let insertedId;
    db.exec('BEGIN IMMEDIATE;');
    try {
      if (makeActive) {
        db.prepare('UPDATE resumes SET is_primary = 0 WHERE user_id = ?').run(userId);
      }

      const info = db
        .prepare(
          `INSERT INTO resumes (
            user_id, title, template, data_json, is_primary,
            source_type, original_filename, stored_filename, mime_type,
            file_size, file_type, extracted_text, word_count, page_count,
            processing_status, version, parent_resume_id
          ) VALUES (?, ?, 'modern', '{}', ?, 'upload', ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 1, NULL)`
        )
        .run(
          userId,
          title,
          makeActive ? 1 : 0,
          parsed.displayName,
          savedStoredName,
          req.file.mimetype || '',
          parsed.sizeBytes,
          parsed.fileType,
          parsed.text,
          parsed.wordCount,
          parsed.pageCount
        );
      insertedId = Number(info.lastInsertRowid);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const row = db
      .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
      .get(insertedId, userId);

    return res.status(201).json({
      ok: true,
      resume: serializeLibraryItem(row),
    });
  } catch (err) {
    if (savedStoredName) {
      await deletePersistentResumeFile(req.user.id, savedStoredName);
    }
    return next(err);
  } finally {
    await cleanupTempFile(tempPath);
  }
}

/**
 * POST /api/library/:id/version
 * Uploads an updated CV as a brand-new version record linked to the previous resume.
 * NEVER overwrites historical resume data or old reports.
 */
export async function uploadNewVersion(req, res, next) {
  const tempPath = req.file?.path;
  let savedStoredName = null;
  try {
    const baseRow = getResumeRowForUser(req.user.id, req.params.id);
    if (!baseRow) {
      return next(new AppError(404, 'Original resume not found in your account.'));
    }

    if (!req.file) {
      return next(new AppError(400, 'Please select a PDF or DOCX file for the new version.'));
    }

    const parsed = await extractResumeTextFromFile(req.file);
    savedStoredName = await savePersistentResumeFile(req.user.id, tempPath, parsed.fileType);

    const db = getDb();
    const userId = req.user.id;
    const rootId = baseRow.parent_resume_id || baseRow.id;

    const maxRow = db
      .prepare(
        `SELECT MAX(version) AS max_v FROM resumes
         WHERE user_id = ? AND (id = ? OR parent_resume_id = ?)`
      )
      .get(userId, rootId, rootId);
    const nextVersion = (maxRow?.max_v || baseRow.version || 1) + 1;

    const customTitle = cleanString(req.body?.title, 140);
    const title = customTitle || baseRow.title;
    const makeActive =
      req.body?.setActive !== 'false' && req.body?.setActive !== false;

    let insertedId;
    db.exec('BEGIN IMMEDIATE;');
    try {
      if (makeActive) {
        db.prepare('UPDATE resumes SET is_primary = 0 WHERE user_id = ?').run(userId);
      }

      const info = db
        .prepare(
          `INSERT INTO resumes (
            user_id, title, template, data_json, is_primary,
            source_type, original_filename, stored_filename, mime_type,
            file_size, file_type, extracted_text, word_count, page_count,
            processing_status, version, parent_resume_id
          ) VALUES (?, ?, ?, '{}', ?, 'upload', ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?)`
        )
        .run(
          userId,
          title,
          baseRow.template || 'modern',
          makeActive ? 1 : 0,
          parsed.displayName,
          savedStoredName,
          req.file.mimetype || '',
          parsed.sizeBytes,
          parsed.fileType,
          parsed.text,
          parsed.wordCount,
          parsed.pageCount,
          nextVersion,
          rootId
        );
      insertedId = Number(info.lastInsertRowid);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const row = db
      .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
      .get(insertedId, userId);

    return res.status(201).json({
      ok: true,
      resume: serializeLibraryItem(row),
    });
  } catch (err) {
    if (savedStoredName) {
      await deletePersistentResumeFile(req.user.id, savedStoredName);
    }
    return next(err);
  } finally {
    await cleanupTempFile(tempPath);
  }
}

export function renameLibraryItem(req, res, next) {
  try {
    const row = getResumeRowForUser(req.user.id, req.params.id);
    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }

    const title = cleanString(req.body?.title, 140);
    if (!title) {
      return next(new AppError(400, 'Resume title cannot be empty.'));
    }

    const db = getDb();
    db.prepare(
      `UPDATE resumes SET title = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
    ).run(title, row.id, req.user.id);

    const fresh = db
      .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
      .get(row.id, req.user.id);

    return res.status(200).json({
      ok: true,
      resume: serializeLibraryItem(fresh),
    });
  } catch (err) {
    return next(err);
  }
}

export function activateLibraryItem(req, res, next) {
  try {
    const row = getResumeRowForUser(req.user.id, req.params.id);
    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }

    const db = getDb();
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare('UPDATE resumes SET is_primary = 0 WHERE user_id = ?').run(req.user.id);
      db.prepare(
        `UPDATE resumes SET is_primary = 1, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
      ).run(row.id, req.user.id);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const fresh = db
      .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
      .get(row.id, req.user.id);

    return res.status(200).json({
      ok: true,
      activeResume: serializeLibraryItem(fresh),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteLibraryItem(req, res, next) {
  try {
    const row = getResumeRowForUser(req.user.id, req.params.id);
    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }

    const db = getDb();
    const wasActive = Boolean(row.is_primary);
    let promotedActive = null;

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(row.id, req.user.id);

      // If the deleted resume was active, promote the newest remaining resume automatically
      if (wasActive) {
        const nextRow = db
          .prepare(
            `SELECT * FROM resumes WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1`
          )
          .get(req.user.id);
        if (nextRow) {
          db.prepare('UPDATE resumes SET is_primary = 1 WHERE id = ? AND user_id = ?').run(
            nextRow.id,
            req.user.id
          );
          promotedActive = db
            .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
            .get(nextRow.id, req.user.id);
        }
      }
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    if (row.stored_filename) {
      await deletePersistentResumeFile(req.user.id, row.stored_filename);
    }

    return res.status(200).json({
      ok: true,
      message: 'Resume deleted successfully.',
      activeResume: promotedActive ? serializeLibraryItem(promotedActive) : null,
    });
  } catch (err) {
    return next(err);
  }
}

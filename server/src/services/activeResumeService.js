import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config/env.js';
import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { normalizeResumeData } from '../utils/validation.js';
import { serializeSavedResumeToText } from './resumeParserService.js';

function safeParseJson(raw, fallback = {}) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function getUserStorageDir(userId) {
  return path.join(config.resumeStorageDir, `user-${Number(userId)}`);
}

/**
 * Copies a validated temporary upload into persistent private user-scoped storage.
 * Uses an opaque UUID filename so original filenames or paths are never exposed on disk.
 */
export async function savePersistentResumeFile(userId, tempPath, fileType) {
  const safeExt = fileType === 'pdf' ? '.pdf' : '.docx';
  const userDir = getUserStorageDir(userId);
  await fs.mkdir(userDir, { recursive: true });
  const storedFilename = `${crypto.randomUUID()}${safeExt}`;
  const destPath = path.join(userDir, storedFilename);
  await fs.copyFile(tempPath, destPath);
  return storedFilename;
}

/**
 * Deletes a privately stored resume file with strict directory containment checks.
 */
export async function deletePersistentResumeFile(userId, storedFilename) {
  if (!storedFilename || typeof storedFilename !== 'string') return;
  const safeName = path.basename(storedFilename);
  if (safeName !== storedFilename) return;
  const userDir = path.resolve(getUserStorageDir(userId));
  const resolved = path.resolve(userDir, safeName);
  if (!resolved.startsWith(userDir + path.sep)) return;
  try {
    await fs.unlink(resolved);
  } catch {
    // Already deleted or missing — ignore safely
  }
}

/**
 * Safe metadata projection for API responses (never returns stored_filename or disk paths).
 */
export function serializeLibraryItem(row, { includePreview = false } = {}) {
  if (!row) return null;
  const item = {
    id: row.id,
    title: row.title,
    sourceType: row.source_type || 'builder',
    originalFilename: row.original_filename || '',
    fileType: row.file_type || (row.source_type === 'upload' ? 'pdf' : 'builder'),
    fileSize: row.file_size || 0,
    mimeType: row.mime_type || '',
    wordCount: row.word_count || 0,
    pageCount: row.page_count ?? null,
    processingStatus: row.processing_status || 'ready',
    version: row.version || 1,
    parentResumeId: row.parent_resume_id ?? null,
    template: row.template || 'modern',
    isActive: Boolean(row.is_primary),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (includePreview) {
    let preview = '';
    if (row.source_type === 'upload' && row.extracted_text) {
      preview = row.extracted_text.slice(0, 6000);
    } else {
      try {
        const normalized = normalizeResumeData(safeParseJson(row.data_json, {}));
        preview = serializeSavedResumeToText(normalized).text.slice(0, 6000);
      } catch {
        preview = '';
      }
    }
    item.previewText = preview;
  }

  return item;
}

/**
 * Fetches a specific resume ONLY if it belongs to userId.
 */
export function getResumeRowForUser(userId, resumeId) {
  const id = Number.parseInt(resumeId, 10);
  if (!Number.isInteger(id) || id <= 0 || String(id) !== String(resumeId)) {
    return null;
  }
  return getDb()
    .prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?')
    .get(id, userId);
}

/**
 * Returns the authenticated user's currently Active Resume row (or null).
 */
export function getActiveResumeRowForUser(userId) {
  const db = getDb();
  const active = db
    .prepare(
      `SELECT * FROM resumes
       WHERE user_id = ? AND is_primary = 1
       ORDER BY updated_at DESC, id DESC
       LIMIT 1`
    )
    .get(userId);
  return active || null;
}

/**
 * Shared backend resolver used by ALL AI features.
 * - If optionalResumeId is supplied: strictly validates ownership (404 if not owned).
 * - Otherwise: resolves the user's Active Resume from SQLite (422 if none exists).
 * Returns { row, text, wordCount, meta }.
 */
export function resolveResumeForFeature(userId, optionalResumeId = null) {
  let row = null;
  if (optionalResumeId !== null && optionalResumeId !== undefined && optionalResumeId !== '') {
    row = getResumeRowForUser(userId, optionalResumeId);
    if (!row) {
      throw new AppError(404, 'Selected resume not found in your account.');
    }
  } else {
    row = getActiveResumeRowForUser(userId);
    if (!row) {
      throw new AppError(
        422,
        'No active resume found. Please upload or select an Active Resume in Resume Library first.'
      );
    }
  }

  let extractedText = '';
  let wordCount = row.word_count || 0;
  let charCount = 0;

  if (row.source_type === 'upload') {
    extractedText = String(row.extracted_text || '').trim();
    if (!extractedText) {
      throw new AppError(
        422,
        'This uploaded resume has no extracted readable text. Please upload a text-based PDF or DOCX version.'
      );
    }
    charCount = extractedText.length;
  } else {
    const normalized = normalizeResumeData(safeParseJson(row.data_json, {}));
    const serialized = serializeSavedResumeToText(normalized);
    extractedText = serialized.text;
    wordCount = serialized.wordCount;
    charCount = serialized.charCount;
  }

  return {
    row,
    text: extractedText,
    meta: {
      id: row.id,
      title: row.title,
      version: row.version || 1,
      sourceType: row.source_type || 'builder',
      originalFilename: row.original_filename || '',
      fileType: row.file_type || (row.source_type === 'upload' ? 'pdf' : 'builder'),
      sizeBytes: row.file_size || null,
      wordCount,
      charCount,
      pageCount: row.page_count ?? null,
    },
  };
}

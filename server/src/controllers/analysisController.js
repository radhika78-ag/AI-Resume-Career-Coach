import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { normalizeResumeData } from '../utils/validation.js';
import {
  extractResumeTextFromFile,
  cleanupTempFile,
  serializeSavedResumeToText,
} from '../services/resumeParserService.js';
import { analyzeResumeText } from '../services/geminiService.js';
import { resolveResumeForFeature } from '../services/activeResumeService.js';

function safeParseJson(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function parsePositiveId(raw) {
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id <= 0 || String(id) !== String(raw)) return null;
  return id;
}

function serializeAnalysisRow(row) {
  const report = safeParseJson(row.report_json, {});
  const breakdown = safeParseJson(row.breakdown_json, []);
  const strengths = safeParseJson(row.strengths_json, []);
  const improvements = safeParseJson(row.improvements_json, []);
  const missingKeywords = safeParseJson(row.missing_keywords_json, []);

  return {
    id: row.id,
    resumeId: row.resume_id,
    resumeVersion: row.resume_version ?? null,
    resumeTitleSnapshot: row.resume_title_snapshot || row.source_name || '',
    sourceType: row.source_type,
    sourceName: row.source_name,
    overallScore: row.overall_score,
    atsEstimate: row.ats_estimate,
    breakdown,
    strengths,
    improvements,
    missingKeywords,
    // Full rich 10-point evaluation stored in report_json
    summaryVerdict: report.summaryVerdict || '',
    atsFeedback: report.atsFeedback || '',
    scoringCriteria: report.scoringCriteria || [],
    skillsAnalysis: report.skillsAnalysis || { detected: [], summary: '', strengths: '', gaps: '' },
    educationEvaluation: report.educationEvaluation || { score: 0, feedback: '', highlights: [] },
    experienceProjectEvaluation: report.experienceProjectEvaluation || {
      score: 0,
      feedback: '',
      highlights: [],
    },
    formattingFeedback: report.formattingFeedback || { score: 0, feedback: '', checklist: [] },
    weaknesses: report.weaknesses || [],
    recommendations: report.recommendations || [],
    suggestedRewrites: report.suggestedRewrites || [],
    meta: report.meta || null,
    model: report.model || '',
    createdAt: row.created_at,
  };
}

function saveAnalysisToDb(
  db,
  {
    userId,
    resumeId = null,
    resumeVersion = null,
    resumeTitleSnapshot = '',
    sourceType,
    sourceName,
    result,
    meta,
  }
) {
  const improvementsList = result.recommendations?.map((r) => r.action) || [];
  const reportPayload = {
    summaryVerdict: result.summaryVerdict,
    atsFeedback: result.atsFeedback,
    scoringCriteria: result.scoringCriteria,
    skillsAnalysis: result.skillsAnalysis,
    educationEvaluation: result.educationEvaluation,
    experienceProjectEvaluation: result.experienceProjectEvaluation,
    formattingFeedback: result.formattingFeedback,
    weaknesses: result.weaknesses,
    recommendations: result.recommendations,
    suggestedRewrites: result.suggestedRewrites,
    model: result.model,
    meta,
  };

  const info = db
    .prepare(
      `INSERT INTO resume_analyses (
        user_id, resume_id, resume_version, resume_title_snapshot, source_type, source_name,
        overall_score, ats_estimate, breakdown_json,
        strengths_json, improvements_json, missing_keywords_json, report_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      resumeId,
      resumeVersion,
      resumeTitleSnapshot || sourceName,
      sourceType,
      sourceName,
      result.overallScore,
      result.atsEstimate,
      JSON.stringify(result.breakdown),
      JSON.stringify(result.strengths),
      JSON.stringify(improvementsList),
      JSON.stringify(result.missingKeywords),
      JSON.stringify(reportPayload)
    );

  const row = db
    .prepare('SELECT * FROM resume_analyses WHERE id = ? AND user_id = ?')
    .get(Number(info.lastInsertRowid), userId);

  return serializeAnalysisRow(row);
}

/**
 * POST /api/analyses/active
 * Analyzes the authenticated user's Active Resume (or optional owned resumeId)
 * directly from persistent Resume Library storage — NO re-upload required.
 */
export async function analyzeActiveResume(req, res, next) {
  try {
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const aiResult = await analyzeResumeText({
      extractedText: resolved.text,
    });

    const db = getDb();
    const saved = saveAnalysisToDb(db, {
      userId: req.user.id,
      resumeId: resolved.meta.id,
      resumeVersion: resolved.meta.version,
      resumeTitleSnapshot: resolved.meta.title,
      sourceType: resolved.meta.sourceType === 'upload' ? 'library' : 'saved',
      sourceName: resolved.meta.originalFilename || resolved.meta.title,
      result: aiResult,
      meta: {
        fileType: resolved.meta.fileType,
        sizeBytes: resolved.meta.sizeBytes,
        wordCount: resolved.meta.wordCount,
        charCount: resolved.meta.charCount,
        pageCount: resolved.meta.pageCount,
        truncated: false,
      },
    });

    return res.status(201).json({
      ok: true,
      analysis: saved,
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/analyses/upload
 * Accepts multipart/form-data with field name "resume" (PDF or DOCX, max 5 MB).
 * Extracts readable text, analyzes with Gemini, stores history in SQLite,
 * and ALWAYS removes the temporary file afterward.
 */
export async function uploadAndAnalyzeResume(req, res, next) {
  const tempPath = req.file?.path;
  try {
    if (!req.file) {
      return next(new AppError(400, 'Please select a PDF or DOCX resume file to upload.'));
    }

    const parsed = await extractResumeTextFromFile(req.file);

    // Send ONLY extracted resume text to Gemini (never infer content from filename)
    const aiResult = await analyzeResumeText({
      extractedText: parsed.text,
    });

    const db = getDb();
    const saved = saveAnalysisToDb(db, {
      userId: req.user.id,
      resumeId: null,
      sourceType: 'upload',
      sourceName: parsed.displayName,
      result: aiResult,
      meta: {
        fileType: parsed.fileType,
        sizeBytes: parsed.sizeBytes,
        wordCount: parsed.wordCount,
        charCount: parsed.charCount,
        pageCount: parsed.pageCount,
        truncated: parsed.truncated,
      },
    });

    return res.status(201).json({
      ok: true,
      analysis: saved,
    });
  } catch (err) {
    return next(err);
  } finally {
    await cleanupTempFile(tempPath);
  }
}

/**
 * POST /api/analyses/saved/:resumeId
 * Analyzes an existing resume stored in SQLite owned by the authenticated user.
 */
export async function analyzeSavedResume(req, res, next) {
  try {
    const resumeId = parsePositiveId(req.params.resumeId);
    if (!resumeId) {
      return next(new AppError(400, 'Invalid resume ID.'));
    }

    const db = getDb();
    const row = db
      .prepare('SELECT id, title, version, data_json FROM resumes WHERE id = ? AND user_id = ?')
      .get(resumeId, req.user.id);

    if (!row) {
      return next(new AppError(404, 'Resume not found.'));
    }

    const normalized = normalizeResumeData(safeParseJson(row.data_json, {}));
    const serialized = serializeSavedResumeToText(normalized);

    const aiResult = await analyzeResumeText({
      extractedText: serialized.text,
    });

    const saved = saveAnalysisToDb(db, {
      userId: req.user.id,
      resumeId: row.id,
      resumeVersion: row.version || 1,
      resumeTitleSnapshot: row.title,
      sourceType: 'saved',
      sourceName: row.title,
      result: aiResult,
      meta: {
        fileType: 'saved',
        sizeBytes: null,
        wordCount: serialized.wordCount,
        charCount: serialized.charCount,
        pageCount: null,
        truncated: serialized.truncated,
      },
    });

    return res.status(201).json({
      ok: true,
      analysis: saved,
    });
  } catch (err) {
    return next(err);
  }
}

export function listAnalyses(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        'SELECT * FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC'
      )
      .all(req.user.id);

    return res.status(200).json({
      ok: true,
      analyses: rows.map(serializeAnalysisRow),
    });
  } catch (err) {
    return next(err);
  }
}

export function getAnalysis(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid analysis ID.'));

    const row = getDb()
      .prepare('SELECT * FROM resume_analyses WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);

    if (!row) return next(new AppError(404, 'Analysis report not found.'));

    return res.status(200).json({
      ok: true,
      analysis: serializeAnalysisRow(row),
    });
  } catch (err) {
    return next(err);
  }
}

export function deleteAnalysis(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid analysis ID.'));

    const info = getDb()
      .prepare('DELETE FROM resume_analyses WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (info.changes === 0) return next(new AppError(404, 'Analysis report not found.'));

    return res.status(200).json({
      ok: true,
      message: 'Analysis report deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { cleanString } from '../utils/validation.js';
import { resolveResumeForFeature } from '../services/activeResumeService.js';
import {
  matchResumeWithJob,
  analyzeCareerGapFromResume,
  generateCareerRoadmapFromResume,
  generateMockInterviewQuestions,
  evaluateMockInterviewAnswer,
  extractPortfolioFromResume,
  researchRolesFromResume,
  recommendProjectsFromGap,
  recommendCertificationsFromGap,
} from '../services/resumeAiFeaturesService.js';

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

function serializeJobMatch(row) {
  const report = safeParseJson(row.report_json, {});
  return {
    id: row.id,
    resumeId: row.resume_id,
    resumeVersion: row.resume_version || 1,
    resumeTitle: row.resume_title_snapshot || 'Resume',
    jobRole: row.job_role,
    companyName: row.company_name,
    overallScore: row.overall_score,
    createdAt: row.created_at,
    ...report,
  };
}

// =============================================================================
// JOB MATCHER (uses Active Resume or validated owned resumeId)
// =============================================================================
export async function runJobMatch(req, res, next) {
  try {
    const jobDescription = cleanString(req.body?.jobDescription, 12000);
    if (jobDescription.length < 30) {
      return next(
        new AppError(400, 'Please paste a job description (at least 30 characters) to compare.')
      );
    }

    const jobRole = cleanString(req.body?.jobRole, 140);
    const companyName = cleanString(req.body?.companyName, 140);
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);

    const ai = await matchResumeWithJob({
      resumeText: resolved.text,
      jobDescription,
      jobRole,
      companyName,
    });

    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO job_matches (
          user_id, resume_id, resume_version, resume_title_snapshot,
          job_role, company_name, job_description, overall_score, report_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        resolved.meta.id,
        resolved.meta.version,
        resolved.meta.title,
        jobRole,
        companyName,
        jobDescription,
        ai.overallScore,
        JSON.stringify(ai)
      );

    const row = db
      .prepare('SELECT * FROM job_matches WHERE id = ? AND user_id = ?')
      .get(Number(info.lastInsertRowid), req.user.id);

    return res.status(201).json({
      ok: true,
      match: serializeJobMatch(row),
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export function listJobMatches(req, res, next) {
  try {
    const rows = getDb()
      .prepare('SELECT * FROM job_matches WHERE user_id = ? ORDER BY created_at DESC, id DESC')
      .all(req.user.id);
    return res.status(200).json({ ok: true, matches: rows.map(serializeJobMatch) });
  } catch (err) {
    return next(err);
  }
}

export function deleteJobMatch(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid match report ID.'));
    const info = getDb()
      .prepare('DELETE FROM job_matches WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);
    if (info.changes === 0) return next(new AppError(404, 'Match report not found.'));
    return res.status(200).json({ ok: true, message: 'Match report deleted.' });
  } catch (err) {
    return next(err);
  }
}

function serializeGapAnalysis(row) {
  const report = safeParseJson(row.report_json, {});
  return {
    id: row.id,
    resumeId: row.resume_id,
    resumeVersion: row.resume_version || 1,
    resumeTitle: row.resume_title_snapshot || 'Resume',
    targetRole: row.target_role,
    readinessEstimate: row.readiness_estimate,
    createdAt: row.created_at,
    ...report,
  };
}

function serializeRecommendedProject(row) {
  return {
    id: row.id,
    gapAnalysisId: row.gap_analysis_id,
    resumeId: row.resume_id,
    resumeVersion: row.resume_version || 1,
    resumeTitle: row.resume_title_snapshot || 'Resume',
    targetRole: row.target_role,
    title: row.title,
    description: row.description,
    skillsDeveloped: safeParseJson(row.skills_json, []),
    difficulty: row.difficulty,
    estimatedTime: row.estimated_time,
    relevance: row.relevance,
    techStack: safeParseJson(row.tech_stack_json, []),
    milestones: safeParseJson(row.milestones_json, []),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeRecommendedCert(row) {
  return {
    id: row.id,
    gapAnalysisId: row.gap_analysis_id,
    resumeId: row.resume_id,
    resumeVersion: row.resume_version || 1,
    resumeTitle: row.resume_title_snapshot || 'Resume',
    targetRole: row.target_role,
    name: row.name,
    organization: row.organization,
    credentialType: row.credential_type,
    skillsCovered: safeParseJson(row.skills_json, []),
    difficulty: row.difficulty,
    estimatedPrepTime: row.estimated_prep_time,
    relevance: row.relevance,
    officialUrl: row.official_url,
    createdAt: row.created_at,
  };
}

const VALID_PROJECT_STATUSES = new Set(['Not Started', 'In Progress', 'Completed']);

function getLatestGapAnalysisRow(userId, optionalGapId = null) {
  const db = getDb();
  if (optionalGapId) {
    const id = parsePositiveId(optionalGapId);
    if (!id) return null;
    return db
      .prepare('SELECT * FROM career_gap_analyses WHERE id = ? AND user_id = ?')
      .get(id, userId);
  }
  return db
    .prepare(
      'SELECT * FROM career_gap_analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1'
    )
    .get(userId);
}

// =============================================================================
// CAREER GAP ANALYSIS (uses Active Resume & persists snapshot in SQLite)
// =============================================================================
export async function runCareerGap(req, res, next) {
  try {
    const db = getDb();
    const profileRow = db
      .prepare('SELECT target_career FROM user_profiles WHERE user_id = ?')
      .get(req.user.id);
    const targetRole = cleanString(req.body?.targetRole, 140) || profileRow?.target_career || '';
    if (!targetRole) {
      return next(
        new AppError(400, 'Please enter a target career role to analyze gaps against.')
      );
    }

    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const gap = await analyzeCareerGapFromResume({
      resumeText: resolved.text,
      targetRole,
    });

    const info = db
      .prepare(
        `INSERT INTO career_gap_analyses (
          user_id, resume_id, resume_version, resume_title_snapshot,
          target_role, readiness_estimate, report_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        resolved.meta.id,
        resolved.meta.version,
        resolved.meta.title,
        targetRole,
        gap.readinessEstimate || 0,
        JSON.stringify(gap)
      );
    const gapAnalysisId = Number(info.lastInsertRowid);

    return res.status(200).json({
      ok: true,
      gapAnalysisId,
      gap: { ...gap, id: gapAnalysisId },
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export function getLatestCareerGap(req, res, next) {
  try {
    const db = getDb();
    const gapRow = getLatestGapAnalysisRow(req.user.id);
    const projectRows = db
      .prepare(
        `SELECT * FROM recommended_projects
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(req.user.id);
    const certRows = db
      .prepare(
        `SELECT * FROM recommended_certifications
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(req.user.id);

    return res.status(200).json({
      ok: true,
      gap: gapRow ? serializeGapAnalysis(gapRow) : null,
      usedResume: gapRow
        ? {
            id: gapRow.resume_id,
            title: gapRow.resume_title_snapshot || 'Resume',
            version: gapRow.resume_version || 1,
          }
        : null,
      projects: projectRows.map(serializeRecommendedProject),
      certifications: certRows.map(serializeRecommendedCert),
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// RECOMMENDED PROJECTS (from Active Resume + Career Gap + avoids existing projects)
// =============================================================================
export function listRecommendedProjects(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        `SELECT * FROM recommended_projects
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(req.user.id);
    return res.status(200).json({
      ok: true,
      projects: rows.map(serializeRecommendedProject),
    });
  } catch (err) {
    return next(err);
  }
}

export async function generateRecommendedProjects(req, res, next) {
  try {
    const db = getDb();
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);

    const gapRow =
      req.body?.gapAnalysisId !== undefined && req.body?.gapAnalysisId !== null && req.body?.gapAnalysisId !== ''
        ? getLatestGapAnalysisRow(req.user.id, req.body.gapAnalysisId)
        : getLatestGapAnalysisRow(req.user.id);

    if (req.body?.gapAnalysisId && !gapRow) {
      return next(new AppError(404, 'Career gap analysis not found in your account.'));
    }

    const gapReport = gapRow ? safeParseJson(gapRow.report_json, {}) : {};
    const profileRow = db
      .prepare('SELECT target_career FROM user_profiles WHERE user_id = ?')
      .get(req.user.id);

    const targetRole =
      cleanString(req.body?.targetRole, 140) ||
      gapRow?.target_role ||
      profileRow?.target_career ||
      '';
    if (!targetRole) {
      return next(
        new AppError(400, 'Please enter a target career role or run Career Gap Analysis first.')
      );
    }

    const missingSkills = Array.isArray(req.body?.missingSkills) && req.body.missingSkills.length
      ? req.body.missingSkills
      : Array.isArray(gapReport.missingSkills)
        ? gapReport.missingSkills
        : [];
    const currentSkills = Array.isArray(gapReport.currentSkills)
      ? gapReport.currentSkills.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
      : [];

    // Also exclude projects the user already built in their Portfolio Builder
    const existingPortfolioProjects = db
      .prepare('SELECT title FROM projects WHERE user_id = ?')
      .all(req.user.id)
      .map((r) => r.title)
      .filter(Boolean);
    const completedRecommended = db
      .prepare(
        `SELECT title FROM recommended_projects
         WHERE user_id = ? AND status = 'Completed'`
      )
      .all(req.user.id)
      .map((r) => r.title)
      .filter(Boolean);

    const existingProjectTitles = Array.from(
      new Set([...existingPortfolioProjects, ...completedRecommended])
    );

    const generated = await recommendProjectsFromGap({
      resumeText: resolved.text,
      targetRole,
      missingSkills,
      currentSkills,
      existingProjectTitles,
    });

    const insertStmt = db.prepare(
      `INSERT INTO recommended_projects (
        user_id, gap_analysis_id, resume_id, resume_version, resume_title_snapshot,
        target_role, title, description, skills_json, difficulty, estimated_time,
        relevance, tech_stack_json, milestones_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Not Started')`
    );

    const insertedIds = [];
    db.exec('BEGIN IMMEDIATE;');
    try {
      for (const proj of generated.projects) {
        const info = insertStmt.run(
          req.user.id,
          gapRow ? gapRow.id : null,
          resolved.meta.id,
          resolved.meta.version,
          resolved.meta.title,
          targetRole,
          proj.title,
          proj.description,
          JSON.stringify(proj.skillsDeveloped),
          proj.difficulty,
          proj.estimatedTime,
          proj.relevance,
          JSON.stringify(proj.techStack),
          JSON.stringify(proj.milestones)
        );
        insertedIds.push(Number(info.lastInsertRowid));
      }
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const placeholders = insertedIds.map(() => '?').join(',');
    const freshRows = db
      .prepare(
        `SELECT * FROM recommended_projects
         WHERE user_id = ? AND id IN (${placeholders})
         ORDER BY id ASC`
      )
      .all(req.user.id, ...insertedIds);

    return res.status(201).json({
      ok: true,
      projects: freshRows.map(serializeRecommendedProject),
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export function updateRecommendedProjectStatus(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid recommended project ID.'));

    const status = cleanString(req.body?.status, 30);
    if (!VALID_PROJECT_STATUSES.has(status)) {
      return next(
        new AppError(400, 'Status must be "Not Started", "In Progress", or "Completed".')
      );
    }

    const db = getDb();
    const info = db
      .prepare(
        `UPDATE recommended_projects
         SET status = ?, updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      )
      .run(status, id, req.user.id);
    if (info.changes === 0) {
      return next(new AppError(404, 'Recommended project not found.'));
    }

    const fresh = db
      .prepare('SELECT * FROM recommended_projects WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);

    return res.status(200).json({
      ok: true,
      project: serializeRecommendedProject(fresh),
    });
  } catch (err) {
    return next(err);
  }
}

export function deleteRecommendedProject(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid recommended project ID.'));
    const info = getDb()
      .prepare('DELETE FROM recommended_projects WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);
    if (info.changes === 0) {
      return next(new AppError(404, 'Recommended project not found.'));
    }
    return res.status(200).json({ ok: true, message: 'Recommended project deleted.' });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// RECOMMENDED CERTIFICATIONS (verified official links, dist. cert vs course)
// =============================================================================
export function listRecommendedCertifications(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        `SELECT * FROM recommended_certifications
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(req.user.id);
    return res.status(200).json({
      ok: true,
      certifications: rows.map(serializeRecommendedCert),
    });
  } catch (err) {
    return next(err);
  }
}

export async function generateRecommendedCertifications(req, res, next) {
  try {
    const db = getDb();
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);

    const gapRow =
      req.body?.gapAnalysisId !== undefined && req.body?.gapAnalysisId !== null && req.body?.gapAnalysisId !== ''
        ? getLatestGapAnalysisRow(req.user.id, req.body.gapAnalysisId)
        : getLatestGapAnalysisRow(req.user.id);

    if (req.body?.gapAnalysisId && !gapRow) {
      return next(new AppError(404, 'Career gap analysis not found in your account.'));
    }

    const gapReport = gapRow ? safeParseJson(gapRow.report_json, {}) : {};
    const profileRow = db
      .prepare('SELECT target_career FROM user_profiles WHERE user_id = ?')
      .get(req.user.id);

    const targetRole =
      cleanString(req.body?.targetRole, 140) ||
      gapRow?.target_role ||
      profileRow?.target_career ||
      '';
    if (!targetRole) {
      return next(
        new AppError(400, 'Please enter a target career role or run Career Gap Analysis first.')
      );
    }

    const missingSkills = Array.isArray(req.body?.missingSkills) && req.body.missingSkills.length
      ? req.body.missingSkills
      : Array.isArray(gapReport.missingSkills)
        ? gapReport.missingSkills
        : [];
    const currentSkills = Array.isArray(gapReport.currentSkills)
      ? gapReport.currentSkills.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
      : [];

    const generated = await recommendCertificationsFromGap({
      resumeText: resolved.text,
      targetRole,
      missingSkills,
      currentSkills,
    });

    const insertStmt = db.prepare(
      `INSERT INTO recommended_certifications (
        user_id, gap_analysis_id, resume_id, resume_version, resume_title_snapshot,
        target_role, name, organization, credential_type, skills_json,
        difficulty, estimated_prep_time, relevance, official_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertedIds = [];
    db.exec('BEGIN IMMEDIATE;');
    try {
      for (const cert of generated.certifications) {
        const info = insertStmt.run(
          req.user.id,
          gapRow ? gapRow.id : null,
          resolved.meta.id,
          resolved.meta.version,
          resolved.meta.title,
          targetRole,
          cert.name,
          cert.organization,
          cert.credentialType,
          JSON.stringify(cert.skillsCovered),
          cert.difficulty,
          cert.estimatedPrepTime,
          cert.relevance,
          cert.officialUrl
        );
        insertedIds.push(Number(info.lastInsertRowid));
      }
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const placeholders = insertedIds.map(() => '?').join(',');
    const freshRows = db
      .prepare(
        `SELECT * FROM recommended_certifications
         WHERE user_id = ? AND id IN (${placeholders})
         ORDER BY id ASC`
      )
      .all(req.user.id, ...insertedIds);

    return res.status(201).json({
      ok: true,
      certifications: freshRows.map(serializeRecommendedCert),
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export function deleteRecommendedCertification(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid certification ID.'));
    const info = getDb()
      .prepare('DELETE FROM recommended_certifications WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);
    if (info.changes === 0) {
      return next(new AppError(404, 'Recommended certification not found.'));
    }
    return res.status(200).json({ ok: true, message: 'Recommended certification deleted.' });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// CAREER ROADMAP (generates from Active Resume + persists in career_roadmaps)
// =============================================================================
export async function generateRoadmap(req, res, next) {
  try {
    const db = getDb();
    const profileRow = db
      .prepare('SELECT target_career, education, headline FROM user_profiles WHERE user_id = ?')
      .get(req.user.id);

    const targetRole = cleanString(req.body?.targetRole, 140) || profileRow?.target_career || '';
    if (!targetRole) {
      return next(new AppError(400, 'Please enter a target career role first.'));
    }
    const skillLevel = cleanString(req.body?.skillLevel || 'Intermediate Beginner', 60);
    const targetDuration = cleanString(req.body?.targetDuration || '6 Months', 40);
    const dailyStudyTime = cleanString(req.body?.dailyStudyTime || '2 Hours / Day', 40);

    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const profileContext = [profileRow?.headline, profileRow?.education].filter(Boolean).join(' | ');

    const generated = await generateCareerRoadmapFromResume({
      resumeText: resolved.text,
      targetRole,
      skillLevel,
      targetDuration,
      dailyStudyTime,
      profileContext,
    });

    db.exec('BEGIN IMMEDIATE;');
    let insertedId;
    try {
      db.prepare('UPDATE career_roadmaps SET is_active = 0 WHERE user_id = ?').run(req.user.id);
      const info = db
        .prepare(
          `INSERT INTO career_roadmaps (
            user_id, target_role, skill_level, target_duration, daily_study_time,
            phases_json, overall_progress, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(
          req.user.id,
          targetRole,
          skillLevel,
          targetDuration,
          dailyStudyTime,
          JSON.stringify(generated.phases),
          generated.overallProgress
        );
      insertedId = Number(info.lastInsertRowid);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    const row = db
      .prepare('SELECT * FROM career_roadmaps WHERE id = ? AND user_id = ?')
      .get(insertedId, req.user.id);

    return res.status(201).json({
      ok: true,
      roadmap: {
        id: row.id,
        targetRole: row.target_role,
        skillLevel: row.skill_level,
        targetDuration: row.target_duration,
        dailyStudyTime: row.daily_study_time,
        phases: safeParseJson(row.phases_json, []),
        overallProgress: row.overall_progress,
        isActive: Boolean(row.is_active),
        updatedAt: row.updated_at,
      },
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export function updateRoadmapPhases(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid roadmap ID.'));

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM career_roadmaps WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);
    if (!existing) return next(new AppError(404, 'Roadmap not found.'));

    if (!Array.isArray(req.body?.phases)) {
      return next(new AppError(400, 'phases must be an array.'));
    }

    const phases = req.body.phases.slice(0, 12);
    const overallProgress = phases.length
      ? Math.round(
          phases.reduce((acc, p) => acc + (p.status === 'completed' ? 100 : Number(p.progress) || 0), 0) /
            phases.length
        )
      : 0;

    db.prepare(
      `UPDATE career_roadmaps
       SET phases_json = ?, overall_progress = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(JSON.stringify(phases), overallProgress, id, req.user.id);

    const fresh = db
      .prepare('SELECT * FROM career_roadmaps WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);

    return res.status(200).json({
      ok: true,
      roadmap: {
        id: fresh.id,
        targetRole: fresh.target_role,
        skillLevel: fresh.skill_level,
        targetDuration: fresh.target_duration,
        dailyStudyTime: fresh.daily_study_time,
        phases: safeParseJson(fresh.phases_json, []),
        overallProgress: fresh.overall_progress,
        isActive: Boolean(fresh.is_active),
        updatedAt: fresh.updated_at,
      },
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// MOCK INTERVIEW (grounded in Active Resume)
// =============================================================================
export async function generateInterviewQuestionsHandler(req, res, next) {
  try {
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const result = await generateMockInterviewQuestions({
      resumeText: resolved.text,
      targetRole: cleanString(req.body?.targetRole, 120),
      interviewType: cleanString(req.body?.interviewType || 'Mixed', 40),
      difficulty: cleanString(req.body?.difficulty || 'Intermediate', 40),
      count: Number(req.body?.count) || 4,
    });
    return res.status(200).json({
      ok: true,
      ...result,
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

export async function evaluateInterviewAnswerHandler(req, res, next) {
  try {
    const question = cleanString(req.body?.question, 600);
    const userAnswer = cleanString(req.body?.userAnswer, 4000);
    if (!question || userAnswer.length < 10) {
      return next(new AppError(400, 'Please enter a brief answer before submitting.'));
    }
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const feedback = await evaluateMockInterviewAnswer({
      resumeText: resolved.text,
      question,
      userAnswer,
    });
    return res.status(200).json({ ok: true, feedback, usedResume: resolved.meta });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// PORTFOLIO CONTEXT EXTRACTION (from Active Resume)
// =============================================================================
export async function getPortfolioContext(req, res, next) {
  try {
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId || req.query?.resumeId);
    const extracted = await extractPortfolioFromResume({ resumeText: resolved.text });
    return res.status(200).json({
      ok: true,
      context: extracted,
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// COMPANY / ROLE ALIGNMENT RESEARCH (from Active Resume — never invents vacancies)
// =============================================================================
export async function runCompanyResearch(req, res, next) {
  try {
    const resolved = resolveResumeForFeature(req.user.id, req.body?.resumeId);
    const research = await researchRolesFromResume({
      resumeText: resolved.text,
      targetRole: cleanString(req.body?.targetRole, 120),
      focusArea: cleanString(req.body?.focusArea, 120),
    });
    return res.status(200).json({
      ok: true,
      research,
      usedResume: resolved.meta,
    });
  } catch (err) {
    return next(err);
  }
}

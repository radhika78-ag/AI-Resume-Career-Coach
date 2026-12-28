import { getDb } from '../db/connection.js';
import { AppError } from '../utils/httpError.js';
import { cleanString, sanitizeUrl } from '../utils/validation.js';

const VALID_APP_STATUSES = new Set(['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected']);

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

function computeProfileCompletion(userRow, profileRow) {
  if (!userRow) return 0;
  const checks = [
    Boolean(profileRow?.full_name || userRow.full_name),
    Boolean(profileRow?.headline),
    Boolean(profileRow?.target_career),
    Boolean(profileRow?.bio),
    Boolean(profileRow?.location),
    Boolean(profileRow?.education),
    safeParseJson(profileRow?.skills_json, []).length > 0,
    Boolean(profileRow?.linkedin_url || profileRow?.github_url),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

// =============================================================================
// GET /api/dashboard/summary — Real SQLite stats for the logged-in user
// =============================================================================
export function getDashboardSummary(req, res, next) {
  try {
    const db = getDb();
    const userId = req.user.id;

    const userRow = db
      .prepare('SELECT id, email, full_name, created_at FROM users WHERE id = ?')
      .get(userId);
    const profileRow = db
      .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
      .get(userId);

    const resumeCount =
      db.prepare('SELECT COUNT(*) AS cnt FROM resumes WHERE user_id = ?').get(userId)?.cnt || 0;
    const latestAnalysis = db
      .prepare(
        `SELECT id, overall_score, ats_estimate, created_at
         FROM resume_analyses
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 1`
      )
      .get(userId);

    const appRows = db
      .prepare(
        `SELECT id, company, role, status, applied_date, interview_date, updated_at
         FROM job_applications
         WHERE user_id = ?
         ORDER BY updated_at DESC, id DESC`
      )
      .all(userId);

    const projectCount =
      db.prepare('SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?').get(userId)?.cnt || 0;

    const activeRoadmap = db
      .prepare(
        `SELECT id, target_role, skill_level, target_duration, daily_study_time, phases_json, overall_progress, updated_at
         FROM career_roadmaps
         WHERE user_id = ? AND is_active = 1
         ORDER BY updated_at DESC, id DESC
         LIMIT 1`
      )
      .get(userId);

    const skills = safeParseJson(profileRow?.skills_json, []);
    const profileCompletion = computeProfileCompletion(userRow, profileRow);

    const resumeCompletion = resumeCount > 0 ? 100 : 0;
    const skillsCompletion = Math.min(100, skills.length * 10);
    const projectCompletion = Math.min(100, projectCount * 25);

    const statusCounts = { Applied: 0, Assessment: 0, Interview: 0, Offer: 0, Rejected: 0 };
    for (const row of appRows) {
      if (statusCounts[row.status] !== undefined) statusCounts[row.status] += 1;
    }

    // Build real activity feed strictly from actual user DB rows
    const activityItems = [];
    const recentResumes = db
      .prepare(
        'SELECT id, title, updated_at FROM resumes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 3'
      )
      .all(userId);
    for (const r of recentResumes) {
      activityItems.push({
        id: `res-${r.id}`,
        type: 'resume',
        title: `Saved resume — ${r.title}`,
        timestamp: r.updated_at,
      });
    }
    const recentProjects = db
      .prepare(
        'SELECT id, title, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 3'
      )
      .all(userId);
    for (const p of recentProjects) {
      activityItems.push({
        id: `proj-${p.id}`,
        type: 'project',
        title: `Added project — ${p.title}`,
        timestamp: p.updated_at,
      });
    }
    for (const a of appRows.slice(0, 3)) {
      activityItems.push({
        id: `app-${a.id}`,
        type: 'application',
        title: `Application (${a.status}) — ${a.role} at ${a.company}`,
        timestamp: a.updated_at,
      });
    }
    if (latestAnalysis) {
      activityItems.push({
        id: `ana-${latestAnalysis.id}`,
        type: 'analysis',
        title: `Resume analysed — Score ${latestAnalysis.overall_score}/100`,
        timestamp: latestAnalysis.created_at,
      });
    }
    activityItems.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

    const matchRows = db
      .prepare(
        `SELECT id, job_role, company_name, overall_score, resume_version, resume_title_snapshot, created_at
         FROM job_matches
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`
      )
      .all(userId);
    const avgJobMatch =
      matchRows.length > 0
        ? Math.round(
            matchRows.reduce((sum, m) => sum + (m.overall_score || 0), 0) / matchRows.length
          )
        : null;

    const activeResumeRow = db
      .prepare(
        `SELECT id, title, original_filename, file_type, source_type, version
         FROM resumes
         WHERE user_id = ? AND is_primary = 1
         ORDER BY updated_at DESC, id DESC
         LIMIT 1`
      )
      .get(userId);

    const roadmapPhases = activeRoadmap ? safeParseJson(activeRoadmap.phases_json, []) : [];

    return res.status(200).json({
      ok: true,
      summary: {
        activeResume: activeResumeRow
          ? {
              id: activeResumeRow.id,
              title: activeResumeRow.title,
              originalFilename: activeResumeRow.original_filename || '',
              fileType: activeResumeRow.file_type || activeResumeRow.source_type,
              version: activeResumeRow.version || 1,
            }
          : null,
        stats: {
          resumeCount,
          latestResumeScore: latestAnalysis ? latestAnalysis.overall_score : null,
          skillsCount: skills.length,
          applicationsCount: appRows.length,
          interviewsCount: statusCounts.Interview,
          projectsCount: projectCount,
          jobMatchesCount: matchRows.length,
          averageJobMatch: avgJobMatch,
        },
        readiness: {
          profileCompletion,
          resumeCompletion,
          skillsDevelopment: skillsCompletion,
          projectCompletion,
          overall: Math.round(
            (profileCompletion + resumeCompletion + skillsCompletion + projectCompletion) / 4
          ),
        },
        applicationCounts: statusCounts,
        roadmap: activeRoadmap
          ? {
              id: activeRoadmap.id,
              targetRole: activeRoadmap.target_role,
              skillLevel: activeRoadmap.skill_level,
              targetDuration: activeRoadmap.target_duration,
              dailyStudyTime: activeRoadmap.daily_study_time,
              overallProgress: activeRoadmap.overall_progress,
              phases: roadmapPhases,
              updatedAt: activeRoadmap.updated_at,
            }
          : null,
        jobMatches: matchRows.slice(0, 3).map((m) => ({
          id: m.id,
          role: m.job_role || 'Matched Role',
          company: m.company_name || `Matched vs ${m.resume_title_snapshot} (v${m.resume_version})`,
          location: `Resume v${m.resume_version}`,
          match: m.overall_score,
        })),
        recommendations: [],
        recentActivity: activityItems.slice(0, 6),
      },
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// PROJECTS & PORTFOLIO CRUD (/api/projects)
// =============================================================================
function serializeProject(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    category: row.category,
    description: row.description,
    technologies: safeParseJson(row.technologies_json, []),
    githubUrl: row.github_url,
    liveUrl: row.live_url,
    image: row.image_url,
    portfolioFeatured: Boolean(row.portfolio_featured),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listProjects(req, res, next) {
  try {
    const db = getDb();
    const rows = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
      .all(req.user.id);
    return res.status(200).json({ ok: true, projects: rows.map(serializeProject) });
  } catch (err) {
    return next(err);
  }
}

export function createProject(req, res, next) {
  try {
    const title = cleanString(req.body?.title, 160);
    if (!title) return next(new AppError(400, 'Project title is required.'));

    const category = cleanString(req.body?.category || 'Backend', 60);
    const description = cleanString(req.body?.description, 2000);
    const technologies = Array.isArray(req.body?.technologies)
      ? req.body.technologies.map((t) => cleanString(t, 60)).filter(Boolean).slice(0, 25)
      : [];
    const githubUrl = sanitizeUrl(req.body?.githubUrl || '');
    if (githubUrl === null) return next(new AppError(400, 'GitHub URL must be a valid http(s) URL.'));
    const liveUrl = sanitizeUrl(req.body?.liveUrl || '');
    if (liveUrl === null) return next(new AppError(400, 'Live demo URL must be a valid http(s) URL.'));

    // Limit base64 image payloads conservatively
    const imageUrl = typeof req.body?.image === 'string' && req.body.image.length <= 700000
      ? req.body.image
      : '';

    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO projects (user_id, title, category, description, technologies_json, github_url, live_url, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        title,
        category,
        description,
        JSON.stringify(technologies),
        githubUrl,
        liveUrl,
        imageUrl
      );

    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(Number(info.lastInsertRowid));
    return res.status(201).json({ ok: true, project: serializeProject(row) });
  } catch (err) {
    return next(err);
  }
}

export function updateProject(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid project ID.'));

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);
    if (!existing) return next(new AppError(404, 'Project not found.'));

    const title = req.body?.title !== undefined ? cleanString(req.body.title, 160) : existing.title;
    if (!title) return next(new AppError(400, 'Project title is required.'));

    const githubUrl =
      req.body?.githubUrl !== undefined ? sanitizeUrl(req.body.githubUrl) : existing.github_url;
    if (githubUrl === null) return next(new AppError(400, 'GitHub URL must be a valid http(s) URL.'));

    const liveUrl =
      req.body?.liveUrl !== undefined ? sanitizeUrl(req.body.liveUrl) : existing.live_url;
    if (liveUrl === null) return next(new AppError(400, 'Live demo URL must be a valid http(s) URL.'));

    const technologies = Array.isArray(req.body?.technologies)
      ? JSON.stringify(req.body.technologies.map((t) => cleanString(t, 60)).filter(Boolean).slice(0, 25))
      : existing.technologies_json;

    const imageUrl =
      typeof req.body?.image === 'string' && req.body.image.length <= 700000
        ? req.body.image
        : existing.image_url;

    db.prepare(
      `UPDATE projects
       SET title = ?, category = ?, description = ?, technologies_json = ?,
           github_url = ?, live_url = ?, image_url = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      title,
      req.body?.category !== undefined ? cleanString(req.body.category, 60) : existing.category,
      req.body?.description !== undefined ? cleanString(req.body.description, 2000) : existing.description,
      technologies,
      githubUrl,
      liveUrl,
      imageUrl,
      id,
      req.user.id
    );

    const fresh = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(id, req.user.id);
    return res.status(200).json({ ok: true, project: serializeProject(fresh) });
  } catch (err) {
    return next(err);
  }
}

export function deleteProject(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid project ID.'));

    const info = getDb()
      .prepare('DELETE FROM projects WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);
    if (info.changes === 0) return next(new AppError(404, 'Project not found.'));

    return res.status(200).json({ ok: true, message: 'Project deleted successfully.' });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// JOB APPLICATIONS CRUD (/api/applications)
// =============================================================================
function serializeApplication(row) {
  return {
    id: row.id,
    userId: row.user_id,
    company: row.company,
    role: row.role,
    location: row.location,
    status: row.status,
    appliedDate: row.applied_date,
    interviewDate: row.interview_date,
    link: row.job_url,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listApplications(req, res, next) {
  try {
    const rows = getDb()
      .prepare('SELECT * FROM job_applications WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
      .all(req.user.id);
    return res.status(200).json({ ok: true, applications: rows.map(serializeApplication) });
  } catch (err) {
    return next(err);
  }
}

export function createApplication(req, res, next) {
  try {
    const company = cleanString(req.body?.company, 160);
    const role = cleanString(req.body?.role, 160);
    if (!company || !role) {
      return next(new AppError(400, 'Company and job role are required.'));
    }

    const status = VALID_APP_STATUSES.has(req.body?.status) ? req.body.status : 'Applied';
    const link = sanitizeUrl(req.body?.link || '');
    if (link === null) return next(new AppError(400, 'Job posting URL must be a valid http(s) URL.'));

    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO job_applications (user_id, company, role, location, status, applied_date, interview_date, job_url, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        company,
        role,
        cleanString(req.body?.location, 120),
        status,
        cleanString(req.body?.appliedDate, 40),
        cleanString(req.body?.interviewDate, 40),
        link,
        cleanString(req.body?.notes, 2000)
      );

    const row = db
      .prepare('SELECT * FROM job_applications WHERE id = ?')
      .get(Number(info.lastInsertRowid));
    return res.status(201).json({ ok: true, application: serializeApplication(row) });
  } catch (err) {
    return next(err);
  }
}

export function updateApplication(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid application ID.'));

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM job_applications WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);
    if (!existing) return next(new AppError(404, 'Application not found.'));

    const company = req.body?.company !== undefined ? cleanString(req.body.company, 160) : existing.company;
    const role = req.body?.role !== undefined ? cleanString(req.body.role, 160) : existing.role;
    if (!company || !role) {
      return next(new AppError(400, 'Company and job role are required.'));
    }

    const status =
      req.body?.status !== undefined
        ? VALID_APP_STATUSES.has(req.body.status)
          ? req.body.status
          : null
        : existing.status;
    if (!status) {
      return next(new AppError(400, 'Invalid application status.'));
    }

    const link = req.body?.link !== undefined ? sanitizeUrl(req.body.link) : existing.job_url;
    if (link === null) return next(new AppError(400, 'Job posting URL must be a valid http(s) URL.'));

    db.prepare(
      `UPDATE job_applications
       SET company = ?, role = ?, location = ?, status = ?, applied_date = ?,
           interview_date = ?, job_url = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      company,
      role,
      req.body?.location !== undefined ? cleanString(req.body.location, 120) : existing.location,
      status,
      req.body?.appliedDate !== undefined ? cleanString(req.body.appliedDate, 40) : existing.applied_date,
      req.body?.interviewDate !== undefined ? cleanString(req.body.interviewDate, 40) : existing.interview_date,
      link,
      req.body?.notes !== undefined ? cleanString(req.body.notes, 2000) : existing.notes,
      id,
      req.user.id
    );

    const fresh = db
      .prepare('SELECT * FROM job_applications WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);
    return res.status(200).json({ ok: true, application: serializeApplication(fresh) });
  } catch (err) {
    return next(err);
  }
}

export function deleteApplication(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return next(new AppError(400, 'Invalid application ID.'));

    const info = getDb()
      .prepare('DELETE FROM job_applications WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);
    if (info.changes === 0) return next(new AppError(404, 'Application not found.'));

    return res.status(200).json({ ok: true, message: 'Application deleted successfully.' });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// CAREER ROADMAPS (/api/roadmaps) — Read-only / user-scoped list until AI phase
// =============================================================================
export function listRoadmaps(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        'SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_active DESC, updated_at DESC, id DESC'
      )
      .all(req.user.id);
    return res.status(200).json({
      ok: true,
      roadmaps: rows.map((row) => ({
        id: row.id,
        targetRole: row.target_role,
        skillLevel: row.skill_level,
        targetDuration: row.target_duration,
        dailyStudyTime: row.daily_study_time,
        phases: safeParseJson(row.phases_json, []),
        overallProgress: row.overall_progress,
        isActive: Boolean(row.is_active),
        updatedAt: row.updated_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

// =============================================================================
// RESUME ANALYSIS HISTORY (/api/analyses) — Read-only user-scoped history
// =============================================================================
export function listAnalyses(req, res, next) {
  try {
    const rows = getDb()
      .prepare(
        'SELECT * FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC'
      )
      .all(req.user.id);
    return res.status(200).json({
      ok: true,
      analyses: rows.map((row) => ({
        id: row.id,
        resumeId: row.resume_id,
        sourceType: row.source_type,
        sourceName: row.source_name,
        overallScore: row.overall_score,
        atsEstimate: row.ats_estimate,
        breakdown: safeParseJson(row.breakdown_json, []),
        strengths: safeParseJson(row.strengths_json, []),
        improvements: safeParseJson(row.improvements_json, []),
        missingKeywords: safeParseJson(row.missing_keywords_json, []),
        createdAt: row.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

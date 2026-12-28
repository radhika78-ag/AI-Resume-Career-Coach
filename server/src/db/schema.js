/**
 * SQLite Database Schema for AI Resume & Career Coach
 * Tables:
 *  1. users
 *  2. sessions          (opaque cookie session tokens stored as SHA-256 hashes)
 *  3. user_profiles
 *  4. resumes
 *  5. resume_analyses
 *  6. projects          (projects & portfolio entries)
 *  7. job_applications
 *  8. career_roadmaps
 */
export const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS user_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    headline TEXT NOT NULL DEFAULT '',
    target_career TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    education TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    experience_json TEXT NOT NULL DEFAULT '[]',
    linkedin_url TEXT NOT NULL DEFAULT '',
    github_url TEXT NOT NULL DEFAULT '',
    portfolio_url TEXT NOT NULL DEFAULT '',
    avatar_initials TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS resumes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    template TEXT NOT NULL DEFAULT 'modern',
    data_json TEXT NOT NULL DEFAULT '{}',
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON resumes(user_id);

  CREATE TABLE IF NOT EXISTS resume_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    resume_id INTEGER,
    source_type TEXT NOT NULL DEFAULT 'saved',
    source_name TEXT NOT NULL DEFAULT '',
    overall_score INTEGER NOT NULL DEFAULT 0,
    ats_estimate INTEGER NOT NULL DEFAULT 0,
    breakdown_json TEXT NOT NULL DEFAULT '[]',
    strengths_json TEXT NOT NULL DEFAULT '[]',
    improvements_json TEXT NOT NULL DEFAULT '[]',
    missing_keywords_json TEXT NOT NULL DEFAULT '[]',
    report_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON resume_analyses(user_id);
  CREATE INDEX IF NOT EXISTS idx_resume_analyses_resume_id ON resume_analyses(resume_id);

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Backend',
    description TEXT NOT NULL DEFAULT '',
    technologies_json TEXT NOT NULL DEFAULT '[]',
    github_url TEXT NOT NULL DEFAULT '',
    live_url TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    portfolio_featured INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

  CREATE TABLE IF NOT EXISTS job_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Applied'
      CHECK (status IN ('Applied', 'Assessment', 'Interview', 'Offer', 'Rejected')),
    applied_date TEXT NOT NULL DEFAULT '',
    interview_date TEXT NOT NULL DEFAULT '',
    job_url TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_job_applications_user_id ON job_applications(user_id);
  CREATE INDEX IF NOT EXISTS idx_job_applications_status ON job_applications(user_id, status);

  CREATE TABLE IF NOT EXISTS career_roadmaps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    target_role TEXT NOT NULL,
    skill_level TEXT NOT NULL DEFAULT 'Intermediate Beginner',
    target_duration TEXT NOT NULL DEFAULT '6 Months',
    daily_study_time TEXT NOT NULL DEFAULT '2 Hours / Day',
    phases_json TEXT NOT NULL DEFAULT '[]',
    overall_progress INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_career_roadmaps_user_id ON career_roadmaps(user_id);
  CREATE TABLE IF NOT EXISTS job_matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    resume_id INTEGER,
    resume_version INTEGER NOT NULL DEFAULT 1,
    resume_title_snapshot TEXT NOT NULL DEFAULT '',
    job_role TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    job_description TEXT NOT NULL DEFAULT '',
    overall_score INTEGER NOT NULL DEFAULT 0,
    report_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_job_matches_user_id ON job_matches(user_id);
  CREATE INDEX IF NOT EXISTS idx_job_matches_resume_id ON job_matches(resume_id);

  CREATE TABLE IF NOT EXISTS career_gap_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    resume_id INTEGER,
    resume_version INTEGER NOT NULL DEFAULT 1,
    resume_title_snapshot TEXT NOT NULL DEFAULT '',
    target_role TEXT NOT NULL,
    readiness_estimate INTEGER NOT NULL DEFAULT 0,
    report_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_career_gap_analyses_user_id ON career_gap_analyses(user_id);

  CREATE TABLE IF NOT EXISTS recommended_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    gap_analysis_id INTEGER,
    resume_id INTEGER,
    resume_version INTEGER NOT NULL DEFAULT 1,
    resume_title_snapshot TEXT NOT NULL DEFAULT '',
    target_role TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    difficulty TEXT NOT NULL DEFAULT 'Intermediate',
    estimated_time TEXT NOT NULL DEFAULT '',
    relevance TEXT NOT NULL DEFAULT '',
    tech_stack_json TEXT NOT NULL DEFAULT '[]',
    milestones_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'Not Started'
      CHECK (status IN ('Not Started', 'In Progress', 'Completed')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (gap_analysis_id) REFERENCES career_gap_analyses(id) ON DELETE SET NULL,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_recommended_projects_user_id ON recommended_projects(user_id);
  CREATE INDEX IF NOT EXISTS idx_recommended_projects_gap_id ON recommended_projects(gap_analysis_id);

  CREATE TABLE IF NOT EXISTS recommended_certifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    gap_analysis_id INTEGER,
    resume_id INTEGER,
    resume_version INTEGER NOT NULL DEFAULT 1,
    resume_title_snapshot TEXT NOT NULL DEFAULT '',
    target_role TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    organization TEXT NOT NULL DEFAULT '',
    credential_type TEXT NOT NULL DEFAULT 'Professional Certification'
      CHECK (credential_type IN ('Professional Certification', 'Online Course')),
    skills_json TEXT NOT NULL DEFAULT '[]',
    difficulty TEXT NOT NULL DEFAULT 'Intermediate',
    estimated_prep_time TEXT NOT NULL DEFAULT '',
    relevance TEXT NOT NULL DEFAULT '',
    official_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (gap_analysis_id) REFERENCES career_gap_analyses(id) ON DELETE SET NULL,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_recommended_certs_user_id ON recommended_certifications(user_id);
  CREATE INDEX IF NOT EXISTS idx_recommended_certs_gap_id ON recommended_certifications(gap_analysis_id);
`;

function ensureColumn(db, tableName, colName, definition) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${definition}`);
  }
}

export function applySchema(db) {
  db.exec(SCHEMA_SQL);

  // Non-destructive migrations for resume_analyses
  ensureColumn(db, 'resume_analyses', 'report_json', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(db, 'resume_analyses', 'resume_version', 'INTEGER');
  ensureColumn(db, 'resume_analyses', 'resume_title_snapshot', "TEXT NOT NULL DEFAULT ''");

  // Non-destructive migrations for Central Resume Library (resumes table)
  ensureColumn(db, 'resumes', 'source_type', "TEXT NOT NULL DEFAULT 'builder'");
  ensureColumn(db, 'resumes', 'original_filename', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'resumes', 'stored_filename', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'resumes', 'mime_type', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'resumes', 'file_size', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'resumes', 'file_type', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'resumes', 'extracted_text', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'resumes', 'word_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'resumes', 'page_count', 'INTEGER');
  ensureColumn(db, 'resumes', 'processing_status', "TEXT NOT NULL DEFAULT 'ready'");
  ensureColumn(db, 'resumes', 'version', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'resumes', 'parent_resume_id', 'INTEGER');
}

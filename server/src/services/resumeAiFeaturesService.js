import { AppError } from '../utils/httpError.js';
import { config } from '../config/env.js';
import { callGeminiJson } from './geminiService.js';

function clampScore(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function cleanList(arr, maxItems = 12, maxLen = 320) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => v.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

// =============================================================================
// 1. Job Description Matcher (grounded strictly in Active Resume + JD)
// =============================================================================
export async function matchResumeWithJob({ resumeText, jobDescription, jobRole = '', companyName = '' }) {
  const prompt = `Compare the candidate's ACTUAL resume text against the job description below.

STRICT INTEGRITY RULES:
1. Base every match, partial match, missing requirement, and score ONLY on the actual resume text and job description provided.
2. NEVER claim the candidate has a skill, tool, degree, or experience not explicitly present in the resume text.
3. Explain scores transparently based on actual evidence.
4. Keep arrays crisp (max 8 items per list).

Candidate Resume Text:
"""
${resumeText}
"""

Target Job Role (user input): ${jobRole || 'Not specified'}
Company (user input): ${companyName || 'Not specified'}
Job Description:
"""
${jobDescription}
"""

Return strictly valid JSON:
{
  "summary": "1-2 sentence transparent summary of overall fit.",
  "scores": {
    "skillsMatch": 0,
    "educationMatch": 0,
    "experienceMatch": 0,
    "projectRelevance": 0,
    "keywordMatch": 0
  },
  "matchedSkills": ["skill actually in both"],
  "partialSkills": [{ "skill": "name", "note": "brief reason" }],
  "missingSkills": ["requirement not found in resume"],
  "missingQualifications": ["missing degree/cert/experience requirement"],
  "suggestedCertifications": ["relevant certification"],
  "recommendedProjects": ["concrete project idea aligned with gaps"],
  "improvementSuggestions": ["specific honest resume/application improvement"]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.2, maxOutputTokens: 4096 });
  if (!data || typeof data !== 'object') {
    throw new AppError(502, 'Gemini returned an invalid job match response.');
  }

  const skillsMatch = clampScore(data?.scores?.skillsMatch);
  const educationMatch = clampScore(data?.scores?.educationMatch);
  const experienceMatch = clampScore(data?.scores?.experienceMatch);
  const projectRelevance = clampScore(data?.scores?.projectRelevance);
  const keywordMatch = clampScore(data?.scores?.keywordMatch);

  const overallScore = Math.round(
    skillsMatch * 0.35 +
      projectRelevance * 0.2 +
      educationMatch * 0.15 +
      experienceMatch * 0.15 +
      keywordMatch * 0.15
  );

  return {
    overallScore,
    summary: typeof data?.summary === 'string' ? data.summary.trim().slice(0, 600) : '',
    metrics: [
      { label: 'Skills Match', weight: '35%', score: skillsMatch },
      { label: 'Project Relevance', weight: '20%', score: projectRelevance },
      { label: 'Education Match', weight: '15%', score: educationMatch },
      { label: 'Experience Match', weight: '15%', score: experienceMatch },
      { label: 'Keyword Match', weight: '15%', score: keywordMatch },
    ],
    matchedSkills: cleanList(data?.matchedSkills, 20, 80),
    partialSkills: Array.isArray(data?.partialSkills)
      ? data.partialSkills
          .filter((p) => p && typeof p.skill === 'string' && p.skill.trim())
          .slice(0, 12)
          .map((p) => ({
            skill: p.skill.trim().slice(0, 80),
            note: typeof p.note === 'string' ? p.note.trim().slice(0, 220) : '',
          }))
      : [],
    missingSkills: cleanList(data?.missingSkills, 20, 80),
    missingQualifications: cleanList(data?.missingQualifications, 10, 220),
    suggestedCertifications: cleanList(data?.suggestedCertifications, 6, 160),
    recommendedProjects: cleanList(data?.recommendedProjects, 6, 220),
    improvementSuggestions: cleanList(data?.improvementSuggestions, 8, 280),
    model: config.geminiModel,
  };
}

// =============================================================================
// 2. Career Gap Analysis (grounded strictly in Active Resume + target role)
// =============================================================================
export async function analyzeCareerGapFromResume({ resumeText, targetRole }) {
  const prompt = `Analyze the skill, education, and experience gaps between this candidate's ACTUAL resume and the target career role.

STRICT RULES:
1. Only list "currentSkills" that actually appear in the resume text.
2. NEVER invent experience, projects, or credentials.
3. Keep arrays crisp and actionable.

Candidate Resume Text:
"""
${resumeText}
"""

Target Career Role: ${targetRole}

Return strictly valid JSON:
{
  "summary": "2-sentence overview of readiness for ${targetRole}.",
  "readinessEstimate": 0,
  "currentSkills": [{ "name": "skill", "evidence": "brief grounded note", "level": 0 }],
  "comparisonChart": [{ "skill": "area", "current": 0, "required": 0 }],
  "missingSkills": ["skill"],
  "recommendations": [
    {
      "title": "Skill, cert, or project",
      "category": "Missing Skill",
      "priority": "High",
      "why": "Why it matters for ${targetRole}",
      "duration": "2-4 weeks",
      "resources": ["Official docs or trusted learning resource name"]
    }
  ]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.2, maxOutputTokens: 4096 });
  return {
    targetRole,
    summary: typeof data?.summary === 'string' ? data.summary.trim().slice(0, 600) : '',
    readinessEstimate: clampScore(data?.readinessEstimate),
    currentSkills: Array.isArray(data?.currentSkills)
      ? data.currentSkills
          .filter((s) => s && typeof s.name === 'string' && s.name.trim())
          .slice(0, 15)
          .map((s) => ({
            name: s.name.trim().slice(0, 60),
            evidence: typeof s.evidence === 'string' ? s.evidence.trim().slice(0, 200) : '',
            level: clampScore(s.level),
          }))
      : [],
    comparisonChart: Array.isArray(data?.comparisonChart)
      ? data.comparisonChart
          .filter((c) => c && typeof c.skill === 'string' && c.skill.trim())
          .slice(0, 8)
          .map((c) => ({
            skill: c.skill.trim().slice(0, 30),
            current: clampScore(c.current),
            required: clampScore(c.required),
          }))
      : [],
    missingSkills: cleanList(data?.missingSkills, 15, 80),
    recommendations: Array.isArray(data?.recommendations)
      ? data.recommendations
          .filter((r) => r && typeof r.title === 'string' && r.title.trim())
          .slice(0, 8)
          .map((r, i) => ({
            id: `gap-${i + 1}`,
            title: r.title.trim().slice(0, 120),
            category: typeof r.category === 'string' ? r.category.trim().slice(0, 50) : 'Missing Skill',
            priority: ['High', 'Medium', 'Low'].includes(r.priority) ? r.priority : 'Medium',
            why: typeof r.why === 'string' ? r.why.trim().slice(0, 300) : '',
            duration: typeof r.duration === 'string' ? r.duration.trim().slice(0, 40) : '',
            resources: cleanList(r.resources, 4, 160),
          }))
      : [],
    model: config.geminiModel,
  };
}

// =============================================================================
// 3. Personalized Career Roadmap (grounded in Active Resume + Profile goals)
// =============================================================================
export async function generateCareerRoadmapFromResume({
  resumeText,
  targetRole,
  skillLevel,
  targetDuration,
  dailyStudyTime,
  profileContext = '',
}) {
  const prompt = `Build a practical, phase-by-phase learning roadmap tailored to this candidate's ACTUAL resume and career target.

STRICT RULES:
1. Mark skills/topics already strongly demonstrated in the resume as "completed" or high progress ONLY if clearly evidenced.
2. Focus upcoming phases on real gaps needed for ${targetRole}.
3. Return 5 to 7 logical phases.

Resume Text:
"""
${resumeText}
"""

Extra Profile Context: ${profileContext || 'None'}
Target Role: ${targetRole}
Current Level: ${skillLevel}
Preferred Duration: ${targetDuration}
Daily Study Time: ${dailyStudyTime}

Return strictly valid JSON:
{
  "phases": [
    {
      "id": "phase-1",
      "phase": "Phase 1",
      "title": "Short title",
      "duration": "2 weeks",
      "status": "completed",
      "progress": 100,
      "topics": ["topic 1", "topic 2"],
      "projects": ["practical project idea"],
      "resources": [{ "title": "Resource name", "type": "Docs" }]
    }
  ]
}
Valid status values: "completed", "in-progress", "upcoming".`;

  const data = await callGeminiJson(prompt, { temperature: 0.25, maxOutputTokens: 4096 });
  const phases = Array.isArray(data?.phases)
    ? data.phases
        .filter((p) => p && typeof p.title === 'string' && p.title.trim())
        .slice(0, 8)
        .map((p, idx) => {
          const status = ['completed', 'in-progress', 'upcoming'].includes(p.status)
            ? p.status
            : 'upcoming';
          return {
            id: `phase-${idx + 1}`,
            phase: `Phase ${idx + 1}`,
            title: p.title.trim().slice(0, 120),
            duration: typeof p.duration === 'string' ? p.duration.trim().slice(0, 50) : '2 weeks',
            status,
            progress: status === 'completed' ? 100 : clampScore(p.progress),
            topics: cleanList(p.topics, 6, 120),
            projects: cleanList(p.projects, 4, 160),
            resources: Array.isArray(p.resources)
              ? p.resources
                  .filter((r) => r && typeof r.title === 'string' && r.title.trim())
                  .slice(0, 4)
                  .map((r) => ({
                    title: r.title.trim().slice(0, 120),
                    type: typeof r.type === 'string' ? r.type.trim().slice(0, 30) : 'Guide',
                  }))
              : [],
          };
        })
    : [];

  if (phases.length === 0) {
    throw new AppError(502, 'Gemini did not return a valid roadmap. Please try again.');
  }

  const overallProgress = Math.round(
    phases.reduce((acc, p) => acc + (p.status === 'completed' ? 100 : p.progress || 0), 0) /
      phases.length
  );

  return { phases, overallProgress, model: config.geminiModel };
}

// =============================================================================
// 4. Mock Interview Generator & Answer Evaluator (grounded in Active Resume)
// =============================================================================
export async function generateMockInterviewQuestions({
  resumeText,
  targetRole,
  interviewType = 'Mixed',
  difficulty = 'Intermediate',
  count = 4,
}) {
  const safeCount = Math.max(2, Math.min(6, Number(count) || 4));
  const prompt = `Generate ${safeCount} realistic ${difficulty} ${interviewType} interview questions tailored to this candidate's ACTUAL resume.

STRICT RULES:
1. Reference ONLY real projects, skills, technologies, education, or roles explicitly present in the resume text.
2. NEVER invent companies, jobs, or projects the candidate did not list.

Resume Text:
"""
${resumeText}
"""

Target Role: ${targetRole || 'Not specified'}

Return strictly valid JSON:
{
  "questions": [
    {
      "question": "Specific grounded question",
      "category": "Technical",
      "groundedIn": "Which actual resume skill/project/role inspired this",
      "hint": "Concise helpful tip on what to cover"
    }
  ]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.35, maxOutputTokens: 3072 });
  const questions = Array.isArray(data?.questions)
    ? data.questions
        .filter((q) => q && typeof q.question === 'string' && q.question.trim())
        .slice(0, safeCount)
        .map((q, idx) => ({
          id: `q-${idx + 1}`,
          question: q.question.trim().slice(0, 450),
          category: typeof q.category === 'string' ? q.category.trim().slice(0, 40) : interviewType,
          groundedIn: typeof q.groundedIn === 'string' ? q.groundedIn.trim().slice(0, 140) : '',
          hint: typeof q.hint === 'string' ? q.hint.trim().slice(0, 220) : '',
        }))
    : [];

  if (questions.length === 0) {
    throw new AppError(502, 'Gemini did not return valid interview questions. Please try again.');
  }

  return { questions, model: config.geminiModel };
}

export async function evaluateMockInterviewAnswer({ resumeText, question, userAnswer }) {
  const prompt = `Evaluate this candidate's interview answer objectively. Do not invent experience they do not have in their resume.

Resume Text (context only):
"""
${resumeText.slice(0, 8000)}
"""

Interview Question: ${question}
Candidate Answer: ${userAnswer}

Return strictly valid JSON:
{
  "scores": { "relevance": 0, "technical": 0, "communication": 0 },
  "strengths": ["strength"],
  "improvements": ["specific improvement"],
  "suggestedAnswer": "Stronger grounded answer the candidate could give using only facts in their resume/answer."
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.25, maxOutputTokens: 2048 });
  return {
    scores: {
      relevance: clampScore(data?.scores?.relevance),
      technical: clampScore(data?.scores?.technical),
      communication: clampScore(data?.scores?.communication),
    },
    strengths: cleanList(data?.strengths, 5, 240),
    improvements: cleanList(data?.improvements, 5, 240),
    suggestedAnswer:
      typeof data?.suggestedAnswer === 'string' ? data.suggestedAnswer.trim().slice(0, 900) : '',
    model: config.geminiModel,
  };
}

// =============================================================================
// 5. Portfolio Context Extraction & Role Alignment Research (grounded)
// =============================================================================
export async function extractPortfolioFromResume({ resumeText }) {
  const prompt = `Extract ONLY the actual skills and actual projects explicitly present in this resume text.
NEVER invent any project, skill, URL, or technology not mentioned.

Resume Text:
"""
${resumeText}
"""

Return strictly valid JSON:
{
  "headline": "Short headline based only on the resume",
  "skills": ["skill"],
  "projects": [
    {
      "title": "Exact project name from resume",
      "category": "Backend",
      "description": "Concise grounded description",
      "technologies": ["tech actually mentioned"]
    }
  ]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.15, maxOutputTokens: 3072 });
  return {
    headline: typeof data?.headline === 'string' ? data.headline.trim().slice(0, 180) : '',
    skills: cleanList(data?.skills, 40, 60),
    projects: Array.isArray(data?.projects)
      ? data.projects
          .filter((p) => p && typeof p.title === 'string' && p.title.trim())
          .slice(0, 12)
          .map((p) => ({
            title: p.title.trim().slice(0, 160),
            category: typeof p.category === 'string' ? p.category.trim().slice(0, 50) : 'Project',
            description: typeof p.description === 'string' ? p.description.trim().slice(0, 800) : '',
            technologies: cleanList(p.technologies, 12, 50),
          }))
      : [],
    model: config.geminiModel,
  };
}

export async function researchRolesFromResume({ resumeText, targetRole = '', focusArea = '' }) {
  const prompt = `Based on this candidate's ACTUAL resume, identify suitable role families, skill alignment, and practical company research checklists.

STRICT HONESTY RULES:
1. NEVER invent specific live job vacancies, salaries, open headcounts, or claim a specific real company is currently hiring.
2. Focus on realistic role categories, typical publicly known expectations for those roles, skill alignment with the resume, and what to research before applying.

Resume Text:
"""
${resumeText}
"""

Optional Target Role Focus: ${targetRole || 'Infer from resume'}
Optional Industry/Focus Area: ${focusArea || 'General'}

Return strictly valid JSON:
{
  "summary": "2-sentence overview of best-aligned career tracks based on actual resume.",
  "alignedRoles": [
    {
      "roleTitle": "Role family name",
      "alignmentLevel": "Strong Fit",
      "matchedSkills": ["skill from resume"],
      "skillsToCheck": ["common role skill to strengthen or research"],
      "companyTypes": ["e.g., SaaS product startups", "Enterprise IT firms"],
      "prepTopics": ["interview topic to research"]
    }
  ],
  "researchChecklist": ["Actionable question to investigate about target companies"]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.25, maxOutputTokens: 4096 });
  return {
    summary: typeof data?.summary === 'string' ? data.summary.trim().slice(0, 600) : '',
    alignedRoles: Array.isArray(data?.alignedRoles)
      ? data.alignedRoles
          .filter((r) => r && typeof r.roleTitle === 'string' && r.roleTitle.trim())
          .slice(0, 6)
          .map((r) => ({
            roleTitle: r.roleTitle.trim().slice(0, 120),
            alignmentLevel:
              typeof r.alignmentLevel === 'string' ? r.alignmentLevel.trim().slice(0, 40) : 'Good Fit',
            matchedSkills: cleanList(r.matchedSkills, 10, 60),
            skillsToCheck: cleanList(r.skillsToCheck, 10, 60),
            companyTypes: cleanList(r.companyTypes, 6, 80),
            prepTopics: cleanList(r.prepTopics, 6, 120),
          }))
      : [],
    researchChecklist: cleanList(data?.researchChecklist, 8, 220),
    model: config.geminiModel,
  };
}

// =============================================================================
// 6. Career Gap — Recommended Projects (grounded, avoids existing projects)
// =============================================================================
const ALLOWED_DIFFICULTIES = new Set(['Beginner', 'Intermediate', 'Advanced']);

function sanitizeDifficulty(val, fallback = 'Intermediate') {
  const s = typeof val === 'string' ? val.trim() : '';
  if (ALLOWED_DIFFICULTIES.has(s)) return s;
  if (/begin|entry|easy/i.test(s)) return 'Beginner';
  if (/adv|senior|hard/i.test(s)) return 'Advanced';
  return fallback;
}

function sanitizeOfficialUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    return parsed.toString().slice(0, 400);
  } catch {
    return '';
  }
}

export async function recommendProjectsFromGap({
  resumeText,
  targetRole,
  missingSkills = [],
  currentSkills = [],
  existingProjectTitles = [],
}) {
  const missingList = cleanList(missingSkills, 15, 80);
  const currentList = cleanList(currentSkills, 20, 80);
  const existingList = cleanList(existingProjectTitles, 25, 140);

  const prompt = `You are a senior career mentor recommending practical portfolio projects to bridge a candidate's ACTUAL skill gaps.

STRICT PERSONALIZATION & HONESTY RULES:
1. Analyze the candidate's actual resume text, current skills, identified missing skills, and existing completed projects.
2. NEVER recommend a project that duplicates or closely repeats any project already listed in the candidate's resume or Existing Portfolio Projects list.
3. Every project must directly develop one or more of the missing skills or strengthen readiness for the target role.
4. Do NOT fabricate claims about the candidate's past experience.
5. Return 3 to 4 distinct, realistic, buildable projects ordered from most impactful to least.

Target Career Role: ${targetRole}
Identified Missing Skills: ${missingList.length ? missingList.join(', ') : 'Infer directly from resume vs. target role'}
Current Skills Already Evidenced: ${currentList.length ? currentList.join(', ') : 'Infer from resume text'}
Existing Portfolio Projects (DO NOT REPEAT THESE): ${existingList.length ? existingList.join(' | ') : 'Check resume text for existing projects'}

Candidate Resume Text:
"""
${resumeText}
"""

Return strictly valid JSON:
{
  "projects": [
    {
      "title": "Concise, specific project title",
      "description": "2-3 sentence description of what the project builds and solves.",
      "skillsDeveloped": ["Skill 1", "Skill 2"],
      "difficulty": "Beginner | Intermediate | Advanced",
      "estimatedTime": "e.g., 2-3 weeks",
      "relevance": "1-2 sentences explaining why this matters for ${targetRole} and how it addresses their specific gaps.",
      "techStack": ["Tech 1", "Tech 2"],
      "milestones": [
        "Step 1: Concrete setup/design milestone",
        "Step 2: Core feature milestone",
        "Step 3: Testing/integration milestone",
        "Step 4: Deployment & documentation milestone"
      ]
    }
  ]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.3, maxOutputTokens: 4096 });
  const rawProjects = Array.isArray(data?.projects) ? data.projects : [];
  const projects = rawProjects
    .filter((p) => p && typeof p.title === 'string' && p.title.trim())
    .slice(0, 5)
    .map((p) => ({
      title: p.title.trim().slice(0, 140),
      description: typeof p.description === 'string' ? p.description.trim().slice(0, 600) : '',
      skillsDeveloped: cleanList(p.skillsDeveloped, 10, 60),
      difficulty: sanitizeDifficulty(p.difficulty, 'Intermediate'),
      estimatedTime:
        typeof p.estimatedTime === 'string' ? p.estimatedTime.trim().slice(0, 60) : '2-3 weeks',
      relevance: typeof p.relevance === 'string' ? p.relevance.trim().slice(0, 420) : '',
      techStack: cleanList(p.techStack, 12, 50),
      milestones: cleanList(p.milestones, 8, 220),
    }));

  if (projects.length === 0) {
    throw new AppError(502, 'Gemini did not return valid project recommendations. Please try again.');
  }

  return { projects, model: config.geminiModel };
}

// =============================================================================
// 7. Career Gap — Recommended Certifications & Courses (verified official info)
// =============================================================================
export async function recommendCertificationsFromGap({
  resumeText,
  targetRole,
  missingSkills = [],
  currentSkills = [],
}) {
  const missingList = cleanList(missingSkills, 15, 80);
  const currentList = cleanList(currentSkills, 20, 80);

  const prompt = `Recommend real, widely recognized certifications and structured learning programs tailored to bridge this candidate's ACTUAL skill gaps for their target career.

STRICT INTEGRITY RULES:
1. NEVER invent certification names, issuing organizations, prices, or fake URLs.
2. Do NOT include any prices or fees.
3. For "officialUrl", ONLY provide a real, official HTTPS homepage or official certification portal URL that you are confident exists (for example: https://aws.amazon.com/certification/, https://learn.microsoft.com/en-us/credentials/, https://education.oracle.com/java-se-17-developer/pexam_1Z0-829, https://cloud.google.com/learn/certification, https://www.coursera.org/, https://www.comptia.org/certifications, https://kubernetes.io/training/, https://spring.io/guides). If you are not sure of an exact official URL, return "".
4. Clearly classify "credentialType":
   - "Professional Certification" for formal vendor/industry exam-based certifications (e.g., AWS, Microsoft, Oracle, Google Cloud, CompTIA, CNCF, Cisco, HashiCorp).
   - "Online Course" for online courses, specializations, or non-exam certificates (e.g., Coursera, edX, freeCodeCamp, vendor learning paths).
5. Avoid recommending certifications the candidate already holds in their resume text.
6. Return 3 to 4 relevant recommendations grounded in the missing skills.

Target Career Role: ${targetRole}
Identified Missing Skills: ${missingList.length ? missingList.join(', ') : 'Infer from resume vs. target role'}
Current Skills Already Evidenced: ${currentList.length ? currentList.join(', ') : 'Infer from resume text'}

Candidate Resume Text:
"""
${resumeText}
"""

Return strictly valid JSON:
{
  "certifications": [
    {
      "name": "Exact real certification or course name",
      "organization": "Official issuing organization or provider",
      "credentialType": "Professional Certification | Online Course",
      "skillsCovered": ["Skill 1", "Skill 2"],
      "difficulty": "Beginner | Intermediate | Advanced",
      "estimatedPrepTime": "e.g., 4-6 weeks",
      "relevance": "1-2 sentences explaining why this bridges their specific skill gaps for ${targetRole}.",
      "officialUrl": "https://official-provider-url or empty string if uncertain"
    }
  ]
}`;

  const data = await callGeminiJson(prompt, { temperature: 0.2, maxOutputTokens: 4096 });
  const rawCerts = Array.isArray(data?.certifications) ? data.certifications : [];
  const certifications = rawCerts
    .filter(
      (c) =>
        c &&
        typeof c.name === 'string' &&
        c.name.trim() &&
        typeof c.organization === 'string' &&
        c.organization.trim()
    )
    .slice(0, 5)
    .map((c) => {
      const rawType = typeof c.credentialType === 'string' ? c.credentialType.trim() : '';
      const credentialType = /course|specialization|bootcamp|mooc/i.test(rawType)
        ? 'Online Course'
        : 'Professional Certification';
      return {
        name: c.name.trim().slice(0, 160),
        organization: c.organization.trim().slice(0, 120),
        credentialType,
        skillsCovered: cleanList(c.skillsCovered, 10, 60),
        difficulty: sanitizeDifficulty(c.difficulty, 'Intermediate'),
        estimatedPrepTime:
          typeof c.estimatedPrepTime === 'string'
            ? c.estimatedPrepTime.trim().slice(0, 60)
            : '4-6 weeks',
        relevance: typeof c.relevance === 'string' ? c.relevance.trim().slice(0, 420) : '',
        officialUrl: sanitizeOfficialUrl(c.officialUrl),
      };
    });

  if (certifications.length === 0) {
    throw new AppError(
      502,
      'Gemini did not return valid certification recommendations. Please try again.'
    );
  }

  return { certifications, model: config.geminiModel };
}

import { GoogleGenAI } from '@google/genai';
import { config } from '../config/env.js';
import { AppError } from '../utils/httpError.js';

let customGenerator = null;

/**
 * Allows automated tests to inject a deterministic fake generator without calling Gemini.
 * Pass null to restore real Gemini SDK execution.
 */
export function setGeminiTestGenerator(fn) {
  customGenerator = fn;
}

const SYSTEM_INSTRUCTION = `You are a careful, truthful career resume writing assistant for students, freshers, and job seekers.

STRICT RULES (never violate):
1. Use ONLY the facts explicitly provided in the user's input JSON.
2. NEVER invent, assume, or fabricate qualifications, degrees, grades, job titles, company names, dates, certifications, awards, skills, tools, technologies, user counts, or percentage metrics.
3. If the user provides very little detail, keep the writing concise and grounded in what was given rather than padding with imaginary achievements.
4. Keep tone professional, clear, ATS-friendly, and concise.
5. Return ONLY valid JSON matching the requested schema — no markdown fences, no commentary.`;

function getClient() {
  if (!config.geminiApiKey) {
    throw new AppError(
      503,
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY to server/.env and restart the backend.'
    );
  }
  return new GoogleGenAI({ apiKey: config.geminiApiKey });
}

function mapGeminiError(err) {
  if (err instanceof AppError) return err;

  const rawMsg = String(err?.message || '');
  const status = Number(err?.status || err?.statusCode || 0);
  const lower = rawMsg.toLowerCase();

  // Scrub any accidental key-like fragments from error strings
  const safeCheck = config.geminiApiKey
    ? rawMsg.replaceAll(config.geminiApiKey, '[REDACTED]')
    : rawMsg;

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission denied') ||
    lower.includes('unauthenticated')
  ) {
    return new AppError(
      502,
      'Gemini API rejected the configured API key. Please check GEMINI_API_KEY in server/.env.'
    );
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return new AppError(
      429,
      'Gemini API rate limit or quota exceeded. Please wait a moment and try again.'
    );
  }

  if (status === 503 || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return new AppError(
      503,
      'Gemini AI is temporarily busy due to high demand. Please retry in a few seconds.'
    );
  }

  if (status === 404 || lower.includes('not found') || lower.includes('no longer available')) {
    return new AppError(
      502,
      `Configured Gemini model (${config.geminiModel}) is unavailable or invalid. Check GEMINI_MODEL in server/.env.`
    );
  }

  if (status === 400 || lower.includes('invalid argument')) {
    return new AppError(400, 'Gemini could not process the request input. Please adjust your text and try again.');
  }

  if (!config.isProduction) {
    console.error('[Gemini Service Error]', safeCheck.slice(0, 300));
  }

  return new AppError(502, 'Failed to generate content from Gemini API. Please try again later.');
}

function extractJsonObject(text) {
  if (!text || typeof text !== 'string') {
    throw new AppError(502, 'Gemini returned an empty response. Please try again.');
  }
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // fall through
      }
    }
    throw new AppError(502, 'Gemini returned an unexpected format. Please try again.');
  }
}

function isRetryableGeminiError(err) {
  const rawMsg = String(err?.message || '').toLowerCase();
  const status = Number(err?.status || err?.statusCode || 0);
  if (status === 400 || status === 401 || status === 403) return false;
  return (
    status === 503 ||
    status === 500 ||
    status === 504 ||
    status === 429 ||
    rawMsg.includes('unavailable') ||
    rawMsg.includes('high demand') ||
    rawMsg.includes('overloaded') ||
    rawMsg.includes('resource_exhausted') ||
    rawMsg.includes('fetch failed') ||
    rawMsg.includes('econnreset') ||
    rawMsg.includes('etimedout')
  );
}

function shouldTryFallbackModel(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  const rawMsg = String(err?.message || '').toLowerCase();
  return (
    isRetryableGeminiError(err) ||
    status === 404 ||
    rawMsg.includes('not found') ||
    rawMsg.includes('no longer available')
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logGeminiAttemptFailure(model, attempt, err) {
  if (config.isProduction) return;
  const status = Number(err?.status || err?.statusCode || 0);
  const rawMsg = String(err?.message || err);
  const scrubbed = config.geminiApiKey
    ? rawMsg.replaceAll(config.geminiApiKey, '[REDACTED]')
    : rawMsg;
  console.warn(
    `[Gemini Retry] model=${model} attempt=${attempt} status=${status || 'n/a'} msg=${scrubbed.slice(0, 180)}`
  );
}

export async function callGeminiJson(prompt, options = {}) {
  if (customGenerator) {
    return customGenerator(prompt);
  }

  const ai = getClient();
  const models = Array.from(
    new Set([config.geminiModel, ...(config.geminiFallbackModels || [])].filter(Boolean))
  );
  const maxAttemptsPerModel = options.maxAttemptsPerModel ?? 2;
  let lastError = null;

  for (let mIdx = 0; mIdx < models.length; mIdx += 1) {
    const model = models[mIdx];
    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            temperature: options.temperature ?? 0.3,
            maxOutputTokens: options.maxOutputTokens ?? 4096,
          },
        });

        const finishReason = response?.candidates?.[0]?.finishReason;
        if (finishReason === 'MAX_TOKENS') {
          throw new AppError(
            502,
            'Gemini response was truncated before finishing. Please try again.'
          );
        }

        const text = response?.text;
        return extractJsonObject(text);
      } catch (err) {
        lastError = err;
        // Never retry permanent input/auth/parse AppErrors
        if (err instanceof AppError) {
          throw err;
        }

        logGeminiAttemptFailure(model, attempt, err);

        if (!isRetryableGeminiError(err)) {
          if (shouldTryFallbackModel(err) && mIdx < models.length - 1) {
            break; // try next real Gemini model immediately
          }
          throw mapGeminiError(err);
        }

        if (attempt < maxAttemptsPerModel) {
          const backoffMs = 600 * attempt + Math.floor(Math.random() * 250);
          await sleep(backoffMs);
        } else if (mIdx < models.length - 1) {
          // Move to next real fallback Gemini model
          break;
        }
      }
    }
  }

  throw mapGeminiError(lastError);
}

export async function generateResumeSummary(input) {
  const prompt = `Write a concise, professional, ATS-friendly resume summary (2 to 3 sentences, max 75 words) using ONLY the factual user details below. Do not invent any skills, degrees, metrics, companies, or achievements.

User details (JSON):
${JSON.stringify(input, null, 2)}

Respond with strictly this JSON structure:
{ "summary": "..." }`;

  const data = await callGeminiJson(prompt);
  const summary = typeof data?.summary === 'string' ? data.summary.trim() : '';
  if (!summary) {
    throw new AppError(502, 'Gemini did not return a valid summary. Please try again.');
  }

  return {
    summary,
    model: config.geminiModel,
  };
}

export async function generateProjectDescription(input) {
  const prompt = `Rewrite and polish this student/developer project entry using ONLY the provided facts.
Do NOT invent technologies, user counts, performance percentages, awards, or features not mentioned by the user.

Project details (JSON):
${JSON.stringify(input, null, 2)}

Respond with strictly this JSON structure:
{
  "description": "A concise 1-2 sentence overview grounded strictly in the provided facts.",
  "bullets": ["Concise action-oriented bullet 1", "Concise action-oriented bullet 2"]
}
Provide 2 to 3 bullets maximum. If very little input was provided, provide 1 to 2 accurate bullets without inventing details.`;

  const data = await callGeminiJson(prompt);
  const description = typeof data?.description === 'string' ? data.description.trim() : '';
  const bullets = Array.isArray(data?.bullets)
    ? data.bullets
        .filter((b) => typeof b === 'string' && b.trim())
        .map((b) => b.trim().replace(/^[•\-*]\s*/, ''))
        .slice(0, 4)
    : [];

  if (!description && bullets.length === 0) {
    throw new AppError(502, 'Gemini did not return a valid project description. Please try again.');
  }

  return {
    description,
    bullets,
    model: config.geminiModel,
  };
}

export async function generateExperienceBullets(input) {
  const prompt = `Polish this work experience or internship entry into clear, professional, ATS-friendly bullet points using ONLY the provided facts.
Do NOT invent metrics, percentages, tools, team sizes, or responsibilities not mentioned by the user.

Entry details (JSON):
${JSON.stringify(input, null, 2)}

Respond with strictly this JSON structure:
{
  "description": "Concise combined plain-text version suitable for a resume description field (using short lines or concise prose).",
  "bullets": ["Action-verb bullet 1", "Action-verb bullet 2"]
}
Provide 2 to 4 concise bullets maximum.`;

  const data = await callGeminiJson(prompt);
  const bullets = Array.isArray(data?.bullets)
    ? data.bullets
        .filter((b) => typeof b === 'string' && b.trim())
        .map((b) => b.trim().replace(/^[•\-*]\s*/, ''))
        .slice(0, 4)
    : [];
  const description =
    typeof data?.description === 'string' && data.description.trim()
      ? data.description.trim()
      : bullets.map((b) => `• ${b}`).join('\n');

  if (!description && bullets.length === 0) {
    throw new AppError(502, 'Gemini did not return valid experience bullet points. Please try again.');
  }

  return {
    description,
    bullets,
    model: config.geminiModel,
  };
}

function clampScore(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function cleanStringList(arr, maxItems = 12, maxLen = 360) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

const ANALYSIS_WEIGHTS = {
  skills: 0.2,
  education: 0.15,
  experienceProjects: 0.3,
  formatting: 0.15,
  ats: 0.2,
};

/**
 * Evaluates actual extracted resume text using Gemini and returns a structured,
 * transparent 10-part analysis report strictly grounded in the uploaded text.
 * Never invents qualifications, experience, skills, projects, or metrics.
 */
export async function analyzeResumeText({ extractedText }) {
  const prompt = `You are evaluating a REAL resume strictly from the extracted text provided below.

CRITICAL INTEGRITY RULES:
1. Base EVERY score, strength, weakness, skill, keyword, evaluation, and rewrite ONLY on the extracted resume text below.
2. NEVER assume or infer content from any filename.
3. NEVER invent qualifications, degrees, companies, dates, skills, tools, certifications, projects, user counts, or percentage metrics.
4. Keep every array concise (3-5 items max per list; 2-3 suggestedRewrites max; 3-5 recommendations max) so the JSON stays crisp and well-formatted.
5. In "suggestedRewrites", only rewrite phrases that ACTUALLY appear in the extracted resume text ("original" must quote or paraphrase an actual weak snippet from the text; never add fake metrics). Use placeholders like "[add verified metric]" only if prompting the user to supply their own real number.
6. Escape all double quotes inside JSON strings properly.
7. Score honestly and differentiate clearly based on real content quality using these transparent criteria:
   - skillsScore (0-100, 20% weight): clarity, relevance, organization, and evidence of listed skills in projects/experience.
   - educationScore (0-100, 15% weight): completeness of degree, institution, dates, and academic details.
   - experienceProjectsScore (0-100, 30% weight): depth, action verbs, technical specifics, outcomes, and clarity of roles/projects (score low if missing or very sparse).
   - formattingScore (0-100, 15% weight): readability, clear section headings, conciseness, and consistent structure reflected in the extracted text.
   - atsEstimate (0-100, 20% weight): ESTIMATED ATS parseability and standard heading/keyword clarity (NOT a guarantee).

Extracted resume text:
"""
${extractedText}
"""

Respond strictly with this JSON object (no markdown fences, no commentary):
{
  "summaryVerdict": "Concise 1-2 sentence overall evaluation grounded in this specific resume.",
  "atsEstimate": 0,
  "atsFeedback": "Short transparent note explaining why this estimated ATS score was given (noting it is an estimate, not a guarantee).",
  "scores": {
    "skills": 0,
    "education": 0,
    "experienceProjects": 0,
    "formatting": 0
  },
  "skillsAnalysis": {
    "detected": ["skill actually present in text"],
    "summary": "Specific evaluation of the skills listed in this resume.",
    "strengths": "What is well-represented about their skills.",
    "gaps": "What is unclear or missing relative to their apparent target role (never claim they have a skill they did not list)."
  },
  "educationEvaluation": {
    "feedback": "Specific evaluation of the education section actually present.",
    "highlights": ["Observed detail or gap 1"]
  },
  "experienceProjectEvaluation": {
    "feedback": "Specific evaluation of the experience, internships, and projects actually present.",
    "highlights": ["Observed detail or gap 1"]
  },
  "strengths": ["Grounded strength 1", "Grounded strength 2"],
  "weaknesses": ["Grounded weakness or missing info 1", "Grounded weakness or missing info 2"],
  "formattingFeedback": {
    "feedback": "Feedback on readability, section structure, length, and clarity.",
    "checklist": ["Specific formatting check or suggestion 1"]
  },
  "missingKeywords": ["Relevant area or missing detail 1"],
  "recommendations": [
    {
      "priority": "High",
      "area": "Section or theme",
      "action": "Concrete improvement step",
      "reason": "Why it matters based on this specific resume"
    }
  ],
  "suggestedRewrites": [
    {
      "section": "Actual section name",
      "original": "Exact or close snippet from the uploaded resume",
      "suggested": "Stronger truthful rewrite without fabricated claims or fake metrics",
      "rationale": "Brief explanation of what improved"
    }
  ]
}`;

  const data = await callGeminiJson(prompt, {
    temperature: 0.2,
    maxOutputTokens: 8192,
  });
  if (!data || typeof data !== 'object') {
    throw new AppError(502, 'Gemini did not return a valid resume analysis. Please try again.');
  }

  const skillsScore = clampScore(data?.scores?.skills);
  const educationScore = clampScore(data?.scores?.education);
  const experienceProjectsScore = clampScore(data?.scores?.experienceProjects);
  const formattingScore = clampScore(data?.scores?.formatting);
  const atsEstimate = clampScore(data?.atsEstimate);

  // Transparent deterministic backend calculation from the 5 criterion scores
  const overallScore = Math.round(
    skillsScore * ANALYSIS_WEIGHTS.skills +
      educationScore * ANALYSIS_WEIGHTS.education +
      experienceProjectsScore * ANALYSIS_WEIGHTS.experienceProjects +
      formattingScore * ANALYSIS_WEIGHTS.formatting +
      atsEstimate * ANALYSIS_WEIGHTS.ats
  );

  const breakdown = [
    { name: 'Skills', score: skillsScore, weight: 20 },
    { name: 'Education', score: educationScore, weight: 15 },
    { name: 'Exp & Projects', score: experienceProjectsScore, weight: 30 },
    { name: 'Formatting', score: formattingScore, weight: 15 },
    { name: 'ATS (Est.)', score: atsEstimate, weight: 20 },
  ];

  const strengths = cleanStringList(data?.strengths, 10, 320);
  const weaknesses = cleanStringList(data?.weaknesses, 10, 320);
  const missingKeywords = cleanStringList(data?.missingKeywords, 15, 80);

  const recommendations = Array.isArray(data?.recommendations)
    ? data.recommendations
        .filter((r) => r && typeof r.action === 'string' && r.action.trim())
        .slice(0, 10)
        .map((r) => ({
          priority: ['High', 'Medium', 'Low'].includes(r.priority) ? r.priority : 'Medium',
          area: typeof r.area === 'string' ? r.area.trim().slice(0, 80) : 'General',
          action: r.action.trim().slice(0, 320),
          reason: typeof r.reason === 'string' ? r.reason.trim().slice(0, 320) : '',
        }))
    : [];

  const suggestedRewrites = Array.isArray(data?.suggestedRewrites)
    ? data.suggestedRewrites
        .filter(
          (w) =>
            w &&
            typeof w.original === 'string' &&
            w.original.trim() &&
            typeof w.suggested === 'string' &&
            w.suggested.trim()
        )
        .slice(0, 6)
        .map((w) => ({
          section: typeof w.section === 'string' ? w.section.trim().slice(0, 80) : 'Resume Section',
          original: w.original.trim().slice(0, 500),
          suggested: w.suggested.trim().slice(0, 600),
          rationale: typeof w.rationale === 'string' ? w.rationale.trim().slice(0, 320) : '',
        }))
    : [];

  return {
    overallScore,
    atsEstimate,
    atsFeedback:
      typeof data?.atsFeedback === 'string' ? data.atsFeedback.trim().slice(0, 500) : '',
    summaryVerdict:
      typeof data?.summaryVerdict === 'string' ? data.summaryVerdict.trim().slice(0, 500) : '',
    breakdown,
    scoringCriteria: [
      { criterion: 'Skills & Role Clarity', weight: '20%', score: skillsScore },
      { criterion: 'Education', weight: '15%', score: educationScore },
      { criterion: 'Experience & Projects', weight: '30%', score: experienceProjectsScore },
      { criterion: 'Formatting & Readability', weight: '15%', score: formattingScore },
      { criterion: 'ATS Compatibility (Estimated)', weight: '20%', score: atsEstimate },
    ],
    skillsAnalysis: {
      detected: cleanStringList(data?.skillsAnalysis?.detected, 40, 60),
      summary:
        typeof data?.skillsAnalysis?.summary === 'string'
          ? data.skillsAnalysis.summary.trim().slice(0, 600)
          : '',
      strengths:
        typeof data?.skillsAnalysis?.strengths === 'string'
          ? data.skillsAnalysis.strengths.trim().slice(0, 400)
          : '',
      gaps:
        typeof data?.skillsAnalysis?.gaps === 'string'
          ? data.skillsAnalysis.gaps.trim().slice(0, 400)
          : '',
    },
    educationEvaluation: {
      score: educationScore,
      feedback:
        typeof data?.educationEvaluation?.feedback === 'string'
          ? data.educationEvaluation.feedback.trim().slice(0, 600)
          : '',
      highlights: cleanStringList(data?.educationEvaluation?.highlights, 6, 260),
    },
    experienceProjectEvaluation: {
      score: experienceProjectsScore,
      feedback:
        typeof data?.experienceProjectEvaluation?.feedback === 'string'
          ? data.experienceProjectEvaluation.feedback.trim().slice(0, 700)
          : '',
      highlights: cleanStringList(data?.experienceProjectEvaluation?.highlights, 8, 260),
    },
    formattingFeedback: {
      score: formattingScore,
      feedback:
        typeof data?.formattingFeedback?.feedback === 'string'
          ? data.formattingFeedback.feedback.trim().slice(0, 600)
          : '',
      checklist: cleanStringList(data?.formattingFeedback?.checklist, 8, 260),
    },
    strengths,
    weaknesses,
    missingKeywords,
    recommendations,
    suggestedRewrites,
    model: config.geminiModel,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function computeInitials(fullName) {
  const parts = cleanString(fullName, 120)
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'US';
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function sanitizeUrl(value) {
  const trimmed = cleanString(value, 300);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSignupInput(body = {}) {
  const errors = {};
  const fullName = cleanString(body.fullName, 120);
  const email = cleanString(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  } else if (password.length > 128) {
    errors.password = 'Password must not exceed 128 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { fullName, email, password },
  };
}

export function validateLoginInput(body = {}) {
  const errors = {};
  const email = cleanString(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { email, password },
  };
}

export function validateProfileUpdateInput(body = {}) {
  const errors = {};
  const data = {};

  if (body.fullName !== undefined) {
    const fullName = cleanString(body.fullName, 120);
    if (fullName.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    } else {
      data.fullName = fullName;
    }
  }

  const textFields = [
    ['headline', 200],
    ['targetCareer', 120],
    ['bio', 1200],
    ['phone', 40],
    ['location', 120],
    ['education', 300],
  ];
  for (const [key, maxLen] of textFields) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== 'string') {
        errors[key] = `${key} must be a string.`;
      } else {
        data[key] = cleanString(body[key], maxLen);
      }
    }
  }

  const urlFields = [
    ['linkedin', 'linkedinUrl'],
    ['linkedinUrl', 'linkedinUrl'],
    ['github', 'githubUrl'],
    ['githubUrl', 'githubUrl'],
    ['portfolioUrl', 'portfolioUrl'],
  ];
  for (const [inputKey, targetKey] of urlFields) {
    if (body[inputKey] !== undefined) {
      const sanitized = sanitizeUrl(body[inputKey]);
      if (sanitized === null) {
        errors[inputKey] = `Please enter a valid http(s) URL for ${inputKey}.`;
      } else {
        data[targetKey] = sanitized;
      }
    }
  }

  if (body.skills !== undefined) {
    if (!Array.isArray(body.skills)) {
      errors.skills = 'Skills must be an array of strings.';
    } else {
      data.skills = [...new Set(
        body.skills
          .map((s) => cleanString(s, 60))
          .filter(Boolean)
      )].slice(0, 50);
    }
  }

  if (body.experience !== undefined) {
    if (!Array.isArray(body.experience)) {
      errors.experience = 'Experience must be an array of entries.';
    } else {
      data.experience = body.experience.slice(0, 20).map((entry) => ({
        role: cleanString(entry?.role, 120),
        company: cleanString(entry?.company, 120),
        period: cleanString(entry?.period, 80),
        summary: cleanString(entry?.summary, 600),
      }));
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data,
  };
}

const ALLOWED_TEMPLATES = new Set(['modern', 'minimal', 'executive']);

function cleanStringArray(arr, maxItems = 40, maxLen = 120) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((v) => cleanString(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanEntryArray(arr, mapper, maxItems = 15) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, maxItems).map((item, idx) => mapper(item || {}, idx));
}

export function normalizeResumeData(raw = {}) {
  const personal = raw.personal || {};
  return {
    personal: {
      fullName: cleanString(personal.fullName, 120),
      email: cleanString(personal.email, 254),
      phone: cleanString(personal.phone, 40),
      location: cleanString(personal.location, 120),
      title: cleanString(personal.title, 160),
      linkedin: cleanString(personal.linkedin, 250),
      github: cleanString(personal.github, 250),
    },
    summary: cleanString(raw.summary, 1500),
    education: cleanEntryArray(raw.education, (e, idx) => ({
      id: cleanString(e.id, 60) || `edu-${idx + 1}`,
      institution: cleanString(e.institution, 180),
      degree: cleanString(e.degree, 180),
      year: cleanString(e.year, 60),
      score: cleanString(e.score, 60),
    })),
    experience: cleanEntryArray(raw.experience, (e, idx) => ({
      id: cleanString(e.id, 60) || `exp-${idx + 1}`,
      role: cleanString(e.role, 140),
      company: cleanString(e.company, 160),
      duration: cleanString(e.duration, 80),
      description: cleanString(e.description, 1500),
    })),
    internships: cleanEntryArray(raw.internships, (e, idx) => ({
      id: cleanString(e.id, 60) || `int-${idx + 1}`,
      role: cleanString(e.role, 140),
      company: cleanString(e.company, 160),
      duration: cleanString(e.duration, 80),
      description: cleanString(e.description, 1500),
    })),
    technicalSkills: cleanStringArray(raw.technicalSkills, 60, 60),
    softSkills: cleanStringArray(raw.softSkills, 30, 60),
    projects: cleanEntryArray(raw.projects, (p, idx) => ({
      id: cleanString(p.id, 60) || `proj-${idx + 1}`,
      name: cleanString(p.name, 160),
      tech: cleanString(p.tech, 220),
      link: cleanString(p.link, 250),
      description: cleanString(p.description, 1500),
    })),
    certifications: cleanEntryArray(raw.certifications, (c, idx) => ({
      id: cleanString(c.id, 60) || `cert-${idx + 1}`,
      name: cleanString(c.name, 180),
      issuer: cleanString(c.issuer, 140),
      year: cleanString(c.year, 40),
    })),
    achievements: cleanStringArray(raw.achievements, 25, 300),
    additionalInfo: cleanString(raw.additionalInfo, 600),
  };
}

export function validateResumePayload(body = {}, { isUpdate = false } = {}) {
  const errors = {};
  const result = {};

  if (!isUpdate || body.title !== undefined) {
    const title = cleanString(body.title, 140);
    if (!title) {
      errors.title = 'Resume title is required.';
    } else {
      result.title = title;
    }
  }

  if (!isUpdate || body.template !== undefined) {
    const template = cleanString(body.template || 'modern', 30).toLowerCase();
    if (!ALLOWED_TEMPLATES.has(template)) {
      errors.template = 'Template must be one of: modern, minimal, executive.';
    } else {
      result.template = template;
    }
  }

  if (body.isPrimary !== undefined) {
    result.isPrimary = Boolean(body.isPrimary);
  }

  if (!isUpdate || body.data !== undefined || body.personal !== undefined) {
    const source =
      body.data && typeof body.data === 'object' && !Array.isArray(body.data)
        ? body.data
        : body;
    result.data = normalizeResumeData(source);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: result,
  };
}

export function validateAiSummaryInput(body = {}) {
  const data = {
    fullName: cleanString(body.fullName, 120),
    targetRole: cleanString(body.targetRole, 140),
    technicalSkills: cleanStringArray(body.technicalSkills || body.skills, 40, 60),
    softSkills: cleanStringArray(body.softSkills, 20, 60),
    education: cleanEntryArray(body.education, (e) => ({
      degree: cleanString(e.degree, 140),
      institution: cleanString(e.institution, 140),
      year: cleanString(e.year, 40),
      score: cleanString(e.score, 40),
    }), 5).filter((e) => e.degree || e.institution),
    experience: cleanEntryArray(body.experience, (e) => ({
      role: cleanString(e.role, 120),
      company: cleanString(e.company, 120),
      duration: cleanString(e.duration, 60),
      description: cleanString(e.description, 500),
    }), 5).filter((e) => e.role || e.description),
    internships: cleanEntryArray(body.internships, (e) => ({
      role: cleanString(e.role, 120),
      company: cleanString(e.company, 120),
      duration: cleanString(e.duration, 60),
      description: cleanString(e.description, 500),
    }), 5).filter((e) => e.role || e.description),
    projects: cleanEntryArray(body.projects, (p) => ({
      name: cleanString(p.name, 120),
      tech: cleanString(p.tech, 180),
      description: cleanString(p.description, 500),
    }), 6).filter((p) => p.name || p.description),
    achievements: cleanStringArray(body.achievements, 10, 200),
  };

  const hasContext =
    Boolean(data.targetRole) ||
    data.technicalSkills.length > 0 ||
    data.education.length > 0 ||
    data.experience.length > 0 ||
    data.internships.length > 0 ||
    data.projects.length > 0;

  if (!hasContext) {
    return {
      valid: false,
      errors: {
        context:
          'Add at least your target role, education, skills, experience, or a project before generating a summary.',
      },
      data,
    };
  }

  return { valid: true, errors: {}, data };
}

export function validateAiProjectInput(body = {}) {
  const data = {
    name: cleanString(body.name || body.title, 160),
    tech: cleanString(body.tech, 220),
    link: cleanString(body.link, 250),
    currentDescription: cleanString(body.currentDescription || body.description, 1500),
    targetRole: cleanString(body.targetRole, 120),
  };

  if (!data.currentDescription && !data.name) {
    return {
      valid: false,
      errors: {
        description: 'Enter a project title and brief draft description first so AI stays strictly factual.',
      },
      data,
    };
  }

  return { valid: true, errors: {}, data };
}

export function validateAiExperienceInput(body = {}) {
  const data = {
    role: cleanString(body.role, 140),
    company: cleanString(body.company, 160),
    duration: cleanString(body.duration, 80),
    entryType: body.entryType === 'internships' ? 'internship' : 'experience',
    currentDescription: cleanString(body.currentDescription || body.description, 1500),
    targetRole: cleanString(body.targetRole, 120),
  };

  if (!data.currentDescription && !data.role) {
    return {
      valid: false,
      errors: {
        description: 'Enter your role and brief draft notes first so AI does not invent responsibilities.',
      },
      data,
    };
  }

  return { valid: true, errors: {}, data };
}

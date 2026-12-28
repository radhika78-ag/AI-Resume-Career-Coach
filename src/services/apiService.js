// =============================================================================
// API Service Layer — Real Express + SQLite + Gemini Backend Only
// No mock/demo data fallbacks are returned on failure.
// =============================================================================

const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || '/api';

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const err = new Error(payload?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.details = payload?.details;
    throw err;
  }

  return payload;
}

export const backendApi = {
  // Health & Auth
  health: () => requestJson('/health', { method: 'GET' }),
  signup: ({ fullName, email, password }) =>
    requestJson('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    }),
  login: ({ email, password }) =>
    requestJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => requestJson('/auth/logout', { method: 'POST' }),
  getMe: () => requestJson('/auth/me', { method: 'GET' }),

  // Profile
  getProfile: () => requestJson('/profile', { method: 'GET' }),
  updateProfile: (profileData) =>
    requestJson('/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    }),

  // Dashboard Summary (Real SQLite counts)
  getDashboardSummary: () => requestJson('/dashboard/summary', { method: 'GET' }),

  // Resumes CRUD (SQLite)
  listResumes: () => requestJson('/resumes', { method: 'GET' }),
  getResume: (id) => requestJson(`/resumes/${id}`, { method: 'GET' }),
  createResume: (payload) =>
    requestJson('/resumes', { method: 'POST', body: JSON.stringify(payload) }),
  updateResume: (id, payload) =>
    requestJson(`/resumes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteResume: (id) => requestJson(`/resumes/${id}`, { method: 'DELETE' }),

  // Gemini AI Generation (Backend-only)
  generateAiSummary: (payload) =>
    requestJson('/resumes/ai/summary', { method: 'POST', body: JSON.stringify(payload) }),
  generateAiProjectDescription: (payload) =>
    requestJson('/resumes/ai/project-description', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateAiExperienceBullets: (payload) =>
    requestJson('/resumes/ai/experience-bullets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Projects & Portfolio CRUD (SQLite)
  listProjects: () => requestJson('/projects', { method: 'GET' }),
  createProject: (payload) =>
    requestJson('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id, payload) =>
    requestJson(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProject: (id) => requestJson(`/projects/${id}`, { method: 'DELETE' }),

  // Job Applications CRUD (SQLite)
  listApplications: () => requestJson('/applications', { method: 'GET' }),
  createApplication: (payload) =>
    requestJson('/applications', { method: 'POST', body: JSON.stringify(payload) }),
  updateApplication: (id, payload) =>
    requestJson(`/applications/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteApplication: (id) => requestJson(`/applications/${id}`, { method: 'DELETE' }),

  // Roadmaps & Analysis History (SQLite)
  listRoadmaps: () => requestJson('/roadmaps', { method: 'GET' }),
  listAnalyses: () => requestJson('/analyses', { method: 'GET' }),
  getAnalysis: (id) => requestJson(`/analyses/${id}`, { method: 'GET' }),
  deleteAnalysis: (id) => requestJson(`/analyses/${id}`, { method: 'DELETE' }),
  analyzeActiveResume: (resumeId) =>
    requestJson('/analyses/active', {
      method: 'POST',
      body: JSON.stringify(resumeId ? { resumeId } : {}),
    }),
  analyzeSavedResume: (resumeId) =>
    requestJson(`/analyses/saved/${resumeId}`, { method: 'POST' }),

  // Central Resume Library (SQLite + private persistent storage)
  listLibrary: () => requestJson('/library', { method: 'GET' }),
  getActiveLibraryResume: () => requestJson('/library/active', { method: 'GET' }),
  previewLibraryResume: (id) => requestJson(`/library/${id}/preview`, { method: 'GET' }),
  renameLibraryResume: (id, title) =>
    requestJson(`/library/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  activateLibraryResume: (id) =>
    requestJson(`/library/${id}/activate`, { method: 'POST' }),
  deleteLibraryResume: (id) =>
    requestJson(`/library/${id}`, { method: 'DELETE' }),
  uploadToLibrary: (file, { title = '', setActive = true } = {}, onProgress) =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('resume', file);
      if (title) formData.append('title', title);
      formData.append('setActive', String(setActive));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/library/upload`, true);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      };
      xhr.onload = () => {
        let payload = null;
        try { payload = JSON.parse(xhr.responseText); } catch { payload = null; }
        if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
        else {
          const err = new Error(payload?.error || `Upload failed (${xhr.status})`);
          err.status = xhr.status;
          reject(err);
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading resume.'));
      xhr.send(formData);
    }),
  uploadNewResumeVersion: (id, file, { title = '', setActive = true } = {}, onProgress) =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('resume', file);
      if (title) formData.append('title', title);
      formData.append('setActive', String(setActive));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/library/${id}/version`, true);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
        }
      };
      xhr.onload = () => {
        let payload = null;
        try { payload = JSON.parse(xhr.responseText); } catch { payload = null; }
        if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
        else {
          const err = new Error(payload?.error || `Version upload failed (${xhr.status})`);
          err.status = xhr.status;
          reject(err);
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading new version.'));
      xhr.send(formData);
    }),

  // Shared Active Resume AI Features
  runJobMatch: (payload) =>
    requestJson('/features/job-match', { method: 'POST', body: JSON.stringify(payload) }),
  listJobMatches: () => requestJson('/features/job-matches', { method: 'GET' }),
  deleteJobMatch: (id) => requestJson(`/features/job-matches/${id}`, { method: 'DELETE' }),
  runCareerGap: (payload) =>
    requestJson('/features/career-gap', { method: 'POST', body: JSON.stringify(payload) }),
  getLatestCareerGap: () =>
    requestJson('/features/career-gap/latest', { method: 'GET' }),
  listRecommendedProjects: () =>
    requestJson('/features/career-gap/projects', { method: 'GET' }),
  generateRecommendedProjects: (payload = {}) =>
    requestJson('/features/career-gap/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRecommendedProjectStatus: (id, status) =>
    requestJson(`/features/career-gap/projects/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteRecommendedProject: (id) =>
    requestJson(`/features/career-gap/projects/${id}`, { method: 'DELETE' }),
  listRecommendedCertifications: () =>
    requestJson('/features/career-gap/certifications', { method: 'GET' }),
  generateRecommendedCertifications: (payload = {}) =>
    requestJson('/features/career-gap/certifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteRecommendedCertification: (id) =>
    requestJson(`/features/career-gap/certifications/${id}`, { method: 'DELETE' }),
  generateCareerRoadmap: (payload) =>
    requestJson('/features/career-roadmap', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoadmapPhases: (id, phases) =>
    requestJson(`/features/roadmaps/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ phases }),
    }),
  generateInterviewQuestions: (payload) =>
    requestJson('/features/mock-interview/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  evaluateInterviewAnswer: (payload) =>
    requestJson('/features/mock-interview/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  extractPortfolioContext: (payload = {}) =>
    requestJson('/features/portfolio-context', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runCompanyResearch: (payload = {}) =>
    requestJson('/features/company-research', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  /**
   * Uploads a PDF or DOCX resume using XMLHttpRequest so we can report real
   * byte-level upload progress without logging file contents.
   */
  uploadAndAnalyzeResume: (file, onProgress) =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('resume', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/analyses/upload`, true);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && typeof onProgress === 'function') {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        let payload = null;
        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          payload = null;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload);
        } else {
          const err = new Error(payload?.error || `Upload failed (${xhr.status})`);
          err.status = xhr.status;
          reject(err);
        }
      };

      xhr.onerror = () => {
        const err = new Error('Network error while uploading resume. Please verify the backend is running.');
        err.status = 0;
        reject(err);
      };

      xhr.send(formData);
    }),
};

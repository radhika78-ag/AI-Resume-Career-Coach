import { Router } from 'express';
import {
  runJobMatch,
  listJobMatches,
  deleteJobMatch,
  runCareerGap,
  getLatestCareerGap,
  listRecommendedProjects,
  generateRecommendedProjects,
  updateRecommendedProjectStatus,
  deleteRecommendedProject,
  listRecommendedCertifications,
  generateRecommendedCertifications,
  deleteRecommendedCertification,
  generateRoadmap,
  updateRoadmapPhases,
  generateInterviewQuestionsHandler,
  evaluateInterviewAnswerHandler,
  getPortfolioContext,
  runCompanyResearch,
} from '../controllers/aiFeaturesController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();
router.use(requireAuth);

const aiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });

// Job Matcher
router.post('/job-match', aiLimiter, runJobMatch);
router.get('/job-matches', listJobMatches);
router.delete('/job-matches/:id', deleteJobMatch);

// Career Gap Analysis
router.post('/career-gap', aiLimiter, runCareerGap);
router.get('/career-gap/latest', getLatestCareerGap);

// Career Gap — Recommended Projects
router.get('/career-gap/projects', listRecommendedProjects);
router.post('/career-gap/projects', aiLimiter, generateRecommendedProjects);
router.patch('/career-gap/projects/:id/status', updateRecommendedProjectStatus);
router.delete('/career-gap/projects/:id', deleteRecommendedProject);

// Career Gap — Recommended Certifications
router.get('/career-gap/certifications', listRecommendedCertifications);
router.post('/career-gap/certifications', aiLimiter, generateRecommendedCertifications);
router.delete('/career-gap/certifications/:id', deleteRecommendedCertification);

// Career Roadmap
router.post('/career-roadmap', aiLimiter, generateRoadmap);
router.patch('/roadmaps/:id', updateRoadmapPhases);

// Mock Interview
router.post('/mock-interview/questions', aiLimiter, generateInterviewQuestionsHandler);
router.post('/mock-interview/evaluate', aiLimiter, evaluateInterviewAnswerHandler);

// Portfolio Context from Active Resume
router.post('/portfolio-context', aiLimiter, getPortfolioContext);

// Company / Role Alignment Research
router.post('/company-research', aiLimiter, runCompanyResearch);

export default router;

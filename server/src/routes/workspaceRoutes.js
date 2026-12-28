import { Router } from 'express';
import {
  getDashboardSummary,
  listProjects,
  createProject,
  updateProject,
  deleteProject,
  listApplications,
  createApplication,
  updateApplication,
  deleteApplication,
  listRoadmaps,
} from '../controllers/workspaceController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard/summary', getDashboardSummary);

router.get('/projects', listProjects);
router.post('/projects', createProject);
router.put('/projects/:id', updateProject);
router.delete('/projects/:id', deleteProject);

router.get('/applications', listApplications);
router.post('/applications', createApplication);
router.put('/applications/:id', updateApplication);
router.delete('/applications/:id', deleteApplication);

router.get('/roadmaps', listRoadmaps);

export default router;

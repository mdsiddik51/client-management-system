import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import {
  createProjectRequest,
  getProjectRequests,
  getProjectRequest,
  updateProjectRequest,
  deleteProjectRequest,
  reviewProjectRequest,
  approveProjectRequest,
  convertProjectRequest,
} from '../controllers/projectRequestController.js';

const router = Router();

router.use(authenticate);

// Client submits new request; Admin & Client list requests (scoped by role)
router.post('/', authorize('CLIENT'), createProjectRequest);
router.get('/', authorize('ADMIN', 'CLIENT'), getProjectRequests);

// Single request read / edit / cancel
router.get('/:id', authorize('ADMIN', 'CLIENT'), getProjectRequest);
router.put('/:id', authorize('CLIENT'), updateProjectRequest);
router.delete('/:id', authorize('ADMIN', 'CLIENT'), deleteProjectRequest);

// Admin review, approval & conversion actions
router.patch('/:id/review', authorize('ADMIN'), reviewProjectRequest);
router.post('/:id/approve', authorize('ADMIN'), approveProjectRequest);
router.post('/:id/convert', authorize('ADMIN'), convertProjectRequest);

export default router;

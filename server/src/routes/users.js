import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import {
  listUsers,
  getUser,
  createUser,
  updateUser,
  updateUserRole,
  deleteUser,
  getProfile,
  updateProfile,
  getAssignableUsers,
} from '../controllers/userController.js';

const router = Router();

router.use(authenticate);

// Profile routes (any authenticated user)
router.get('/profile', getProfile);
router.patch('/profile', updateProfile);

// Assignable users (admin only — must come before /:id)
router.get('/assignable', authorize('ADMIN'), getAssignableUsers);

// Admin-only user management
router.get('/', authorize('ADMIN'), listUsers);
router.post('/', authorize('ADMIN'), createUser);
router.get('/:id', authorize('ADMIN'), getUser);
router.patch('/:id', authorize('ADMIN'), updateUser);
router.patch('/:id/role', authorize('ADMIN'), updateUserRole);
router.delete('/:id', authorize('ADMIN'), deleteUser);

export default router;

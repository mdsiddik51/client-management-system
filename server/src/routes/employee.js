import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import {
  getEmployeeDashboard,
  getEmployeeTasks,
  getEmployeeTask,
  updateEmployeeTaskStatus,
  getEmployeeProjects,
  getEmployeeProject,
  getEmployeeProfile,
  updateEmployeeProfile,
} from '../controllers/employeeController.js';

const router = Router();

router.use(authenticate);
router.use(authorize('EMPLOYEE'));

router.get('/dashboard', getEmployeeDashboard);
router.get('/tasks', getEmployeeTasks);
router.get('/tasks/:id', getEmployeeTask);
router.patch('/tasks/:id/status', updateEmployeeTaskStatus);
router.get('/projects', getEmployeeProjects);
router.get('/projects/:id', getEmployeeProject);
router.get('/profile', getEmployeeProfile);
router.patch('/profile', updateEmployeeProfile);

export default router;

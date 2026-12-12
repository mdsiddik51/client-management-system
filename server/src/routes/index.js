import { config } from '../config/index.js';
import { getDBStatus } from '../config/db.js';
import { renderApiLandingHtml } from '../utils/apiLandingPage.js';

import clientRoutes from './clients.js';
import projectRoutes from './projects.js';
import projectRequestRoutes from './projectRequests.js';
import taskRoutes from './tasks.js';
import userRoutes from './users.js';
import uploadRoutes from './upload.js';
import analyticsRoutes from './analytics.js';
import notificationRoutes from './notifications.js';
import employeeRoutes from './employee.js';

export const setupRoutes = (app) => {
  // Root API status / developer landing page
  app.get('/', (req, res) => {
    const db = getDBStatus();
    const uptimeSeconds = Math.floor(process.uptime());

    if (req.accepts(['json', 'html']) === 'html') {
      return res.status(200).type('html').send(
        renderApiLandingHtml({
          env: config.nodeEnv,
          db,
          uptimeSeconds,
        })
      );
    }

    return res.json({
      success: true,
      service: 'ClientHub API',
      environment: config.nodeEnv,
      status: 'ok',
      db,
      uptimeSeconds,
      healthEndpoint: '/api/health',
    });
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', db: getDBStatus(), timestamp: new Date() });
  });

  // Feature routes
  app.use('/api/clients', clientRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/project-requests', projectRequestRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/employee', employeeRoutes);
};

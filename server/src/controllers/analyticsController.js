import mongoose from 'mongoose';
import Client from '../models/Client.js';
import Project from '../models/Project.js';
import ProjectRequest from '../models/ProjectRequest.js';
import Task from '../models/Task.js';
import Activity from '../models/Activity.js';
import { successResponse } from '../utils/response.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// GET /api/analytics/dashboard  (ADMIN only)
export const getDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const userCollection = mongoose.connection.collection('user');

    const [
      totalClients,
      activeClients,
      totalEmployees,
      totalProjects,
      completedProjects,
      totalTasks,
      completedTasks,
      activeTasks,
      pendingProjectRequests,
      clientsByStatus,
      projectsByStatus,
      tasksByStatus,
      newClientsThisMonth,
      newProjectsThisMonth,
      recentActivities,
      clientMonthlyAgg,
      projectStartedAgg,
      projectCompletedAgg,
    ] = await Promise.all([
      Client.countDocuments({}),
      Client.countDocuments({ status: 'Active' }),
      userCollection.countDocuments({ role: { $regex: /^employee$/i } }),
      Project.countDocuments({}),
      Project.countDocuments({ status: 'Completed' }),
      Task.countDocuments({}),
      Task.countDocuments({ status: 'Done' }),
      Task.countDocuments({ status: { $in: ['Todo', 'In Progress', 'Review'] } }),
      ProjectRequest.countDocuments({ status: 'Pending' }),
      Client.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Project.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Client.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Project.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Activity.find({}).sort({ createdAt: -1 }).limit(10),
      Client.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Project.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Project.aggregate([
        { $match: { status: 'Completed', updatedAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$updatedAt' }, month: { $month: '$updatedAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const taskCompletionRate =
      totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(1)) : 0;

    const toKey = (y, m) => `${y}-${m}`;
    const clientMap = new Map(clientMonthlyAgg.map((d) => [toKey(d._id.year, d._id.month), d.count]));
    const startedMap = new Map(projectStartedAgg.map((d) => [toKey(d._id.year, d._id.month), d.count]));
    const completedMap = new Map(projectCompletedAgg.map((d) => [toKey(d._id.year, d._id.month), d.count]));

    const clientGrowth = [];
    const projectVelocity = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const key = toKey(y, m);
      const label = MONTH_NAMES[dt.getMonth()];
      clientGrowth.push({ month: label, clients: clientMap.get(key) || 0 });
      projectVelocity.push({
        month: label,
        started: startedMap.get(key) || 0,
        completed: completedMap.get(key) || 0,
      });
    }

    return successResponse(
      res,
      {
        totalClients,
        activeClients,
        totalEmployees,
        totalProjects,
        completedProjects,
        totalTasks,
        completedTasks,
        activeTasks,
        pendingProjectRequests,
        taskCompletionRate,
        clientsByStatus,
        projectsByStatus,
        tasksByStatus,
        newClientsThisMonth,
        newProjectsThisMonth,
        clientGrowth,
        projectVelocity,
        recentActivities,
      },
      'Dashboard stats fetched'
    );
  } catch (err) {
    next(err);
  }
};

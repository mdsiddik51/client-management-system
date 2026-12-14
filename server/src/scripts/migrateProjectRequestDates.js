import mongoose from 'mongoose';
import { config, validateConfig } from '../config/index.js';
import ProjectRequest from '../models/ProjectRequest.js';
import Project from '../models/Project.js';

/**
 * Safe, non-destructive idempotent migration for request & project dates:
 * - Backfills `submittedAt` on ProjectRequest records from `createdAt` when missing.
 * - Backfills `startDate` on approved/converted Projects without overwriting existing dates.
 */
async function run() {
  validateConfig();
  await mongoose.connect(config.mongodbUri);

  const requestsMissingSubmittedAt = await ProjectRequest.find({
    $or: [{ submittedAt: { $exists: false } }, { submittedAt: null }],
  }).select('_id createdAt');

  let updatedRequests = 0;
  for (const reqDoc of requestsMissingSubmittedAt) {
    await ProjectRequest.updateOne(
      { _id: reqDoc._id, $or: [{ submittedAt: { $exists: false } }, { submittedAt: null }] },
      { $set: { submittedAt: reqDoc.createdAt || new Date() } }
    );
    updatedRequests += 1;
  }

  const projectsMissingStartDate = await Project.find({
    sourceRequestId: { $ne: null },
    $or: [{ startDate: { $exists: false } }, { startDate: null }],
  }).select('_id createdAt sourceRequestId');

  let updatedProjects = 0;
  for (const proj of projectsMissingStartDate) {
    const reqDoc = await ProjectRequest.findById(proj.sourceRequestId).select('convertedAt reviewedAt');
    const inferredStart = reqDoc?.convertedAt || reqDoc?.reviewedAt || proj.createdAt || new Date();
    await Project.updateOne(
      { _id: proj._id, $or: [{ startDate: { $exists: false } }, { startDate: null }] },
      { $set: { startDate: inferredStart } }
    );
    updatedProjects += 1;
  }

  console.log(
    JSON.stringify({
      migration: 'migrateProjectRequestDates',
      updatedRequests,
      updatedProjects,
    })
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

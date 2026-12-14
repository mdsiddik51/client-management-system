import mongoose from 'mongoose';

export const PROJECT_REQUEST_STATUSES = [
  'Pending',
  'Under Review',
  'Approved',
  'Rejected',
  'More Information Required',
];

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
  },
  { _id: false }
);

const infoHistorySchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true },
    submittedBy: { type: mongoose.Schema.Types.Mixed, required: true },
    role: { type: String, enum: ['ADMIN', 'CLIENT'], required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectRequestSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    projectTitle: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      required: [true, 'Project category is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
    },
    goals: {
      type: String,
      trim: true,
      default: '',
    },
    requiredFeatures: {
      type: String,
      trim: true,
      default: '',
    },
    estimatedBudget: {
      type: Number,
      min: [0, 'Estimated budget cannot be negative'],
      default: null,
    },
    preferredStartDate: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expectedDeadline: {
      type: Date,
      default: null,
    },
    additionalRequirements: {
      type: String,
      trim: true,
      default: '',
    },
    clientAdditionalInfo: {
      type: String,
      trim: true,
      default: '',
    },
    infoHistory: {
      type: [infoHistorySchema],
      default: [],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: PROJECT_REQUEST_STATUSES,
      default: 'Pending',
      index: true,
    },
    adminFeedback: {
      type: String,
      trim: true,
      default: '',
    },
    internalNotes: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.Mixed,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    convertedBy: {
      type: mongoose.Schema.Types.Mixed,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

projectRequestSchema.index({ clientId: 1, createdAt: -1 });
projectRequestSchema.index({ status: 1, category: 1, createdAt: -1 });
projectRequestSchema.index(
  { projectId: 1 },
  { unique: true, partialFilterExpression: { projectId: { $type: 'objectId' } } }
);

const ProjectRequest =
  mongoose.models.ProjectRequest || mongoose.model('ProjectRequest', projectRequestSchema);

export default ProjectRequest;

import mongoose from 'mongoose';
import './User.js';

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    assignedEmployee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assignedEmployees: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
      index: true,
    },
    assignedAdmin: { type: mongoose.Schema.Types.Mixed },
    startDate: { type: Date },
    endDate: { type: Date },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'],
      default: 'Planning',
    },
    budget: { type: Number, min: 0, default: null },
    category: { type: String, trim: true, default: '' },
    requirements: { type: String, trim: true, default: '' },
    attachments: [
      {
        name: { type: String },
        url: { type: String },
        publicId: { type: String, default: '' },
        mimeType: { type: String, default: '' },
        size: { type: Number, default: 0 },
      },
    ],
    sourceRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectRequest',
      default: null,
    },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

projectSchema.index({ client: 1, createdAt: -1 });
projectSchema.index(
  { sourceRequestId: 1 },
  { unique: true, partialFilterExpression: { sourceRequestId: { $type: 'objectId' } } }
);

const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);
export default Project;

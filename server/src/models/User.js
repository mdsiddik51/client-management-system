import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      // Managed by Better Auth or auth provider
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    image: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['ADMIN', 'EMPLOYEE', 'CLIENT'],
      default: 'CLIENT',
      index: true,
    },
    phone: {
      type: String,
      default: '',
    },
    jobTitle: {
      type: String,
      default: '',
    },
    department: {
      type: String,
      default: '',
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null,
    },
  },
  {
    collection: 'user',
    timestamps: true,
  }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;

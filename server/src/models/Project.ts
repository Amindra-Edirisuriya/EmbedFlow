import { Schema, model, type InferSchemaType } from 'mongoose';
import { HARDWARE_PLATFORMS, PROJECT_CATEGORIES, PROJECT_STATUSES } from '../config/constants.js';

const projectSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    key: { type: String, required: true, uppercase: true, trim: true, maxlength: 8 },
    description: { type: String, default: '', maxlength: 2000 },
    category: { type: String, enum: PROJECT_CATEGORIES, required: true },
    hardwarePlatform: { type: String, enum: HARDWARE_PLATFORMS, required: true },
    microcontroller: { type: String, required: true, trim: true, maxlength: 60 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'planning' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    startDate: { type: Date },
    targetDate: { type: Date },
    tags: { type: [String], default: [] },
    repositoryUrl: { type: String, default: '' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
projectSchema.index({ owner: 1, updatedAt: -1 });

export type ProjectAttrs = InferSchemaType<typeof projectSchema>;
export const Project = model('Project', projectSchema);

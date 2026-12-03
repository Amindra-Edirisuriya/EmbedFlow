import { Schema, model, type InferSchemaType } from 'mongoose';
import { ACTIVITY_TYPES } from '../config/constants.js';

const activitySchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    action: { type: String, required: true },
    message: { type: String, required: true, maxlength: 400 },
    actor: { type: String, required: true },
    link: { type: String, default: '' },
    status: { type: String, default: '' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
activitySchema.index({ owner: 1, createdAt: -1 });

export type ActivityAttrs = InferSchemaType<typeof activitySchema>;
export const Activity = model('Activity', activitySchema);

import { Schema, model, type InferSchemaType } from 'mongoose';
import { ISSUE_SEVERITIES, VALIDATION_STATUSES, VALIDATION_TYPES } from '../config/constants.js';

const issueSchema = new Schema(
  {
    severity: { type: String, enum: ISSUE_SEVERITIES, required: true },
    rule: { type: String, required: true },
    description: { type: String, required: true },
    file: { type: String, required: true },
    location: { type: String, default: '' },
    status: { type: String, enum: ['open', 'passed', 'ignored'], default: 'open' },
  },
  { _id: false },
);

const validationSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    design: { type: Schema.Types.ObjectId, ref: 'HardwareDesign', required: true, index: true },
    designName: { type: String, required: true },
    revision: { type: String, required: true },
    type: { type: String, enum: VALIDATION_TYPES, required: true },
    status: { type: String, enum: VALIDATION_STATUSES, default: 'running' },
    /** simulated = rule engine stand-in; local = real check executed by this server */
    engine: { type: String, enum: ['simulated', 'local'], required: true },
    toolVersion: { type: String, required: true },
    errorCount: { type: Number, default: 0 },
    warningCount: { type: Number, default: 0 },
    passedChecks: { type: Number, default: 0 },
    failedChecks: { type: Number, default: 0 },
    totalChecks: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    issues: { type: [issueSchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type ValidationAttrs = InferSchemaType<typeof validationSchema>;
export const ValidationRun = model('ValidationRun', validationSchema);

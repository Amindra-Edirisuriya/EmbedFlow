import { Schema, model, type InferSchemaType } from 'mongoose';
import { PIPELINE_KINDS, STAGE_STATUSES } from '../config/constants.js';

const pipelineSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    kind: { type: String, enum: PIPELINE_KINDS, required: true },
    description: { type: String, default: '' },
    repository: { type: String, default: '' },
    branch: { type: String, default: 'development' },
    jenkinsJob: { type: String, default: '' },
    stages: { type: [String], required: true },
    environment: { type: String, default: '' },
    lastStatus: { type: String, enum: ['never_run', 'running', 'success', 'failed'], default: 'never_run' },
    lastRunAt: { type: Date },
    nextRunNumber: { type: Number, default: 1 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type PipelineAttrs = InferSchemaType<typeof pipelineSchema>;
export const Pipeline = model('Pipeline', pipelineSchema);

const stageSchema = new Schema(
  {
    name: { type: String, required: true },
    status: { type: String, enum: STAGE_STATUSES, default: 'pending' },
    durationMs: { type: Number, default: 0 },
    logs: { type: [String], default: [] },
  },
  { _id: false },
);

const pipelineRunSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    pipeline: { type: Schema.Types.ObjectId, ref: 'Pipeline', required: true, index: true },
    pipelineName: { type: String, required: true },
    kind: { type: String, enum: PIPELINE_KINDS, required: true },
    number: { type: Number, required: true },
    status: { type: String, enum: ['running', 'success', 'failed'], default: 'running' },
    engine: { type: String, enum: ['simulated', 'jenkins'], default: 'simulated' },
    trigger: { type: String, default: 'manual' },
    triggeredBy: { type: String, required: true },
    branch: { type: String, required: true },
    commit: { type: String, required: true },
    environment: { type: String, default: '' },
    stages: { type: [stageSchema], default: [] },
    durationMs: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type PipelineRunAttrs = InferSchemaType<typeof pipelineRunSchema>;
export const PipelineRun = model('PipelineRun', pipelineRunSchema);

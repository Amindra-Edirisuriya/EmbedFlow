import { Schema, model, type InferSchemaType } from 'mongoose';
import { RUN_STATUSES, TEST_CASE_STATUSES, TEST_CATEGORIES } from '../config/constants.js';

const caseDefSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    kind: { type: String, enum: ['automated', 'manual'], default: 'automated' },
    description: { type: String, default: '' },
  },
  { _id: false },
);

const suiteSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 1000 },
    category: { type: String, enum: TEST_CATEGORIES, required: true },
    cases: { type: [caseDefSchema], default: [] },
    lastStatus: { type: String, enum: [...RUN_STATUSES, 'never_run'], default: 'never_run' },
    lastRunAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type TestSuiteAttrs = InferSchemaType<typeof suiteSchema>;
export const TestSuite = model('TestSuite', suiteSchema);

const caseResultSchema = new Schema(
  {
    name: { type: String, required: true },
    kind: { type: String, enum: ['automated', 'manual'], default: 'automated' },
    status: { type: String, enum: TEST_CASE_STATUSES, required: true },
    durationMs: { type: Number, default: 0 },
    message: { type: String, default: '' },
  },
  { _id: false },
);

const runSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    suite: { type: Schema.Types.ObjectId, ref: 'TestSuite', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    suiteName: { type: String, required: true },
    category: { type: String, enum: TEST_CATEGORIES, required: true },
    number: { type: Number, required: true },
    status: { type: String, enum: RUN_STATUSES, default: 'running' },
    engine: { type: String, enum: ['simulated'], default: 'simulated' },
    passed: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    pending: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    results: { type: [caseResultSchema], default: [] },
    triggeredBy: { type: String, required: true },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type TestRunAttrs = InferSchemaType<typeof runSchema>;
export const TestRun = model('TestRun', runSchema);

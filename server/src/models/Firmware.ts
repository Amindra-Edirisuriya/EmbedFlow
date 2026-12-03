import { Schema, model, type InferSchemaType } from 'mongoose';
import { BUILD_STATUSES, FIRMWARE_FRAMEWORKS, FIRMWARE_PLATFORMS } from '../config/constants.js';

const firmwareSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 1000 },
    repositoryUrl: { type: String, default: '' },
    branch: { type: String, default: 'main', maxlength: 120 },
    platform: { type: String, enum: FIRMWARE_PLATFORMS, required: true },
    board: { type: String, required: true },
    framework: { type: String, enum: FIRMWARE_FRAMEWORKS, required: true },
    targetMcu: { type: String, required: true },
    currentVersion: { type: String, default: '0.1.0' },
    buildFlags: { type: [String], default: [] },
    lastBuildStatus: { type: String, enum: [...BUILD_STATUSES, 'none'], default: 'none' },
    lastBuildAt: { type: Date },
    nextBuildNumber: { type: Number, default: 1 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type FirmwareAttrs = InferSchemaType<typeof firmwareSchema>;
export const Firmware = model('Firmware', firmwareSchema);

const buildSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    firmware: { type: Schema.Types.ObjectId, ref: 'Firmware', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    number: { type: Number, required: true },
    status: { type: String, enum: BUILD_STATUSES, default: 'queued' },
    version: { type: String, required: true },
    branch: { type: String, required: true },
    commit: { type: String, required: true },
    board: { type: String, required: true },
    environment: { type: String, required: true },
    engine: { type: String, enum: ['simulated', 'platformio'], default: 'simulated' },
    triggeredBy: { type: String, required: true },
    logs: { type: [String], default: [] },
    errorSummary: { type: String, default: '' },
    flashUsedKb: { type: Number, default: 0 },
    flashTotalKb: { type: Number, default: 0 },
    ramUsedKb: { type: Number, default: 0 },
    ramTotalKb: { type: Number, default: 0 },
    artifact: {
      fileName: { type: String, default: '' },
      sizeBytes: { type: Number, default: 0 },
      sha256: { type: String, default: '' },
    },
    durationMs: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
buildSchema.index({ firmware: 1, number: -1 });

export type BuildAttrs = InferSchemaType<typeof buildSchema>;
export const FirmwareBuild = model('FirmwareBuild', buildSchema);

import { Schema, model, type InferSchemaType } from 'mongoose';
import { DESIGN_FILE_TYPES, VALIDATION_STATUSES } from '../config/constants.js';

const revisionSchema = new Schema(
  {
    revision: { type: String, required: true },
    fileName: { type: String, required: true },
    storedName: { type: String, default: null }, // null for demo records with no stored file
    size: { type: Number, default: 0 },
    mimeType: { type: String, default: 'application/octet-stream' },
    checksum: { type: String, default: '' },
    notes: { type: String, default: '' },
    uploadedBy: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const designSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 2000 },
    fileType: { type: String, enum: DESIGN_FILE_TYPES, required: true },
    currentRevision: { type: String, required: true },
    revisions: { type: [revisionSchema], default: [] },
    validationStatus: { type: String, enum: VALIDATION_STATUSES, default: 'not_run' },
    lastValidatedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type DesignAttrs = InferSchemaType<typeof designSchema>;
export const HardwareDesign = model('HardwareDesign', designSchema);

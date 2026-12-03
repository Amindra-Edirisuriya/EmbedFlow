import { Schema, model, type InferSchemaType } from 'mongoose';
import { REPORT_CATEGORIES } from '../config/constants.js';

const reportSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, default: 'All projects' },
    category: { type: String, enum: REPORT_CATEGORIES, required: true },
    title: { type: String, required: true },
    from: { type: Date },
    to: { type: Date },
    generatedBy: { type: String, required: true },
    summary: { type: [{ label: String, value: String, _id: false }], default: [] },
    columns: { type: [String], default: [] },
    rows: { type: [[Schema.Types.Mixed]], default: [] },
  },
  { timestamps: true },
);

export type ReportAttrs = InferSchemaType<typeof reportSchema>;
export const Report = model('Report', reportSchema);

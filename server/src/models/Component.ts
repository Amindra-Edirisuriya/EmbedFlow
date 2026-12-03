import { Schema, model, type InferSchemaType } from 'mongoose';
import { COMPONENT_CATEGORIES } from '../config/constants.js';

const componentSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: COMPONENT_CATEGORIES, required: true },
    manufacturer: { type: String, required: true, trim: true, maxlength: 80 },
    partNumber: { type: String, required: true, trim: true, maxlength: 80 },
    package: { type: String, default: '', maxlength: 40 },
    value: { type: String, default: '', maxlength: 40 },
    description: { type: String, default: '', maxlength: 1000 },
    voltageRating: { type: String, default: '' },
    currentRating: { type: String, default: '' },
    powerRating: { type: String, default: '' },
    datasheetUrl: { type: String, default: '' },
    unitPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, min: 0, default: 0 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
componentSchema.index({ owner: 1, partNumber: 1 }, { unique: true });

export type ComponentAttrs = InferSchemaType<typeof componentSchema>;
export const Component = model('Component', componentSchema);

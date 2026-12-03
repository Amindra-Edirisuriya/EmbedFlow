import { Schema, model, type InferSchemaType } from 'mongoose';

const bomItemSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    component: { type: Schema.Types.ObjectId, ref: 'Component', default: null },
    reference: { type: String, required: true, trim: true, maxlength: 200 },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    manufacturer: { type: String, default: '', maxlength: 80 },
    partNumber: { type: String, default: '', maxlength: 80 },
    package: { type: String, default: '', maxlength: 40 },
    quantity: { type: Number, required: true, min: 1, max: 100000 },
    unitPrice: { type: Number, min: 0, default: 0 },
    notes: { type: String, default: '', maxlength: 300 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type BomItemAttrs = InferSchemaType<typeof bomItemSchema>;
export const BomItem = model('BomItem', bomItemSchema);

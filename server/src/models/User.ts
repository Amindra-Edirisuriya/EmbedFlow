import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['engineer', 'admin'], default: 'engineer' },
    title: { type: String, default: 'Embedded Engineer', maxlength: 80 },
    organization: { type: String, default: '', maxlength: 120 },
    timezone: { type: String, default: 'UTC' },
    preferences: {
      theme: { type: String, enum: ['dark', 'light', 'system'], default: 'dark' },
      sidebarCollapsed: { type: Boolean, default: false },
      defaultProjectView: { type: String, enum: ['grid', 'table'], default: 'grid' },
      notifyBuilds: { type: Boolean, default: true },
      notifyValidations: { type: Boolean, default: true },
      notifyPipelines: { type: Boolean, default: true },
      notifyProjects: { type: Boolean, default: true },
      dateFormat: { type: String, enum: ['relative', 'absolute'], default: 'relative' },
    },
    integrations: {
      github: {
        username: { type: String, default: '' },
        defaultOrg: { type: String, default: '' },
        status: { type: String, enum: ['not_configured', 'configured'], default: 'not_configured' },
      },
      jenkins: {
        url: { type: String, default: '' },
        username: { type: String, default: '' },
        status: { type: String, enum: ['not_configured', 'configured'], default: 'not_configured' },
      },
    },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = model('User', userSchema);

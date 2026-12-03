import type { Types } from 'mongoose';
import type { ACTIVITY_TYPES, NOTIFICATION_TYPES } from '../config/constants.js';
import { Activity, Notification, User } from '../models/index.js';

type Id = string | Types.ObjectId;

export async function userName(userId: Id): Promise<string> {
  const user = await User.findById(userId).select('name').lean();
  return user?.name ?? 'Unknown user';
}

export async function recordActivity(input: {
  owner: Id;
  project?: Id | null;
  type: (typeof ACTIVITY_TYPES)[number];
  action: string;
  message: string;
  link?: string;
  status?: string;
  actor?: string;
}) {
  const actor = input.actor ?? (await userName(input.owner));
  await Activity.create({ ...input, project: input.project ?? null, actor });
}

const PREF_FOR_TYPE: Record<(typeof NOTIFICATION_TYPES)[number], string> = {
  build_success: 'notifyBuilds',
  build_failure: 'notifyBuilds',
  validation_complete: 'notifyValidations',
  pipeline_status: 'notifyPipelines',
  deployment: 'notifyPipelines',
  project_update: 'notifyProjects',
};

/** Creates a notification unless the user has muted that category in preferences. */
export async function notify(input: {
  owner: Id;
  type: (typeof NOTIFICATION_TYPES)[number];
  title: string;
  message?: string;
  link?: string;
}) {
  const user = await User.findById(input.owner).select('preferences').lean();
  const prefs = (user?.preferences ?? {}) as Record<string, unknown>;
  if (prefs[PREF_FOR_TYPE[input.type]] === false) return;
  await Notification.create(input);
}

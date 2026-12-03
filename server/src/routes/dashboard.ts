import { Router } from 'express';
import { Types } from 'mongoose';
import { Activity, FirmwareBuild, HardwareDesign, Project, ValidationRun } from '../models/index.js';
import { qInt, uid } from '../utils/http.js';

const router = Router();

router.get('/', async (req, res) => {
  const ownerId = uid(req);
  const owner = new Types.ObjectId(ownerId);
  const days = qInt(req.query.days, 14, 90);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));

  const [projects, designCount, buildStatus, validationStatus, buildTrend, recentDesigns, recentBuilds, recentValidations, activity] = await Promise.all([
    Project.find({ owner }).sort({ updatedAt: -1 }).lean(),
    HardwareDesign.countDocuments({ owner }),
    FirmwareBuild.aggregate<{ _id: string; count: number }>([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ValidationRun.aggregate<{ _id: { type: string; status: string }; count: number }>([{ $match: { owner } }, { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]),
    FirmwareBuild.aggregate<{ _id: { day: string; status: string }; count: number }>([
      { $match: { owner, createdAt: { $gte: since } } },
      { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, status: '$status' }, count: { $sum: 1 } } },
    ]),
    HardwareDesign.find({ owner }).select('-revisions').populate('project', 'name key').sort({ updatedAt: -1 }).limit(5).lean(),
    FirmwareBuild.find({ owner }).select('-logs').populate('firmware', 'name').sort({ createdAt: -1 }).limit(6).lean(),
    ValidationRun.find({ owner }).select('-issues').sort({ createdAt: -1 }).limit(6).lean(),
    Activity.find({ owner }).sort({ createdAt: -1 }).limit(12).lean(),
  ]);

  const bCount = (s: string) => buildStatus.find((b) => b._id === s)?.count ?? 0;
  const trend = Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10);
    const c = (s: string) => buildTrend.find((t) => t._id.day === day && t._id.status === s)?.count ?? 0;
    return { date: day, success: c('success'), failed: c('failed') };
  });
  const vByType = ['erc', 'drc', 'integrity'].map((type) => {
    const c = (s: string) => validationStatus.find((v) => v._id.type === type && v._id.status === s)?.count ?? 0;
    return { type, passed: c('passed'), warnings: c('warnings'), failed: c('failed') };
  });

  res.json({
    stats: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'in_progress' || p.status === 'testing').length,
      hardwareDesigns: designCount,
      firmwareBuilds: buildStatus.reduce((s, b) => s + b.count, 0),
      successfulBuilds: bCount('success'),
      failedBuilds: bCount('failed'),
      validationFailures: vByType.reduce((s, v) => s + v.failed, 0),
      validationRuns: validationStatus.reduce((s, v) => s + v.count, 0),
    },
    projectProgress: projects.map((p) => ({ _id: p._id, name: p.name, key: p.key, progress: p.progress, status: p.status })),
    projectsByStatus: ['planning', 'in_progress', 'testing', 'completed', 'on_hold'].map((s) => ({ status: s, count: projects.filter((p) => p.status === s).length })),
    buildTrend: trend,
    validationByType: vByType,
    recentProjects: projects.slice(0, 6),
    recentDesigns,
    recentBuilds,
    recentValidations,
    activity,
    hasDemoData: projects.some((p) => p.isDemo),
  });
});

export default router;

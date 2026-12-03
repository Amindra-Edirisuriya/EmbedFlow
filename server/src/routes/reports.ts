import { Router } from 'express';
import { z } from 'zod';
import { REPORT_CATEGORIES } from '../config/constants.js';
import { BomItem, FirmwareBuild, PipelineRun, Project, Report, TestRun, ValidationRun } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, notFound, qStr, toCsv, uid } from '../utils/http.js';
import { recordActivity, userName } from '../services/events.js';

const router = Router();
type Category = (typeof REPORT_CATEGORIES)[number];
type Cell = string | number;

const TITLES: Record<Category, string> = {
  hardware_validation: 'Hardware Validation Report',
  firmware_builds: 'Firmware Build Report',
  project_progress: 'Project Progress Report',
  bom: 'Bill of Materials Report',
  testing: 'Testing Report',
  cicd: 'CI/CD Pipeline Report',
};

const d = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 10) : '');
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const projName = (p: unknown) => (p && typeof p === 'object' && 'name' in p ? String((p as { name: string }).name) : '');

async function build(owner: string, category: Category, project: string | null, from?: Date, to?: Date) {
  const dateFilter = from || to ? { createdAt: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {};
  const base = { owner, ...(project ? { project } : {}) };
  let columns: string[] = [];
  let rows: Cell[][] = [];
  let summary: { label: string; value: string }[] = [];

  switch (category) {
    case 'hardware_validation': {
      const runs = await ValidationRun.find({ ...base, ...dateFilter, status: { $ne: 'running' } }).populate('project', 'name').sort({ createdAt: -1 }).lean();
      columns = ['Date', 'Project', 'Design', 'Revision', 'Type', 'Engine', 'Status', 'Errors', 'Warnings', 'Checks passed'];
      rows = runs.map((r) => [d(r.createdAt), projName(r.project), r.designName, r.revision, r.type.toUpperCase(), r.engine, r.status, r.errorCount, r.warningCount, `${r.passedChecks}/${r.totalChecks}`]);
      const passed = runs.filter((r) => r.status === 'passed').length;
      summary = [
        { label: 'Validation runs', value: String(runs.length) },
        { label: 'Passed', value: String(passed) },
        { label: 'With warnings', value: String(runs.filter((r) => r.status === 'warnings').length) },
        { label: 'Failed', value: String(runs.filter((r) => r.status === 'failed').length) },
        { label: 'Pass rate', value: pct(passed, runs.length) },
        { label: 'Simulated runs', value: String(runs.filter((r) => r.engine === 'simulated').length) },
      ];
      break;
    }
    case 'firmware_builds': {
      const builds = await FirmwareBuild.find({ ...base, ...dateFilter }).populate('firmware', 'name').populate('project', 'name').sort({ createdAt: -1 }).lean();
      columns = ['Date', 'Project', 'Firmware', 'Build', 'Version', 'Board', 'Status', 'Duration (s)', 'Flash used'];
      rows = builds.map((b) => [d(b.createdAt), projName(b.project), projName(b.firmware), `#${b.number}`, b.version, b.board, b.status, Math.round(b.durationMs / 100) / 10, b.flashTotalKb ? pct(b.flashUsedKb, b.flashTotalKb) : '-']);
      const ok = builds.filter((b) => b.status === 'success');
      summary = [
        { label: 'Builds', value: String(builds.length) },
        { label: 'Successful', value: String(ok.length) },
        { label: 'Failed', value: String(builds.filter((b) => b.status === 'failed').length) },
        { label: 'Success rate', value: pct(ok.length, builds.length) },
        { label: 'Avg. duration', value: ok.length ? `${(ok.reduce((s, b) => s + b.durationMs, 0) / ok.length / 1000).toFixed(1)} s` : '-' },
      ];
      break;
    }
    case 'project_progress': {
      const projects = await Project.find({ owner, ...(project ? { _id: project } : {}) }).sort({ name: 1 }).lean();
      columns = ['Project', 'Key', 'Category', 'Microcontroller', 'Status', 'Progress', 'Start', 'Target', 'Days remaining'];
      rows = projects.map((p) => [p.name, p.key, p.category, p.microcontroller, p.status.replace('_', ' '), `${p.progress}%`, d(p.startDate), d(p.targetDate), p.targetDate ? Math.ceil((new Date(p.targetDate).getTime() - Date.now()) / 86400000) : '-']);
      summary = [
        { label: 'Projects', value: String(projects.length) },
        { label: 'Active', value: String(projects.filter((p) => ['in_progress', 'testing'].includes(p.status)).length) },
        { label: 'Completed', value: String(projects.filter((p) => p.status === 'completed').length) },
        { label: 'Avg. progress', value: projects.length ? `${Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length)}%` : '-' },
        { label: 'Overdue', value: String(projects.filter((p) => p.targetDate && new Date(p.targetDate) < new Date() && p.status !== 'completed').length) },
      ];
      break;
    }
    case 'bom': {
      const items = await BomItem.find(base).populate('project', 'name').sort({ project: 1, reference: 1 }).lean();
      columns = ['Project', 'Reference', 'Name', 'Manufacturer', 'Part number', 'Package', 'Qty', 'Unit price', 'Extended'];
      rows = items.map((i) => [projName(i.project), i.reference, i.name, i.manufacturer, i.partNumber, i.package, i.quantity, (i.unitPrice ?? 0).toFixed(3), (i.quantity * (i.unitPrice ?? 0)).toFixed(2)]);
      const cost = items.reduce((s, i) => s + i.quantity * (i.unitPrice ?? 0), 0);
      summary = [
        { label: 'Line items', value: String(items.length) },
        { label: 'Total parts', value: String(items.reduce((s, i) => s + i.quantity, 0)) },
        { label: 'Manufacturers', value: String(new Set(items.map((i) => i.manufacturer)).size) },
        { label: 'Est. cost / unit (demo prices)', value: `$${cost.toFixed(2)}` },
      ];
      break;
    }
    case 'testing': {
      const runs = await TestRun.find({ ...base, ...dateFilter, status: { $ne: 'running' } }).populate('project', 'name').sort({ createdAt: -1 }).lean();
      columns = ['Date', 'Project', 'Suite', 'Category', 'Run', 'Status', 'Passed', 'Failed', 'Pending', 'Skipped'];
      rows = runs.map((r) => [d(r.createdAt), projName(r.project), r.suiteName, r.category.replace('_', ' '), `#${r.number}`, r.status, r.passed, r.failed, r.pending, r.skipped]);
      const p = runs.reduce((s, r) => s + r.passed, 0);
      const t = runs.reduce((s, r) => s + r.passed + r.failed + r.pending + r.skipped, 0);
      summary = [
        { label: 'Test runs', value: String(runs.length) },
        { label: 'Cases executed', value: String(t) },
        { label: 'Passed', value: String(p) },
        { label: 'Failed', value: String(runs.reduce((s, r) => s + r.failed, 0)) },
        { label: 'Pass rate', value: pct(p, t) },
      ];
      break;
    }
    case 'cicd': {
      const runs = await PipelineRun.find({ owner, ...dateFilter, status: { $ne: 'running' } }).sort({ createdAt: -1 }).lean();
      columns = ['Date', 'Pipeline', 'Run', 'Branch', 'Commit', 'Engine', 'Status', 'Duration (min)', 'Failed stage'];
      rows = runs.map((r) => [d(r.createdAt), r.pipelineName, `#${r.number}`, r.branch, r.commit, r.engine, r.status, (r.durationMs / 60000).toFixed(1), r.stages.find((s) => s.status === 'failed')?.name ?? '']);
      const ok = runs.filter((r) => r.status === 'success').length;
      summary = [
        { label: 'Pipeline runs', value: String(runs.length) },
        { label: 'Successful', value: String(ok) },
        { label: 'Failed', value: String(runs.length - ok) },
        { label: 'Success rate', value: pct(ok, runs.length) },
        { label: 'Mode', value: 'Demo (Jenkins not connected)' },
      ];
      break;
    }
  }
  return { columns, rows, summary };
}

const GenerateSchema = z.object({
  category: z.enum(REPORT_CATEGORIES),
  projectId: z.string().optional().nullable(),
  from: z.iso.date().optional().or(z.literal('')),
  to: z.iso.date().optional().or(z.literal('')),
});

router.post('/', validateBody(GenerateSchema), async (req, res) => {
  const owner = uid(req);
  const body = req.body as z.infer<typeof GenerateSchema>;
  let projectName = 'All projects';
  let projectId: string | null = null;
  if (body.projectId) {
    const p = await Project.findOne({ _id: assertObjectId(body.projectId, 'Project'), owner }).lean();
    if (!p) throw notFound('Project');
    projectName = p.name;
    projectId = p._id.toString();
  }
  const from = body.from ? new Date(`${body.from}T00:00:00.000Z`) : undefined;
  const to = body.to ? new Date(`${body.to}T23:59:59.999Z`) : undefined;
  const data = await build(owner, body.category, projectId, from, to);
  const report = await Report.create({ owner, project: projectId, projectName, category: body.category, title: TITLES[body.category], from, to, generatedBy: await userName(owner), ...data });
  await recordActivity({ owner, project: projectId, type: 'report', action: 'generated', message: `Generated ${report.title} (${projectName})`, link: `/reports/${report._id}` });
  res.status(201).json(report);
});

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const category = qStr(req.query.category);
  if (category) filter.category = category;
  res.json(await Report.find(filter).select('-rows').sort({ createdAt: -1 }).limit(100).lean());
});

router.get('/:id', async (req, res) => {
  const report = await Report.findOne({ _id: assertObjectId(req.params.id, 'Report'), owner: uid(req) }).lean();
  if (!report) throw notFound('Report');
  res.json(report);
});

router.get('/:id/export', async (req, res) => {
  const report = await Report.findOne({ _id: assertObjectId(req.params.id, 'Report'), owner: uid(req) }).lean();
  if (!report) throw notFound('Report');
  const base = `${report.category}-${d(report.createdAt)}`;
  if (qStr(req.query.format) === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="${base}.json"`);
    return res.json({ title: report.title, project: report.projectName, from: report.from, to: report.to, generatedAt: report.createdAt, generatedBy: report.generatedBy, summary: report.summary, columns: report.columns, rows: report.rows });
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
  res.send(toCsv(report.columns, report.rows as unknown as Cell[][]));
});

router.delete('/:id', async (req, res) => {
  const r = await Report.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Report'), owner: uid(req) });
  if (!r) throw notFound('Report');
  res.status(204).end();
});

export default router;

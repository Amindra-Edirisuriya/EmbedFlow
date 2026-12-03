import { Router } from 'express';
import { Component, Firmware, HardwareDesign, Pipeline, Project, TestSuite } from '../models/index.js';
import { escapeRegex, qStr, uid } from '../utils/http.js';

const router = Router();

router.get('/', async (req, res) => {
  const owner = uid(req);
  const q = qStr(req.query.q);
  if (!q || q.length < 2) return res.json({ results: [] });
  const rx = new RegExp(escapeRegex(q), 'i');
  const [projects, designs, components, firmware, suites, pipelines] = await Promise.all([
    Project.find({ owner, $or: [{ name: rx }, { microcontroller: rx }, { key: rx }] }).limit(5).lean(),
    HardwareDesign.find({ owner, name: rx }).select('name fileType currentRevision').limit(5).lean(),
    Component.find({ owner, $or: [{ name: rx }, { partNumber: rx }, { manufacturer: rx }] }).limit(5).lean(),
    Firmware.find({ owner, $or: [{ name: rx }, { board: rx }] }).limit(5).lean(),
    TestSuite.find({ owner, name: rx }).limit(5).lean(),
    Pipeline.find({ owner, name: rx }).limit(5).lean(),
  ]);
  res.json({
    results: [
      ...projects.map((p) => ({ kind: 'project', id: p._id, title: p.name, subtitle: `${p.key} · ${p.microcontroller}`, link: `/projects/${p._id}` })),
      ...designs.map((d) => ({ kind: 'design', id: d._id, title: d.name, subtitle: `${d.fileType} · rev ${d.currentRevision}`, link: `/hardware/${d._id}` })),
      ...components.map((c) => ({ kind: 'component', id: c._id, title: c.partNumber, subtitle: `${c.manufacturer} · ${c.name}`, link: `/components/${c._id}` })),
      ...firmware.map((f) => ({ kind: 'firmware', id: f._id, title: f.name, subtitle: `${f.board} · v${f.currentVersion}`, link: `/firmware/${f._id}` })),
      ...suites.map((s) => ({ kind: 'test', id: s._id, title: s.name, subtitle: s.category.replace('_', ' '), link: `/testing/suites/${s._id}` })),
      ...pipelines.map((p) => ({ kind: 'pipeline', id: p._id, title: p.name, subtitle: p.kind, link: `/pipelines/${p._id}` })),
    ],
  });
});

export default router;

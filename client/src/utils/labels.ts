import type { BuildStatus, DesignFileType, NotificationType, PipelineKind, ProjectStatus, ReportCategory, RunStatus, StageStatus, TestCaseStatus, TestCategory, ValidationStatus, ValidationType } from '@/types';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'violet';
export interface StatusMeta {
  label: string;
  tone: Tone;
}

export const projectStatus: Record<ProjectStatus, StatusMeta> = {
  planning: { label: 'Planning', tone: 'violet' },
  in_progress: { label: 'In Progress', tone: 'primary' },
  testing: { label: 'Testing', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  on_hold: { label: 'On Hold', tone: 'neutral' },
};

export const validationStatus: Record<ValidationStatus, StatusMeta> = {
  not_run: { label: 'Not validated', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  passed: { label: 'Passed', tone: 'success' },
  warnings: { label: 'Warnings', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
};

export const buildStatus: Record<BuildStatus | 'none', StatusMeta> = {
  none: { label: 'No builds', tone: 'neutral' },
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Building', tone: 'info' },
  success: { label: 'Success', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const runStatus: Record<RunStatus | 'never_run', StatusMeta> = {
  never_run: { label: 'Never run', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  passed: { label: 'Passed', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  partial: { label: 'Pending checks', tone: 'warning' },
};

export const caseStatus: Record<TestCaseStatus, StatusMeta> = {
  passed: { label: 'Passed', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  pending: { label: 'Pending', tone: 'warning' },
  skipped: { label: 'Skipped', tone: 'neutral' },
};

export const pipelineStatus: Record<'never_run' | 'running' | 'success' | 'failed', StatusMeta> = {
  never_run: { label: 'Never run', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  success: { label: 'Success', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
};

export const stageStatus: Record<StageStatus, StatusMeta> = {
  pending: { label: 'Pending', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  success: { label: 'Success', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  skipped: { label: 'Skipped', tone: 'neutral' },
};

export const validationType: Record<ValidationType, { short: string; label: string; description: string }> = {
  erc: { short: 'ERC', label: 'Electrical Rule Check', description: 'Schematic connectivity, power and pin-type rules. Requires a .kicad_sch file.' },
  drc: { short: 'DRC', label: 'Design Rule Check', description: 'PCB clearances, track widths, annular rings and courtyards. Requires a .kicad_pcb file.' },
  integrity: { short: 'Integrity', label: 'File Integrity Check', description: 'Verifies the stored file, checksum and file structure. Runs for real on uploaded files.' },
};

export const fileType: Record<DesignFileType, { label: string; ext: string }> = {
  kicad_sch: { label: 'KiCad Schematic', ext: '.kicad_sch' },
  kicad_pcb: { label: 'KiCad PCB', ext: '.kicad_pcb' },
  kicad_pro: { label: 'KiCad Project', ext: '.kicad_pro' },
  pdf: { label: 'PDF Document', ext: '.pdf' },
  image: { label: 'Image', ext: '.png/.jpg/.svg' },
  bom_csv: { label: 'BOM CSV', ext: '.csv' },
};

export const testCategory: Record<TestCategory, string> = {
  unit: 'Unit testing',
  integration: 'Integration testing',
  firmware_build: 'Firmware build testing',
  hardware_validation: 'Hardware validation',
  manual: 'Manual hardware verification',
};

export const pipelineKind: Record<PipelineKind, string> = {
  frontend: 'Frontend CI',
  backend: 'Backend CI',
  firmware: 'Firmware CI',
  hardware: 'Hardware Validation CI',
  deployment: 'Deployment',
};

export const reportCategory: Record<ReportCategory, { label: string; description: string }> = {
  hardware_validation: { label: 'Hardware Validation', description: 'ERC, DRC and integrity results with pass rates' },
  firmware_builds: { label: 'Firmware Builds', description: 'Build history, success rate and memory usage' },
  project_progress: { label: 'Project Progress', description: 'Status, progress and schedule for each project' },
  bom: { label: 'Bill of Materials', description: 'Parts, quantities and estimated cost' },
  testing: { label: 'Testing', description: 'Test runs, pass rate and pending verifications' },
  cicd: { label: 'CI/CD', description: 'Pipeline runs, failures and durations' },
};

export const notificationType: Record<NotificationType, { label: string; tone: Tone }> = {
  build_success: { label: 'Build success', tone: 'success' },
  build_failure: { label: 'Build failure', tone: 'danger' },
  validation_complete: { label: 'Validation', tone: 'info' },
  project_update: { label: 'Project update', tone: 'primary' },
  pipeline_status: { label: 'Pipeline', tone: 'violet' },
  deployment: { label: 'Deployment', tone: 'warning' },
};

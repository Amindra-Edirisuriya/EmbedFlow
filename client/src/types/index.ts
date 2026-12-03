// Domain types mirroring the EmbedFlow API responses.

export type ID = string;
export interface Timestamps {
  createdAt: string;
  updatedAt: string;
}
export interface ProjectRef {
  _id: ID;
  name: string;
  key: string;
}

export type ThemePreference = 'dark' | 'light' | 'system';
export interface User extends Timestamps {
  _id: ID;
  name: string;
  email: string;
  role: 'engineer' | 'admin';
  title: string;
  organization: string;
  timezone: string;
  preferences: {
    theme: ThemePreference;
    sidebarCollapsed: boolean;
    defaultProjectView: 'grid' | 'table';
    notifyBuilds: boolean;
    notifyValidations: boolean;
    notifyPipelines: boolean;
    notifyProjects: boolean;
    dateFormat: 'relative' | 'absolute';
  };
  integrations: {
    github: { username: string; defaultOrg: string; status: 'not_configured' | 'configured' };
    jenkins: { url: string; username: string; status: 'not_configured' | 'configured' };
  };
  lastLoginAt?: string;
}
export interface AuthResponse {
  token: string;
  user: User;
}

export const PROJECT_CATEGORIES = ['IoT', 'Embedded Systems', 'Electronics', 'Robotics', 'Power Electronics', 'Wearables', 'Automotive'] as const;
export const PROJECT_STATUSES = ['planning', 'in_progress', 'testing', 'completed', 'on_hold'] as const;
export const HARDWARE_PLATFORMS = ['ESP32', 'Arduino', 'STM32', 'Raspberry Pi Pico', 'nRF52', 'Custom PCB'] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type HardwarePlatform = (typeof HARDWARE_PLATFORMS)[number];

export interface Project extends Timestamps {
  _id: ID;
  name: string;
  key: string;
  description: string;
  category: ProjectCategory;
  hardwarePlatform: HardwarePlatform;
  microcontroller: string;
  status: ProjectStatus;
  progress: number;
  startDate?: string;
  targetDate?: string;
  tags: string[];
  repositoryUrl: string;
  isDemo: boolean;
}
export interface ProjectDetail extends Project {
  counts: { designs: number; firmware: number; builds: number; suites: number; bomItems: number; validations: number; pipelines: number };
}
export interface ProjectInput {
  name: string;
  description: string;
  category: ProjectCategory;
  hardwarePlatform: HardwarePlatform;
  microcontroller: string;
  status?: ProjectStatus;
  progress?: number;
  startDate?: string;
  targetDate?: string;
  tags?: string[];
  repositoryUrl?: string;
}

export type ActivityType = 'project' | 'design' | 'validation' | 'component' | 'bom' | 'firmware' | 'build' | 'test' | 'pipeline' | 'report';
export interface Activity extends Timestamps {
  _id: ID;
  project: ID | null;
  type: ActivityType;
  action: string;
  message: string;
  actor: string;
  link: string;
  status: string;
  isDemo: boolean;
}

export const DESIGN_FILE_TYPES = ['kicad_sch', 'kicad_pcb', 'kicad_pro', 'pdf', 'image', 'bom_csv'] as const;
export type DesignFileType = (typeof DESIGN_FILE_TYPES)[number];
export type ValidationStatus = 'not_run' | 'running' | 'passed' | 'warnings' | 'failed';
export interface DesignRevision {
  _id: ID;
  revision: string;
  fileName: string;
  storedName: string | null;
  size: number;
  mimeType: string;
  checksum: string;
  notes: string;
  uploadedBy: string;
  uploadedAt: string;
}
export interface HardwareDesign extends Timestamps {
  _id: ID;
  project: ProjectRef;
  name: string;
  description: string;
  fileType: DesignFileType;
  currentRevision: string;
  revisions: DesignRevision[];
  validationStatus: ValidationStatus;
  lastValidatedAt?: string;
  isDemo: boolean;
}
export interface HardwareDesignDetail extends HardwareDesign {
  validations: ValidationRun[];
}

export type ValidationType = 'erc' | 'drc' | 'integrity';
export type IssueSeverity = 'error' | 'warning' | 'info';
export interface ValidationIssue {
  severity: IssueSeverity;
  rule: string;
  description: string;
  file: string;
  location: string;
  status: 'open' | 'passed' | 'ignored';
}
export interface ValidationRun extends Timestamps {
  _id: ID;
  project: ProjectRef | ID;
  design: ID;
  designName: string;
  revision: string;
  type: ValidationType;
  status: ValidationStatus;
  engine: 'simulated' | 'local';
  toolVersion: string;
  errorCount: number;
  warningCount: number;
  passedChecks: number;
  failedChecks: number;
  totalChecks: number;
  durationMs: number;
  issues?: ValidationIssue[];
  startedAt: string;
  completedAt?: string;
  isDemo: boolean;
}
export interface ValidationStats {
  total: number;
  passed: number;
  warnings: number;
  failed: number;
  running: number;
  byType: { type: ValidationType; passed: number; warnings: number; failed: number }[];
}

export const COMPONENT_CATEGORIES = ['Resistors', 'Capacitors', 'Inductors', 'Diodes', 'Transistors', 'MOSFETs', 'ICs', 'Microcontrollers', 'Sensors', 'Connectors'] as const;
export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];
export interface Component extends Timestamps {
  _id: ID;
  name: string;
  category: ComponentCategory;
  manufacturer: string;
  partNumber: string;
  package: string;
  value: string;
  description: string;
  voltageRating: string;
  currentRating: string;
  powerRating: string;
  datasheetUrl: string;
  unitPrice: number;
  stock: number;
  isDemo: boolean;
}
export type ComponentInput = Omit<Component, '_id' | 'createdAt' | 'updatedAt' | 'isDemo'>;
export interface ComponentDetail extends Component {
  usedIn: { _id: ID; project: ProjectRef; reference: string; quantity: number }[];
}

export interface BomItem extends Timestamps {
  _id: ID;
  project: ID;
  component: ID | null;
  reference: string;
  name: string;
  manufacturer: string;
  partNumber: string;
  package: string;
  quantity: number;
  unitPrice: number;
  notes: string;
  isDemo: boolean;
}
export interface BomResponse {
  project: ProjectRef;
  items: BomItem[];
  summary: { lineItems: number; totalQuantity: number; uniqueManufacturers: number; estimatedCost: number; linkedToLibrary: number };
}
export interface BomItemInput {
  projectId: ID;
  componentId?: ID;
  reference: string;
  name?: string;
  manufacturer?: string;
  partNumber?: string;
  package?: string;
  quantity: number;
  unitPrice?: number;
  notes?: string;
}

export interface Board {
  id: string;
  name: string;
  platform: 'espressif32' | 'atmelavr';
  mcu: string;
  frameworks: ('arduino' | 'espidf')[];
  flashKb: number;
  ramKb: number;
}
export type BuildStatus = 'queued' | 'running' | 'success' | 'failed' | 'cancelled';
export interface Firmware extends Timestamps {
  _id: ID;
  project: ProjectRef;
  name: string;
  description: string;
  repositoryUrl: string;
  branch: string;
  platform: 'espressif32' | 'atmelavr';
  board: string;
  framework: 'arduino' | 'espidf';
  targetMcu: string;
  currentVersion: string;
  buildFlags: string[];
  lastBuildStatus: BuildStatus | 'none';
  lastBuildAt?: string;
  nextBuildNumber: number;
  isDemo: boolean;
}
export interface FirmwareInput {
  projectId: ID;
  name: string;
  description: string;
  repositoryUrl: string;
  branch: string;
  board: string;
  framework: 'arduino' | 'espidf';
  currentVersion: string;
  buildFlags: string[];
}
export interface FirmwareBuild extends Timestamps {
  _id: ID;
  firmware: { _id: ID; name: string; repositoryUrl?: string; framework?: string; platform?: string } | ID;
  project: ProjectRef | ID;
  number: number;
  status: BuildStatus;
  version: string;
  branch: string;
  commit: string;
  board: string;
  environment: string;
  engine: 'simulated' | 'platformio';
  triggeredBy: string;
  logs?: string[];
  errorSummary: string;
  flashUsedKb: number;
  flashTotalKb: number;
  ramUsedKb: number;
  ramTotalKb: number;
  artifact: { fileName: string; sizeBytes: number; sha256: string };
  durationMs: number;
  startedAt: string;
  finishedAt?: string;
  isDemo: boolean;
}

export const TEST_CATEGORIES = ['unit', 'integration', 'firmware_build', 'hardware_validation', 'manual'] as const;
export type TestCategory = (typeof TEST_CATEGORIES)[number];
export type TestCaseStatus = 'passed' | 'failed' | 'pending' | 'skipped';
export type RunStatus = 'running' | 'passed' | 'failed' | 'partial';
export interface TestCaseDef {
  name: string;
  kind: 'automated' | 'manual';
  description: string;
}
export interface TestSuite extends Timestamps {
  _id: ID;
  project: ProjectRef;
  name: string;
  description: string;
  category: TestCategory;
  cases: TestCaseDef[];
  lastStatus: RunStatus | 'never_run';
  lastRunAt?: string;
  isDemo: boolean;
}
export interface TestCaseResult {
  name: string;
  kind: 'automated' | 'manual';
  status: TestCaseStatus;
  durationMs: number;
  message: string;
}
export interface TestRun extends Timestamps {
  _id: ID;
  suite: ID;
  project: ProjectRef | ID;
  suiteName: string;
  category: TestCategory;
  number: number;
  status: RunStatus;
  engine: 'simulated';
  passed: number;
  failed: number;
  pending: number;
  skipped: number;
  durationMs: number;
  results?: TestCaseResult[];
  triggeredBy: string;
  startedAt: string;
  finishedAt?: string;
  isDemo: boolean;
}
export interface TestSuiteDetail extends TestSuite {
  runs: TestRun[];
}
export interface TestStats {
  suites: number;
  total: number;
  passed: number;
  failed: number;
  pending: number;
  skipped: number;
  byCategory: { category: TestCategory; passed: number; failed: number; pending: number }[];
}
export interface TestSuiteInput {
  projectId: ID;
  name: string;
  description: string;
  category: TestCategory;
  cases: { name: string; kind: 'automated' | 'manual'; description?: string }[];
}

export type PipelineKind = 'frontend' | 'backend' | 'firmware' | 'hardware' | 'deployment';
export type StageStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped';
export interface PipelineStage {
  name: string;
  status: StageStatus;
  durationMs: number;
  logs?: string[];
}
export interface PipelineRun extends Timestamps {
  _id: ID;
  pipeline: ID;
  pipelineName: string;
  kind: PipelineKind;
  number: number;
  status: 'running' | 'success' | 'failed';
  engine: 'simulated' | 'jenkins';
  trigger: string;
  triggeredBy: string;
  branch: string;
  commit: string;
  environment: string;
  stages: PipelineStage[];
  durationMs: number;
  startedAt: string;
  finishedAt?: string;
  isDemo: boolean;
}
export interface Pipeline extends Timestamps {
  _id: ID;
  project: ProjectRef | null;
  name: string;
  kind: PipelineKind;
  description: string;
  repository: string;
  branch: string;
  jenkinsJob: string;
  stages: string[];
  environment: string;
  lastStatus: 'never_run' | 'running' | 'success' | 'failed';
  lastRunAt?: string;
  isDemo: boolean;
}
export interface PipelineWithStats extends Pipeline {
  latestRun: PipelineRun | null;
  stats: { total: number; success: number; failed: number };
}
export interface PipelineDetail extends Pipeline {
  runs: PipelineRun[];
}
export interface IntegrationStatus {
  jenkins: { configured: boolean; url: string; connected: boolean; mode: 'demo' | 'live' };
  message: string;
}

export const REPORT_CATEGORIES = ['hardware_validation', 'firmware_builds', 'project_progress', 'bom', 'testing', 'cicd'] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];
export interface Report extends Timestamps {
  _id: ID;
  project: ID | null;
  projectName: string;
  category: ReportCategory;
  title: string;
  from?: string;
  to?: string;
  generatedBy: string;
  summary: { label: string; value: string }[];
  columns: string[];
  rows?: (string | number)[][];
}

export const NOTIFICATION_TYPES = ['build_success', 'build_failure', 'validation_complete', 'project_update', 'pipeline_status', 'deployment'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export interface AppNotification extends Timestamps {
  _id: ID;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  read: boolean;
  isDemo: boolean;
}

export interface DashboardData {
  stats: {
    totalProjects: number;
    activeProjects: number;
    hardwareDesigns: number;
    firmwareBuilds: number;
    successfulBuilds: number;
    failedBuilds: number;
    validationFailures: number;
    validationRuns: number;
  };
  projectProgress: { _id: ID; name: string; key: string; progress: number; status: ProjectStatus }[];
  projectsByStatus: { status: ProjectStatus; count: number }[];
  buildTrend: { date: string; success: number; failed: number }[];
  validationByType: { type: ValidationType; passed: number; warnings: number; failed: number }[];
  recentProjects: Project[];
  recentDesigns: HardwareDesign[];
  recentBuilds: FirmwareBuild[];
  recentValidations: ValidationRun[];
  activity: Activity[];
  hasDemoData: boolean;
}

export interface SearchResult {
  kind: 'project' | 'design' | 'component' | 'firmware' | 'test' | 'pipeline';
  id: ID;
  title: string;
  subtitle: string;
  link: string;
}

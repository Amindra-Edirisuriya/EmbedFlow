import { Activity, Bell, Boxes, Cpu, FileBarChart, FolderKanban, GitBranch, LayoutDashboard, ListChecks, type LucideIcon, Settings, ShieldCheck, TableProperties } from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { label: 'My Projects', to: '/projects', icon: FolderKanban },
    ],
  },
  {
    label: 'Engineering',
    items: [
      { label: 'Hardware Designs', to: '/hardware', icon: Cpu },
      { label: 'Validation', to: '/validation', icon: ShieldCheck },
      { label: 'Components', to: '/components', icon: Boxes },
      { label: 'Bill of Materials', to: '/bom', icon: TableProperties },
      { label: 'Firmware', to: '/firmware', icon: Activity },
      { label: 'Testing', to: '/testing', icon: ListChecks },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { label: 'CI/CD Pipelines', to: '/pipelines', icon: GitBranch },
      { label: 'Reports', to: '/reports', icon: FileBarChart },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

export const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

/** Extra labels for nested route segments used in breadcrumbs. */
export const SEGMENT_LABELS: Record<string, string> = {
  builds: 'Builds',
  runs: 'Runs',
  suites: 'Suites',
  new: 'New',
};


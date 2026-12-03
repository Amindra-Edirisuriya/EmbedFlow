import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, GitFork, KeyRound, Monitor, Moon, Palette, PlugZap, SlidersHorizontal, Sun, User as UserIcon, Workflow } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { useThemeSync } from '@/features/theme/useThemeSync';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { authService } from '@/services/auth.service';
import type { ThemePreference, User } from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Field, Input, Select, Switch } from '@/components/common/Form';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { Tabs } from '@/components/common/Tabs';

type Tab = 'profile' | 'account' | 'appearance' | 'notifications' | 'integrations' | 'application';
const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'Profile', icon: <UserIcon /> },
  { id: 'account', label: 'Account', icon: <KeyRound /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell /> },
  { id: 'integrations', label: 'Integrations', icon: <PlugZap /> },
  { id: 'application', label: 'Application', icon: <SlidersHorizontal /> },
];

/** Shared save handler: updates the auth user and shows server field errors. */
function useSaveUser<T>(fn: (body: T) => Promise<User>, success: string) {
  const { setUser } = useAuth();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (u) => {
      setUser(u);
      toast.success(success);
    },
    onError: (e) => {
      if (!fieldErrors(e).length) toast.error('Could not save', errorMessage(e));
    },
  });
}

/* ───────────────────────── Profile ───────────────────────── */
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  title: z.string().trim().max(80),
  organization: z.string().trim().max(120),
  timezone: z.string().trim().max(60),
});

function ProfileSection({ user }: { user: User }) {
  const zones = useMemo(() => {
    const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    return list.includes(user.timezone) || !user.timezone ? list : [user.timezone, ...list];
  }, [user.timezone]);
  const { register, handleSubmit, formState, reset, setError } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: { name: user.name, title: user.title, organization: user.organization, timezone: user.timezone },
  });
  const save = useSaveUser(authService.updateProfile, 'Profile updated');
  const e = formState.errors;

  return (
    <Card>
      <CardHeader title="Profile" description="How you appear on activity, builds and reports." />
      <CardBody>
        <form
          noValidate
          onSubmit={handleSubmit((v) =>
            save.mutate(v, {
              onSuccess: (u) => reset({ name: u.name, title: u.title, organization: u.organization, timezone: u.timezone }),
              onError: (err) => fieldErrors(err).forEach((f) => setError(f.path as 'name', { message: f.message })),
            }),
          )}
          className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <Field label="Full name" required error={e.name?.message}>
            {(a) => <Input {...a} {...register('name')} autoComplete="name" />}
          </Field>
          <Field label="Email" hint="Email changes are not supported in this version.">
            {(a) => <Input {...a} value={user.email} readOnly disabled />}
          </Field>
          <Field label="Job title" error={e.title?.message}>
            {(a) => <Input {...a} {...register('title')} placeholder="e.g. Firmware Engineer" />}
          </Field>
          <Field label="Organization" error={e.organization?.message}>
            {(a) => <Input {...a} {...register('organization')} />}
          </Field>
          <Field label="Time zone" error={e.timezone?.message}>
            {(a) => (
              <Select {...a} {...register('timezone')}>
                <option value="">Use browser time zone</option>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex items-end sm:col-span-2">
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!formState.isDirty}>
              Save profile
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

/* ───────────────────────── Account ───────────────────────── */
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirm: z.string().min(1, 'Confirm the new password'),
  })
  .refine((v) => v.newPassword === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })
  .refine((v) => v.newPassword !== v.currentPassword, { message: 'Choose a password different from the current one', path: ['newPassword'] });

function AccountSection({ user }: { user: User }) {
  const toast = useToast();
  const { logout } = useAuth();
  const { register, handleSubmit, formState, reset, setError } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const change = useMutation({
    mutationFn: (v: z.infer<typeof passwordSchema>) => authService.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => {
      toast.success('Password updated', 'Use the new password next time you sign in.');
      reset();
    },
    onError: (err) => {
      const f = fieldErrors(err);
      if (f.length) f.forEach((x) => setError(x.path as 'newPassword', { message: x.message }));
      else if (/current password/i.test(errorMessage(err))) setError('currentPassword', { message: errorMessage(err) });
      else toast.error('Could not change password', errorMessage(err));
    },
  });
  const e = formState.errors;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Change password" description="Passwords are hashed with bcrypt and never stored in plain text." />
        <CardBody>
          <form noValidate onSubmit={handleSubmit((v) => change.mutate(v))} className="grid max-w-md grid-cols-1 gap-4">
            <Field label="Current password" required error={e.currentPassword?.message}>
              {(a) => <Input {...a} {...register('currentPassword')} type="password" autoComplete="current-password" />}
            </Field>
            <Field label="New password" required error={e.newPassword?.message} hint="8+ characters with upper and lower case letters and a number">
              {(a) => <Input {...a} {...register('newPassword')} type="password" autoComplete="new-password" />}
            </Field>
            <Field label="Confirm new password" required error={e.confirm?.message}>
              {(a) => <Input {...a} {...register('confirm')} type="password" autoComplete="new-password" />}
            </Field>
            <div>
              <Button type="submit" variant="primary" loading={change.isPending}>
                Update password
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Session" />
        <CardBody>
          <DescriptionList
            className="max-w-xl"
            items={[
              { label: 'Role', value: <span className="capitalize">{user.role}</span> },
              { label: 'Member since', value: formatDate(user.createdAt) },
              { label: 'Last sign-in', value: formatDateTime(user.lastLoginAt) },
              { label: 'Session storage', value: 'JWT in this browser' },
            ]}
          />
          <Button className="mt-4" onClick={logout}>
            Sign out of this browser
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}

/* ───────────────────────── Appearance ───────────────────────── */
function AppearanceSection({ user }: { user: User }) {
  const theme = useThemeSync();
  const save = useSaveUser(authService.updatePreferences, 'Preference saved');
  const options: { id: ThemePreference; label: string; icon: React.ReactNode; hint: string }[] = [
    { id: 'dark', label: 'Dark', icon: <Moon />, hint: 'Default engineering theme' },
    { id: 'light', label: 'Light', icon: <Sun />, hint: 'High ambient light' },
    { id: 'system', label: 'System', icon: <Monitor />, hint: 'Follow the OS setting' },
  ];
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Theme" description="Saved to your account and applied on every device you sign in from." />
        <CardBody>
          <div role="radiogroup" aria-label="Theme" className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
            {options.map((o) => {
              const active = theme.preference === o.id;
              return (
                <button
                  key={o.id}
                  role="radio"
                  aria-checked={active}
                  onClick={() => theme.setPreference(o.id)}
                  className={cn('flex items-center gap-3 rounded-lg border p-3 text-left transition-colors [&_svg]:size-4', active ? 'border-primary bg-primary-soft/60' : 'border-line hover:border-line-strong')}
                >
                  <span className={cn('flex size-8 items-center justify-center rounded-md', active ? 'bg-primary text-white' : 'bg-surface-2 text-fg-muted')}>{o.icon}</span>
                  <span>
                    <span className="block text-[13px] font-medium">{o.label}</span>
                    <span className="block text-xs text-fg-subtle">{o.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Projects view" description="Layout used when you open My Projects." />
        <CardBody>
          <Select
            aria-label="Default project view"
            wrapperClassName="max-w-xs"
            value={user.preferences.defaultProjectView}
            disabled={save.isPending}
            onChange={(e) => {
              const v = e.target.value as 'grid' | 'table';
              localStorage.setItem('ef-project-view', v);
              save.mutate({ defaultProjectView: v });
            }}
          >
            <option value="grid">Card grid</option>
            <option value="table">Table</option>
          </Select>
        </CardBody>
      </Card>
    </div>
  );
}

/* ───────────────────────── Notifications ───────────────────────── */
function NotificationsSection({ user }: { user: User }) {
  const save = useSaveUser(authService.updatePreferences, 'Notification preferences saved');
  const prefs = user.preferences;
  const rows: { key: 'notifyBuilds' | 'notifyValidations' | 'notifyPipelines' | 'notifyProjects'; label: string; description: string }[] = [
    { key: 'notifyBuilds', label: 'Firmware builds', description: 'Build succeeded or failed' },
    { key: 'notifyValidations', label: 'Hardware validation', description: 'ERC, DRC and integrity checks finished' },
    { key: 'notifyPipelines', label: 'CI/CD pipelines', description: 'Pipeline runs and deployments' },
    { key: 'notifyProjects', label: 'Projects', description: 'Status changes and project updates' },
  ];
  return (
    <Card>
      <CardHeader title="In-app notifications" description="Choose which events create notifications. Changes are saved immediately." />
      <CardBody className="max-w-2xl divide-y divide-line py-0">
        {rows.map((r) => (
          <div key={r.key} className="py-3">
            <Switch checked={prefs[r.key]} disabled={save.isPending} onChange={(v) => save.mutate({ [r.key]: v })} label={r.label} description={r.description} />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

/* ───────────────────────── Integrations ───────────────────────── */
const ghName = /^$|^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/;
const integrationsSchema = z.object({
  githubUsername: z.string().trim().max(39).regex(ghName, 'Letters, numbers and single hyphens only'),
  githubOrg: z.string().trim().max(39).regex(ghName, 'Letters, numbers and single hyphens only'),
  jenkinsUrl: z.union([z.literal(''), z.url('Enter a full URL, e.g. https://jenkins.example.com')]),
  jenkinsUser: z.string().trim().max(80),
});

function IntegrationsSection({ user }: { user: User }) {
  const g = user.integrations.github;
  const j = user.integrations.jenkins;
  const qc = useQueryClient();
  const { register, handleSubmit, formState, setError } = useForm<z.infer<typeof integrationsSchema>>({
    resolver: zodResolver(integrationsSchema),
    values: { githubUsername: g.username, githubOrg: g.defaultOrg, jenkinsUrl: j.url, jenkinsUser: j.username },
  });
  const save = useSaveUser(authService.updateIntegrations, 'Integration settings saved');
  const e = formState.errors;
  const status = (s: 'configured' | 'not_configured') => (s === 'configured' ? <Badge tone="success" dot>Configured</Badge> : <Badge dot>Not configured</Badge>);

  return (
    <form
      noValidate
      onSubmit={handleSubmit((v) =>
        save.mutate(
          { github: { username: v.githubUsername, defaultOrg: v.githubOrg }, jenkins: { url: v.jenkinsUrl, username: v.jenkinsUser } },
          {
            onSuccess: () => qc.invalidateQueries({ queryKey: ['pipelines', 'integration'] }),
            onError: (err) =>
              fieldErrors(err).forEach((f) => {
                const map: Record<string, 'githubUsername' | 'githubOrg' | 'jenkinsUrl' | 'jenkinsUser'> = { 'github.username': 'githubUsername', 'github.defaultOrg': 'githubOrg', 'jenkins.url': 'jenkinsUrl', 'jenkins.username': 'jenkinsUser' };
                if (map[f.path]) setError(map[f.path]!, { message: f.message });
              }),
          },
        ),
      )}
      className="space-y-4"
    >
      <Notice tone="info" title="No secrets are stored">
        EmbedFlow saves only public identifiers here. API tokens and passwords belong in your CI server&apos;s credential store or environment variables, never in this form. Live GitHub and Jenkins API calls are not implemented yet; pipelines run in demo mode.
      </Notice>
      <Card>
        <CardHeader title="GitHub" icon={<GitFork />} actions={status(g.status)} />
        <CardBody className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Username" error={e.githubUsername?.message}>
            {(a) => <Input {...a} {...register('githubUsername')} placeholder="octocat" autoComplete="off" />}
          </Field>
          <Field label="Default organization" error={e.githubOrg?.message}>
            {(a) => <Input {...a} {...register('githubOrg')} placeholder="my-hardware-team" autoComplete="off" />}
          </Field>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Jenkins" icon={<Workflow />} actions={status(j.status)} />
        <CardBody className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Server URL" error={e.jenkinsUrl?.message}>
            {(a) => <Input {...a} {...register('jenkinsUrl')} placeholder="https://jenkins.example.com" autoComplete="off" />}
          </Field>
          <Field label="Username" error={e.jenkinsUser?.message}>
            {(a) => <Input {...a} {...register('jenkinsUser')} autoComplete="off" />}
          </Field>
        </CardBody>
      </Card>
      <Button type="submit" variant="primary" loading={save.isPending} disabled={!formState.isDirty}>
        Save integrations
      </Button>
    </form>
  );
}

/* ───────────────────────── Application ───────────────────────── */
function ApplicationSection({ user }: { user: User }) {
  const qc = useQueryClient();
  const save = useSaveUser(authService.updatePreferences, 'Preference saved');
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Timestamps" description="How activity, builds and runs show when something happened." />
        <CardBody>
          <Select
            aria-label="Timestamp format"
            wrapperClassName="max-w-xs"
            value={user.preferences.dateFormat}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ dateFormat: e.target.value as 'relative' | 'absolute' }, { onSuccess: () => qc.invalidateQueries() })}
          >
            <option value="relative">Relative (3 hours ago)</option>
            <option value="absolute">Absolute (Dec 4, 09:30)</option>
          </Select>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="About this workspace" />
        <CardBody>
          <DescriptionList
            className="max-w-xl"
            items={[
              { label: 'Build engine', value: 'Simulated (PlatformIO not connected)' },
              { label: 'CI/CD engine', value: 'Simulated (Jenkins demo mode)' },
              { label: 'ERC / DRC', value: 'Simulated rule checks' },
              { label: 'File integrity check', value: 'Real, runs on uploaded files' },
            ]}
          />
          <p className="mt-4 text-xs text-fg-subtle">Records marked DEMO come from the sample workspace. Running npm run seed on the server resets the demo account (demo@embedflow.dev) to this sample data.</p>
        </CardBody>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.some((t) => t.id === raw) ? raw : 'profile';
  if (!user) return null;

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, security, appearance, notifications and integrations." />
      <Tabs items={TABS} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} className="mb-5" />
      {tab === 'profile' && <ProfileSection user={user} />}
      {tab === 'account' && <AccountSection user={user} />}
      {tab === 'appearance' && <AppearanceSection user={user} />}
      {tab === 'notifications' && <NotificationsSection user={user} />}
      {tab === 'integrations' && <IntegrationsSection user={user} />}
      {tab === 'application' && <ApplicationSection user={user} />}
    </>
  );
}

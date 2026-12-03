import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage, fieldErrors } from '@/lib/api';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Checkbox, Field, Input } from '@/components/common/Form';
import { Notice } from '@/components/common/Notice';
import { AuthLayout } from './AuthLayout';

const RULES = [
  { id: 'len', label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: 'An uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'A lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { id: 'num', label: 'A number', test: (v: string) => /[0-9]/.test(v) },
];

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80, 'Name is too long'),
    email: z.email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain an uppercase letter')
      .regex(/[a-z]/, 'Password must contain a lowercase letter')
      .regex(/[0-9]/, 'Password must contain a number'),
    confirmPassword: z.string().min(1, 'Confirm your password'),
    includeDemoData: z.boolean(),
  })
  .refine((v) => v.password === v.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });
type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  useDocumentTitle('Create account');
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control, setError } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '', confirmPassword: '', includeDemoData: true },
  });
  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      await registerUser({ name: v.name, email: v.email, password: v.password, includeDemoData: v.includeDemoData });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const fields = fieldErrors(err);
      fields.forEach((f) => {
        if (f.path === 'name' || f.path === 'email' || f.path === 'password') setError(f.path, { message: f.message });
      });
      if (!fields.length) setServerError(errorMessage(err));
    }
  });

  return (
    <AuthLayout title="Create your account" subtitle="Set up an EmbedFlow workspace in under a minute.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && <Notice tone="warning">{serverError}</Notice>}
        <Field label="Full name" required error={formState.errors.name?.message}>
          {(a) => <Input {...a} {...register('name')} autoComplete="name" placeholder="Ada Lovelace" leftIcon={<User />} />}
        </Field>
        <Field label="Email address" required error={formState.errors.email?.message}>
          {(a) => <Input {...a} {...register('email')} type="email" autoComplete="email" placeholder="you@company.com" leftIcon={<Mail />} />}
        </Field>
        <Field label="Password" required error={formState.errors.password?.message}>
          {(a) => <Input {...a} {...register('password')} type="password" autoComplete="new-password" placeholder="Create a password" leftIcon={<Lock />} />}
        </Field>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1" aria-label="Password requirements">
          {RULES.map((r) => {
            const ok = r.test(password);
            return (
              <li key={r.id} className={cn('flex items-center gap-1.5 text-xs', ok ? 'text-success' : 'text-fg-subtle')}>
                {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                {r.label}
              </li>
            );
          })}
        </ul>
        <Field label="Confirm password" required error={formState.errors.confirmPassword?.message}>
          {(a) => <Input {...a} {...register('confirmPassword')} type="password" autoComplete="new-password" placeholder="Repeat your password" leftIcon={<Lock />} />}
        </Field>
        <Checkbox label="Add a demonstration workspace (sample projects, designs and builds)" {...register('includeDemoData')} />
        <Button type="submit" variant="primary" size="md" className="w-full" loading={formState.isSubmitting}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-fg-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

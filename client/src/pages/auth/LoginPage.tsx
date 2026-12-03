import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth, rememberedEmail } from '@/features/auth/context';
import { useToast } from '@/features/toast/context';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/common/Button';
import { Checkbox, Field, Input } from '@/components/common/Form';
import { Notice } from '@/components/common/Notice';
import { AuthLayout } from './AuthLayout';

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const saved = rememberedEmail();
  const { register, handleSubmit, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: saved, password: '', remember: !!saved } });

  const onSubmit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      await login(v.email, v.password, v.remember);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/dashboard', { replace: true });
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your EmbedFlow workspace.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && <Notice tone="warning">{serverError}</Notice>}
        <Field label="Email address" error={formState.errors.email?.message}>
          {(a) => <Input {...a} {...register('email')} type="email" autoComplete="email" placeholder="you@company.com" leftIcon={<Mail />} />}
        </Field>
        <Field label="Password" error={formState.errors.password?.message}>
          {(a) => (
            <div className="relative">
              <Input {...a} {...register('password')} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" leftIcon={<Lock />} className="pr-10" />
              <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          )}
        </Field>
        <div className="flex items-center justify-between">
          <Checkbox label="Remember me" {...register('remember')} />
          <button type="button" className="text-[13px] text-primary hover:underline" onClick={() => toast.info('Password reset', 'Email delivery is not configured yet. Ask an administrator to reset your password.')}>
            Forgot password?
          </button>
        </div>
        <Button type="submit" variant="primary" size="md" className="w-full" loading={formState.isSubmitting}>
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-fg-muted">
        New to EmbedFlow?{' '}
        <Link to="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
      {import.meta.env.DEV && (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-3 text-xs text-fg-subtle">
          <p className="font-medium text-fg-muted">Local demo account</p>
          <p className="mt-1">
            Run <code className="font-mono">npm run seed</code>, then sign in with <code className="font-mono">demo@embedflow.dev</code> / <code className="font-mono">Demo@12345</code>.
          </p>
        </div>
      )}
    </AuthLayout>
  );
}

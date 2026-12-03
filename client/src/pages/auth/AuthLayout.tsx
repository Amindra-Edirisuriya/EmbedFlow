import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';

const POINTS = ['KiCad design files with revision history and validation', 'Component library and per-project bills of materials', 'Firmware builds, test suites and CI/CD pipelines in one place'];

/** PCB-trace style backdrop drawn with SVG; purely decorative. */
function TraceArt() {
  return (
    <svg className="absolute inset-0 size-full opacity-[0.55]" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--ef-primary)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--ef-primary)" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#fade)" strokeWidth="1.5">
        <path d="M40 0v120l60 60h160l40 40v200" />
        <path d="M120 0v80l40 40h220l60 60v300l-40 40" />
        <path d="M600 160H460l-40 40v140l-60 60H220" />
        <path d="M0 520h140l50-50h120l40 40v290" />
        <path d="M600 600H480l-50 50v150" />
        <path d="M260 800V660l30-30h90" />
      </g>
      <g transform="translate(150 -190)">
      <g fill="var(--ef-primary)" fillOpacity="0.6">
        <circle cx="300" cy="420" r="4" />
        <circle cx="360" cy="400" r="4" />
        <circle cx="220" cy="400" r="4" />
        <circle cx="350" cy="510" r="4" />
        <circle cx="380" cy="630" r="4" />
      </g>
      <rect x="250" y="300" width="120" height="120" rx="6" fill="var(--ef-surface)" stroke="var(--ef-primary)" strokeOpacity="0.6" strokeWidth="1.5" />
      <g stroke="var(--ef-primary)" strokeOpacity="0.5" strokeWidth="2">
        {Array.from({ length: 6 }).map((_, i) => (
          <g key={i}>
            <path d={`M${265 + i * 18} 300v-14`} />
            <path d={`M${265 + i * 18} 420v14`} />
            <path d={`M250 ${315 + i * 18}h-14`} />
            <path d={`M370 ${315 + i * 18}h14`} />
          </g>
        ))}
      </g>
      <text x="310" y="365" textAnchor="middle" className="fill-fg-subtle" fontFamily="JetBrains Mono, monospace" fontSize="12">
        U1
      </text>
      </g>
    </svg>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="ef-grid-bg relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-10">
        <TraceArt />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-2xl leading-snug font-semibold tracking-tight">The engineering workspace for embedded teams.</h2>
          <p className="mt-2 text-sm text-fg-muted">Take an embedded product from schematic to deployed firmware without switching tools.</p>
          <ul className="mt-6 space-y-2.5">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[13px] text-fg-muted">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-fg-subtle">KiCad · PlatformIO · GitHub · Jenkins integrations are planned and shown as demo/simulated until connected.</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-[13px] text-fg-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

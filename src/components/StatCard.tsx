import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  accent?: 'cyan' | 'pink' | 'default';
}

export function StatCard({ label, value, hint, icon, accent = 'default' }: StatCardProps) {
  const accentRing =
    accent === 'cyan'
      ? 'border-[#25F4EE]/25'
      : accent === 'pink'
        ? 'border-[#FE2C55]/25'
        : '';

  return (
    <div className={`panel-card rounded-2xl p-4 sm:p-5 transition-colors ${accentRing}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
        <span>{label}</span>
        {icon && <span className="text-[var(--text-muted)]">{icon}</span>}
      </div>
      <div className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-1.5 text-xs text-[var(--text-muted)]">{hint}</div>}
    </div>
  );
}

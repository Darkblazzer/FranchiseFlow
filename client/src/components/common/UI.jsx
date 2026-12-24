import { AlertCircle, Inbox, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
      {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const StatCard = ({ title, value, subtitle, icon: Icon, trend, tone = 'indigo', onClick }) => {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    sky: 'bg-sky-50 text-sky-600',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div
      onClick={onClick}
      className={`card p-5 transition ${onClick ? 'cursor-pointer hover:border-indigo-200 hover:shadow-soft' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.indigo}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtitle || trend !== undefined) && (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          {trend !== undefined && (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                trend >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {trend >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {Math.abs(trend)}%
            </span>
          )}
          {subtitle && <span className="truncate">{subtitle}</span>}
        </div>
      )}
    </div>
  );
};

const BADGE_MAP = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  RECEIVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  PRESENT: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  ISSUED: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  RESOLVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  PARTIAL: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  PARTIALLY_RECEIVED: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  PARTIALLY_DISPATCHED: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  PARTIALLY_REFUNDED: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  LATE: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  HALF_DAY: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  DISPATCHED: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  PROCESSING: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  LEAVE: 'bg-violet-50 text-violet-700 ring-violet-200/80',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  SUSPENDED: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
  REFUNDED: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  OVERDUE: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  ABSENT: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  INACTIVE: 'bg-slate-100 text-slate-600 ring-slate-200',
  URGENT: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  HIGH: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  MEDIUM: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  LOW: 'bg-slate-100 text-slate-600 ring-slate-200',
  SALE: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  REFUND_ADJUSTMENT: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  OPEN: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  SENT: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
};

export const StatusBadge = ({ status, label }) => {
  const key = String(status || '').toUpperCase();
  const cls = BADGE_MAP[key] || 'bg-slate-100 text-slate-700 ring-slate-200';
  const text = label || key.replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cls}`}>
      {text}
    </span>
  );
};

export const EmptyState = ({ icon: Icon = Inbox, title = 'No records found', description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Icon className="h-6 w-6" />
    </div>
    <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-rose-900">
    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
    <div className="flex-1">
      <p className="text-sm font-semibold">Unable to load data</p>
      <p className="mt-0.5 text-sm text-rose-700">{message}</p>
    </div>
    {onRetry && (
      <button onClick={onRetry} className="btn-secondary !py-1.5 !text-xs">
        Retry
      </button>
    )}
  </div>
);

export const LoadingSkeleton = ({ rows = 5 }) => (
  <div className="card space-y-3 p-6">
    <div className="h-5 w-48 animate-pulse rounded-lg bg-slate-200" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
    ))}
  </div>
);

export const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card h-28 animate-pulse p-5">
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="mt-4 h-7 w-32 rounded bg-slate-200" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="card h-72 animate-pulse" />
      <div className="card h-72 animate-pulse" />
    </div>
  </div>
);

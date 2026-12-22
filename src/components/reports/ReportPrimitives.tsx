import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  XCircle
} from 'lucide-react';

/* --------------------------------------------------------------------------
   Dialog Accessibility Hook (Escape close + Focus Trap + Focus Restoration)
   -------------------------------------------------------------------------- */
export function useDialogA11y(isOpen: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into dialog on open
    const focusTimer = window.setTimeout(() => {
      const container = containerRef.current;
      if (!container) return;
      const focusable = container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        container.focus();
      }
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && containerRef.current) {
        const focusable = Array.from(
          containerRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  return containerRef;
}

/* --------------------------------------------------------------------------
   Section Header
   -------------------------------------------------------------------------- */
interface ReportSectionHeaderProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
}

export const ReportSectionHeader: React.FC<ReportSectionHeaderProps> = ({
  title,
  description,
  icon,
  rightSlot,
  className = ''
}) => (
  <div
    className={`px-4 py-3 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 ${className}`}
  >
    <div className="flex items-center gap-2.5 min-w-0">
      {icon && (
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--rpt-accent-soft)',
            color: 'var(--rpt-accent-ink)',
            border: '1px solid var(--rpt-accent-border)'
          }}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold text-slate-900 tracking-[-0.01em] leading-snug">
          {title}
        </h2>
        {description && (
          <p className="text-[11px] text-slate-500 leading-snug">{description}</p>
        )}
      </div>
    </div>
    {rightSlot && <div className="flex items-center gap-2 flex-wrap shrink-0">{rightSlot}</div>}
  </div>
);

/* --------------------------------------------------------------------------
   KPI Card (supports static or interactive drill-down mode)
   -------------------------------------------------------------------------- */
export type KpiTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const KPI_TONE_STYLES: Record<
  KpiTone,
  { iconBg: string; iconColor: string; iconBorder: string; valueColor: string; hoverBorder: string }
> = {
  neutral: {
    iconBg: 'bg-slate-100',
    iconColor: 'text-slate-600',
    iconBorder: 'border-slate-200/80',
    valueColor: 'text-slate-900',
    hoverBorder: 'hover:border-slate-300'
  },
  accent: {
    iconBg: 'bg-[var(--rpt-accent-soft)]',
    iconColor: 'text-[var(--rpt-accent-ink)]',
    iconBorder: 'border-[var(--rpt-accent-border)]',
    valueColor: 'text-slate-900',
    hoverBorder: 'hover:border-[var(--rpt-accent)]'
  },
  success: {
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-700',
    iconBorder: 'border-emerald-100',
    valueColor: 'text-emerald-800',
    hoverBorder: 'hover:border-emerald-300'
  },
  warning: {
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-700',
    iconBorder: 'border-amber-100',
    valueColor: 'text-amber-800',
    hoverBorder: 'hover:border-amber-300'
  },
  danger: {
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    iconBorder: 'border-rose-100',
    valueColor: 'text-rose-700',
    hoverBorder: 'hover:border-rose-300'
  }
};

interface ReportKpiCardProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
  sublabel?: React.ReactNode;
  footnote?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: KpiTone;
  onClick?: () => void;
  ariaLabel?: string;
}

export const ReportKpiCard: React.FC<ReportKpiCardProps> = ({
  label,
  value,
  unit,
  sublabel,
  footnote,
  icon,
  tone = 'neutral',
  onClick,
  ariaLabel
}) => {
  const styles = KPI_TONE_STYLES[tone];
  const baseClass = `rpt-card px-5 py-4 text-left flex flex-col justify-between transition-all ${
    onClick
      ? `cursor-pointer ${styles.hoverBorder} hover:shadow-md rpt-focus group`
      : ''
  }`;

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 leading-tight block">
            {label}
          </span>
          <div className={`text-[22px] sm:text-2xl font-bold tracking-tight rpt-num leading-tight mt-1.5 ${styles.valueColor}`}>
            {value}
            {unit && (
              <span className="text-xs font-medium text-slate-500 ml-1.5">{unit}</span>
            )}
          </div>
          {sublabel && <div className="mt-1.5 text-xs leading-snug">{sublabel}</div>}
        </div>

        {icon && (
          <span
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconBg} ${styles.iconColor} ${styles.iconBorder}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
      </div>

      {footnote && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 leading-snug">
          {footnote}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={ariaLabel} className={baseClass}>
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
};

/* --------------------------------------------------------------------------
   Snapshot Execution Status Badge (Color + Icon + Text)
   -------------------------------------------------------------------------- */
export const SnapshotStatusBadge: React.FC<{ estado: string }> = ({ estado }) => {
  if (estado === 'COMPLETADO') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 size={12} aria-hidden="true" className="shrink-0" />
        Completado
      </span>
    );
  }
  if (estado === 'PARCIAL') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        <AlertTriangle size={12} aria-hidden="true" className="shrink-0" />
        Parcial
      </span>
    );
  }
  if (estado === 'EN_PROCESO') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
        <Loader2 size={12} aria-hidden="true" className="animate-spin shrink-0" />
        En proceso
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
      <XCircle size={12} aria-hidden="true" className="shrink-0" />
      Fallido
    </span>
  );
};

/* --------------------------------------------------------------------------
   Error Banner with Optional Retry Action
   -------------------------------------------------------------------------- */
interface ReportErrorBannerProps {
  message: string;
  onRetry?: () => void;
  title?: string;
}

export const ReportErrorBanner: React.FC<ReportErrorBannerProps> = ({
  message,
  onRetry,
  title = 'No se pudieron cargar los datos'
}) => (
  <div
    role="alert"
    className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <AlertCircle size={16} className="text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-rose-900">{title}</p>
        <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-100/60 text-rose-800 text-xs font-semibold cursor-pointer transition-colors rpt-focus shrink-0"
      >
        <RefreshCw size={13} aria-hidden="true" />
        Reintentar
      </button>
    )}
  </div>
);

/* --------------------------------------------------------------------------
   Empty State with Optional Primary Action
   -------------------------------------------------------------------------- */
interface ReportEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}

export const ReportEmptyState: React.FC<ReportEmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  compact = false
}) => (
  <div className={`text-center mx-auto max-w-md ${compact ? 'py-8 px-4' : 'py-12 px-6'}`}>
    <div
      className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3"
      aria-hidden="true"
    >
      {icon || <Info size={20} />}
    </div>
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{description}</p>
    {action && <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">{action}</div>}
  </div>
);

/* --------------------------------------------------------------------------
   Skeleton Loaders (Zero CLS)
   -------------------------------------------------------------------------- */
export const ReportSkeletonKpis: React.FC<{ count?: number; columnsClass?: string }> = ({
  count = 4,
  columnsClass = 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
}) => (
  <div className={`grid ${columnsClass} gap-3.5`} aria-busy="true" aria-label="Cargando indicadores">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="rpt-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="rpt-skeleton h-3 w-24" />
          <div className="rpt-skeleton h-7 w-7 rounded-md" />
        </div>
        <div className="rpt-skeleton h-7 w-32" />
        <div className="rpt-skeleton h-3 w-40" />
      </div>
    ))}
  </div>
);

export const ReportSkeletonTableRows: React.FC<{ rows?: number; cols: number }> = ({
  rows = 5,
  cols
}) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={rIdx} aria-hidden="true">
        {Array.from({ length: cols }).map((__, cIdx) => (
          <td key={cIdx} className="py-3.5 px-3.5">
            <div
              className={`rpt-skeleton h-3.5 ${
                cIdx === 0 ? 'w-28' : cIdx === cols - 1 ? 'w-20 mx-auto' : 'w-16 ml-auto'
              }`}
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

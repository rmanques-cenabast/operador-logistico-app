import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  RefreshCw,
  ArrowDownToLine,
  ArrowLeftRight,
  Truck,
  CloudDownload,
  Camera,
  Server,
  Lock,
  Unlock,
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  WorkerCode,
  WorkerModule,
  WorkersDashboardResponse,
  WorkerStatusItem,
  workersService
} from '../../services/workersService';

type LogFilter = 'ALL' | 'INBOUND' | 'INVENTORY' | 'OUTBOUND_GROUP' | 'SNAPSHOT' | 'ERROR';

const SAP_INTERVAL_OPTIONS = [
  { value: 5, label: 'Cada 5 min' },
  { value: 10, label: 'Cada 10 min' },
  { value: 15, label: 'Cada 15 min' },
  { value: 30, label: 'Cada 30 min' },
  { value: 60, label: 'Cada 60 min' }
];

const SNAPSHOT_HOUR_OPTIONS = [
  { hour: 18, label: 'Diario 18:00 hrs' },
  { hour: 19, label: 'Diario 19:00 hrs' },
  { hour: 20, label: 'Diario 20:00 hrs' },
  { hour: 21, label: 'Diario 21:00 hrs' },
  { hour: 22, label: 'Diario 22:00 hrs' }
];

const WORKER_VISUAL: Record<
  WorkerCode,
  {
    icon: React.ReactNode;
    iconClasses: string;
    metricLabel: string;
    shortTitle: string;
    shortDesc: string;
  }
> = {
  INBOUND: {
    icon: <ArrowDownToLine size={16} aria-hidden="true" />,
    iconClasses: 'bg-blue-50 text-blue-700 border-blue-100',
    metricLabel: 'En cola',
    shortTitle: 'Recepciones (Mov. 101)',
    shortDesc: 'Envía recepciones confirmadas a SAP'
  },
  INVENTORY: {
    icon: <ArrowLeftRight size={16} aria-hidden="true" />,
    iconClasses: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    metricLabel: 'En cola',
    shortTitle: 'Ajustes y traspasos',
    shortDesc: 'Contabiliza traspasos, calidad y bajas'
  },
  OUTBOUND_SYNC: {
    icon: <CloudDownload size={16} aria-hidden="true" />,
    iconClasses: 'bg-sky-50 text-sky-700 border-sky-100',
    metricLabel: 'Por pickear',
    shortTitle: 'Descarga desde SAP',
    shortDesc: 'Trae entregas nuevas FP e INT automáticamente'
  },
  OUTBOUND: {
    icon: <Truck size={16} aria-hidden="true" />,
    iconClasses: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    metricLabel: 'Cola PGI',
    shortTitle: 'Despacho (PGI 601)',
    shortDesc: 'Contabiliza entregas con picking listo'
  },
  SNAPSHOT: {
    icon: <Camera size={16} aria-hidden="true" />,
    iconClasses: 'bg-purple-50 text-purple-700 border-purple-100',
    metricLabel: 'Cobertura',
    shortTitle: 'Cierre diario y conciliación',
    shortDesc: 'Captura stock de 30 almacenes FP/INT'
  }
};

function resolveWorkerModule(w: WorkerStatusItem): WorkerModule {
  if (w.module) return w.module;
  if (w.code === 'INBOUND') return 'INBOUND';
  if (w.code === 'INVENTORY') return 'INVENTORY';
  if (w.code === 'OUTBOUND_SYNC' || w.code === 'OUTBOUND') return 'OUTBOUND';
  return 'REPORTS';
}

function formatTimeShort(isoOrLabel: string | null): string {
  if (!isoOrLabel) return 'Sin corridas';
  if (!isoOrLabel.includes('T')) return isoOrLabel;
  const d = new Date(isoOrLabel);
  if (Number.isNaN(d.getTime())) return isoOrLabel;
  return d.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
}

function formatNextRun(isoOrLabel: string | null, enabled: boolean): string {
  if (!enabled || !isoOrLabel) return 'Pausado';
  if (!isoOrLabel.includes('T')) return isoOrLabel;
  const d = new Date(isoOrLabel);
  if (Number.isNaN(d.getTime())) return isoOrLabel;
  return d.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function formatLogTimestamp(isoOrLabel: string | null): string {
  if (!isoOrLabel) return '—';
  if (!isoOrLabel.includes('T')) return isoOrLabel;
  const d = new Date(isoOrLabel);
  if (Number.isNaN(d.getTime())) return isoOrLabel;
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const time = d.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  if (isToday) return time;

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}-${month} ${time}`;
}

function formatDuration(ms: number | null): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export const WorkersSyncPanel: React.FC = () => {
  const [dashboard, setDashboard] = useState<WorkersDashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyCodes, setBusyCodes] = useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = useState<'toggleAll' | 'runQueues' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilter>('ALL');
  const [logPage, setLogPage] = useState<number>(1);
  const [logPageSize, setLogPageSize] = useState<number>(5);

  const fetchStatus = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const data = await workersService.getStatus();
      setDashboard(data);
      setError(null);
    } catch (err: any) {
      if (!silent) {
        setError(err?.message || 'No se pudo obtener el estado de los workers.');
      }
    } finally {
      setLoading(false);
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus(false);
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        fetchStatus(true);
      }
    }, 15000);
    return () => window.clearInterval(interval);
  }, [fetchStatus]);

  const setWorkerBusy = (code: string, isBusy: boolean) => {
    setBusyCodes((prev) => ({ ...prev, [code]: isBusy }));
  };

  const handleToggleWorker = async (worker: WorkerStatusItem) => {
    setWorkerBusy(worker.code, true);
    setFeedback(null);
    try {
      const updated = await workersService.updateWorker(worker.code, { enabled: !worker.enabled });
      setDashboard(updated);
      setFeedback({
        type: 'success',
        text: `${worker.name} ${!worker.enabled ? 'reanudado' : 'pausado'} correctamente.`
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo actualizar el estado del worker.' });
    } finally {
      setWorkerBusy(worker.code, false);
    }
  };

  const handleChangeInterval = async (worker: WorkerStatusItem, rawValue: string) => {
    setWorkerBusy(worker.code, true);
    setFeedback(null);
    try {
      const payload =
        worker.code === 'SNAPSHOT'
          ? { scheduleHour: Number(rawValue), scheduleMinute: 0 }
          : { intervalMinutes: Number(rawValue) };
      const updated = await workersService.updateWorker(worker.code, payload);
      setDashboard(updated);
      setFeedback({
        type: 'success',
        text:
          worker.code === 'SNAPSHOT'
            ? `Horario de cierre diario actualizado a las ${String(rawValue).padStart(2, '0')}:00 hrs.`
            : `Frecuencia de ${worker.name} actualizada a cada ${rawValue} minutos.`
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo actualizar la frecuencia.' });
    } finally {
      setWorkerBusy(worker.code, false);
    }
  };

  const handleRunNow = async (worker: WorkerStatusItem) => {
    setWorkerBusy(worker.code, true);
    setFeedback(null);
    try {
      const { result, data } = await workersService.runWorkerNow(worker.code);
      setDashboard(data);
      setFeedback({
        type: result.status === 'ERROR' ? 'error' : 'success',
        text: `${worker.name}: ${result.detail}`
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error al ejecutar barrido manual.' });
    } finally {
      setWorkerBusy(worker.code, false);
    }
  };

  const handleToggleAll = async () => {
    if (!dashboard) return;
    const anyEnabled = dashboard.workers.some((w) => w.enabled);
    setBulkBusy('toggleAll');
    setFeedback(null);
    try {
      const updated = await workersService.toggleAll(!anyEnabled);
      setDashboard(updated);
      setFeedback({
        type: 'success',
        text: anyEnabled
          ? 'Todos los workers fueron pausados correctamente.'
          : 'Todos los workers fueron reanudados correctamente.'
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo cambiar el estado global.' });
    } finally {
      setBulkBusy(null);
    }
  };

  const handleRunQueuesNow = async () => {
    setBulkBusy('runQueues');
    setFeedback(null);
    try {
      const updated = await workersService.runQueuesNow();
      setDashboard(updated);
      setFeedback({
        type: 'success',
        text: 'Barrido inmediato de colas SAP (Entradas, Ajustes y Salidas) completado.'
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error al ejecutar barrido de colas.' });
    } finally {
      setBulkBusy(null);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando panel de sincronización">
        <div className="stg-skeleton h-12 w-full rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex justify-between">
                <div className="stg-skeleton h-5 w-48" />
                <div className="stg-skeleton h-6 w-11 rounded-full" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="stg-skeleton h-12 w-full" />
                <div className="stg-skeleton h-12 w-full" />
                <div className="stg-skeleton h-12 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div role="alert" className="bg-white rounded-xl border border-rose-200 p-6 flex flex-col items-center text-center gap-3">
        <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
          <AlertCircle size={20} aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">No se pudo cargar el monitor de workers</h3>
          <p className="text-xs text-slate-500 mt-1">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => fetchStatus(false)}
          className="stg-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw size={13} aria-hidden="true" />
          Reintentar
        </button>
      </div>
    );
  }

  if (!dashboard) return null;

  const { serverInfo, workers, logs } = dashboard;
  const enabledCount = workers.filter((w) => w.enabled).length;
  const anyEnabled = enabledCount > 0;

  const filteredLogs = logs.filter((l) => {
    if (logFilter === 'ALL') return true;
    if (logFilter === 'ERROR') return l.status === 'ERROR';
    if (logFilter === 'OUTBOUND_GROUP') {
      return l.workerCode === 'OUTBOUND' || l.workerCode === 'OUTBOUND_SYNC';
    }
    return l.workerCode === logFilter;
  });

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / logPageSize));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const logStartIdx = (safeLogPage - 1) * logPageSize;
  const paginatedLogs = filteredLogs.slice(logStartIdx, logStartIdx + logPageSize);
  const showingFrom = filteredLogs.length === 0 ? 0 : logStartIdx + 1;
  const showingTo = Math.min(filteredLogs.length, logStartIdx + logPageSize);

  const inboundWorkers = workers.filter((w) => resolveWorkerModule(w) === 'INBOUND');
  const inventoryWorkers = workers.filter((w) => resolveWorkerModule(w) === 'INVENTORY');
  const outboundWorkers = workers.filter((w) => resolveWorkerModule(w) === 'OUTBOUND');
  const reportWorkers = workers.filter((w) => resolveWorkerModule(w) === 'REPORTS');

  const totalPendingAll = workers.reduce((acc, w) => acc + (w.pending || 0), 0);
  const totalErrorsAll = workers.reduce((acc, w) => acc + (w.errors || 0), 0);

  const renderCompactCard = (w: WorkerStatusItem) => {
    const vis = WORKER_VISUAL[w.code] || WORKER_VISUAL.INBOUND;
    const isBusy = Boolean(busyCodes[w.code]) || bulkBusy !== null;
    const isRunning = w.running;

    const queueValue =
      w.code === 'SNAPSHOT' || w.code === 'OUTBOUND_SYNC'
        ? w.coverageLabel || (w.code === 'SNAPSHOT' ? 'Sin cierres' : '0 activas')
        : w.pending > 0 || w.errors > 0
        ? `${w.pending} pend.${w.errors > 0 ? ` · ${w.errors} err.` : ''}`
        : 'Al día';

    const queueColorClass =
      w.code === 'OUTBOUND_SYNC'
        ? 'text-sky-700'
        : w.errors > 0
        ? 'text-rose-700'
        : w.pending > 0
        ? 'text-amber-700'
        : 'text-emerald-700';

    return (
      <article
        key={w.code}
        title={`${w.techName} (${w.cronExpression})`}
        className={`rounded-xl border shadow-sm flex flex-col justify-between overflow-hidden transition-all ${
          w.enabled
            ? 'bg-white border-slate-200/90 hover:border-slate-300'
            : 'bg-slate-50/75 border-dashed border-slate-300'
        }`}
      >
        {/* Cabecera compacta */}
        <div className="px-3.5 pt-3 pb-2.5 flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                w.enabled ? vis.iconClasses : 'bg-slate-100 text-slate-400 border-slate-200'
              }`}
            >
              {vis.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4
                  className={`text-[13px] font-bold leading-snug ${
                    w.enabled ? 'text-slate-900' : 'text-slate-500'
                  }`}
                >
                  {vis.shortTitle}
                </h4>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug truncate mt-0.5">
                {vis.shortDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={w.enabled}
            aria-label={`${w.enabled ? 'Pausar' : 'Activar'} ${vis.shortTitle}`}
            disabled={isBusy}
            onClick={() => handleToggleWorker(w)}
            className={`stg-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-50 mt-0.5 ${
              w.enabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform ${
                w.enabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Franja única compacta de 3 datos con divisores */}
        <div className="px-3.5 pb-2.5">
          <div className="rounded-lg bg-slate-50/90 border border-slate-100 grid grid-cols-3 divide-x divide-slate-200/70 py-1.5">
            <div className="px-2 min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.04em] text-slate-400 block">
                Última
              </span>
              <span className="text-[11.5px] font-semibold text-slate-800 stg-mono block truncate mt-0.5">
                {w.lastRunAt ? formatTimeShort(w.lastRunAt) : '—'}
              </span>
            </div>

            <div className="px-2 min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.04em] text-slate-400 block">
                Próxima
              </span>
              <span
                className={`text-[11.5px] font-semibold stg-mono block truncate mt-0.5 ${
                  w.enabled ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {formatNextRun(w.nextRun, w.enabled)}
              </span>
            </div>

            <div className="px-2 min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.04em] text-slate-400 block">
                {vis.metricLabel}
              </span>
              <span className={`text-[11.5px] font-semibold stg-num block truncate mt-0.5 ${queueColorClass}`}>
                {queueValue}
              </span>
            </div>
          </div>
        </div>

        {/* Pie compacto: estado animado + frecuencia + ejecutar */}
        <div className="px-3.5 py-2 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isRunning ? (
              <span
                key="running"
                className="stg-status-pill inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap"
              >
                <Loader2 size={11} className="animate-spin shrink-0" aria-hidden="true" />
                Corriendo
              </span>
            ) : !w.enabled ? (
              <span
                key="paused"
                className="stg-status-pill inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/90 whitespace-nowrap"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="stg-pause-icon shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="8" cy="8" r="7.5" fill="#d97706" />
                  <rect x="5.2" y="4.8" width="2" height="6.4" rx="0.8" fill="#ffffff" />
                  <rect x="8.8" y="4.8" width="2" height="6.4" rx="0.8" fill="#ffffff" />
                </svg>
                Pausado
              </span>
            ) : w.errors > 0 ? (
              <span
                key="active-err"
                className="stg-status-pill inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"
              >
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="stg-live-ring absolute inline-flex h-full w-full rounded-full bg-rose-400" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                </span>
                Activo
              </span>
            ) : (
              <span
                key="active"
                className="stg-status-pill inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
              >
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="stg-live-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                Activo
              </span>
            )}

            {w.code === 'SNAPSHOT' ? (
              <select
                aria-label="Horario diario de cierre"
                value={w.scheduleHour ?? 19}
                disabled={isBusy}
                onChange={(e) => handleChangeInterval(w, e.target.value)}
                className="stg-focus h-7 pl-1.5 pr-1 rounded-md border border-slate-200/90 bg-white text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {SNAPSHOT_HOUR_OPTIONS.map((opt) => (
                  <option key={opt.hour} value={opt.hour}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                aria-label={`Frecuencia de ${vis.shortTitle}`}
                value={w.intervalMinutes ?? 10}
                disabled={isBusy}
                onChange={(e) => handleChangeInterval(w, e.target.value)}
                className="stg-focus h-7 pl-1.5 pr-1 rounded-md border border-slate-200/90 bg-white text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {SAP_INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            disabled={isBusy || isRunning}
            aria-busy={isBusy || isRunning}
            onClick={() => handleRunNow(w)}
            className="stg-focus inline-flex items-center gap-1 px-2.5 h-7 rounded-md bg-white border border-slate-200 hover:bg-slate-100 hover:border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {isBusy || isRunning ? (
              <Loader2 size={11} className="animate-spin" aria-hidden="true" />
            ) : (
              <Play size={11} aria-hidden="true" />
            )}
            Ejecutar
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra compacta de telemetría + acciones globales */}
      <div
        className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
          enabledCount === 0
            ? 'bg-amber-50/90 border-amber-200 text-amber-950'
            : 'bg-white border-slate-200/90 shadow-sm text-slate-700'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <span
              className={`w-2 h-2 rounded-full ${enabledCount === 0 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              aria-hidden="true"
            />
            {enabledCount === 0
              ? 'Workers pausados'
              : `${enabledCount}/${workers.length} activos`}
          </span>

          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">|</span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-700 stg-mono text-[11px] font-medium">
            <Server size={11} className="text-slate-400" aria-hidden="true" />
            {serverInfo.hostname}:{serverInfo.port}
          </span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-700 text-[11px] font-semibold">
            {serverInfo.lockOwner ? (
              <>
                <Lock size={11} className="text-amber-600" aria-hidden="true" />
                Lock: {serverInfo.lockOwner}
              </>
            ) : (
              <>
                <Unlock size={11} className="text-emerald-600" aria-hidden="true" />
                Lock libre
              </>
            )}
          </span>

          <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600 text-[11px] font-medium"
            title={
              serverInfo.persistenceMode === 'SQL'
                ? 'Cambios persistidos en dbo.SYS_Worker_Config'
                : 'Ejecuta create_sys_worker_config.sql para persistir entre reinicios'
            }
          >
            <Database size={11} className="text-slate-400" aria-hidden="true" />
            {serverInfo.persistenceMode === 'SQL' ? 'SQL Server' : 'En memoria'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchStatus(false)}
            disabled={refreshing}
            className="stg-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-55 transition-colors"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            Actualizar
          </button>

          <button
            type="button"
            onClick={handleToggleAll}
            disabled={bulkBusy !== null}
            aria-busy={bulkBusy === 'toggleAll'}
            className={`stg-focus inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-55 transition-colors ${
              anyEnabled
                ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100/70'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70'
            }`}
          >
            {bulkBusy === 'toggleAll' ? (
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
            ) : anyEnabled ? (
              <Pause size={12} aria-hidden="true" />
            ) : (
              <Play size={12} aria-hidden="true" />
            )}
            {anyEnabled ? 'Pausar todos' : 'Reanudar todos'}
          </button>

          <button
            type="button"
            onClick={handleRunQueuesNow}
            disabled={bulkBusy !== null}
            aria-busy={bulkBusy === 'runQueues'}
            className="stg-btn-primary stg-focus inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-55 shadow-sm"
          >
            {bulkBusy === 'runQueues' ? (
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
            ) : (
              <Play size={12} aria-hidden="true" />
            )}
            {bulkBusy === 'runQueues' ? 'Barriendo...' : 'Barrer colas ahora'}
          </button>
        </div>
      </div>

      {/* Feedback de acciones */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === 'error' ? (
              <AlertCircle size={15} className="text-rose-600 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar aviso"
            className="stg-focus p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {!serverInfo.enableWorkersEnv && (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-2 text-xs text-slate-700 flex items-center gap-2">
          <AlertCircle size={14} className="text-slate-500 shrink-0" aria-hidden="true" />
          <span>
            Instancia con <strong className="stg-mono">ENABLE_WORKERS=false</strong> en <strong className="stg-mono">.env</strong> (crons bloqueados localmente; ejecución manual disponible).
          </span>
        </div>
      )}

      {/* Cards compactas agrupadas por módulo (2 filas equilibradas de 3 columnas en escritorio) */}
      <div className="space-y-4">
        {/* Fila 1: Inbound (4 cols) + Inventario (4 cols) + Reportes (4 cols) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
          <section className="xl:col-span-4 space-y-2">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                Entradas (Inbound)
              </h3>
              <span className="flex-1 h-px bg-slate-200/80" aria-hidden="true" />
            </div>
            {inboundWorkers.map(renderCompactCard)}
          </section>

          <section className="xl:col-span-4 space-y-2">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                Ajustes de Inventario
              </h3>
              <span className="flex-1 h-px bg-slate-200/80" aria-hidden="true" />
            </div>
            {inventoryWorkers.map(renderCompactCard)}
          </section>

          <section className="md:col-span-2 xl:col-span-4 space-y-2">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                Reportes y Cierre Diario
              </h3>
              <span className="flex-1 h-px bg-slate-200/80" aria-hidden="true" />
            </div>
            {reportWorkers.map(renderCompactCard)}
          </section>
        </div>

        {/* Fila 2: Salidas Outbound (8 cols = 2 cards iguales) + Resumen rápido de colas (4 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <section className="xl:col-span-8 space-y-2">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                Salidas (Outbound)
              </h3>
              <span className="text-[10.5px] font-medium text-slate-400">
                Descarga automática + Despacho PGI 601
              </span>
              <span className="flex-1 h-px bg-slate-200/80" aria-hidden="true" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {outboundWorkers.map(renderCompactCard)}
            </div>
          </section>

          <section className="xl:col-span-4 space-y-2 flex flex-col">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                Salud de colas SAP
              </h3>
              <span className="flex-1 h-px bg-slate-200/80" aria-hidden="true" />
            </div>

            <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-3.5 flex-1 flex flex-col justify-between gap-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-500 block">
                    Pendientes
                  </span>
                  <span
                    className={`text-lg font-bold stg-num leading-tight mt-0.5 block ${
                      totalPendingAll > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {totalPendingAll}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLogFilter(totalErrorsAll > 0 ? 'ERROR' : 'ALL');
                    setLogPage(1);
                  }}
                  className="stg-focus text-left rounded-lg bg-slate-50 hover:bg-rose-50/60 border border-slate-100 hover:border-rose-200 px-3 py-2 transition-colors cursor-pointer"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-500 block">
                    Con error SAP
                  </span>
                  <span
                    className={`text-lg font-bold stg-num leading-tight mt-0.5 block ${
                      totalErrorsAll > 0 ? 'text-rose-700' : 'text-slate-700'
                    }`}
                  >
                    {totalErrorsAll}
                  </span>
                </button>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1.5 border-t border-slate-100">
                <span>Refresco automático cada 15s</span>
                <span className="stg-mono font-semibold text-slate-700">
                  {serverInfo.persistenceMode === 'SQL' ? 'BD Sync' : 'Local'}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bitácora reciente */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-bold text-slate-900">Últimas ejecuciones y eventos</h3>
            <p className="text-[11px] text-slate-500">
              Historial en vivo de barridos de workers y eventos recientes registrados en SAP.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtrar ejecuciones por worker"
            className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 flex-wrap"
          >
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'INBOUND', label: 'Entradas' },
                { id: 'INVENTORY', label: 'Ajustes' },
                { id: 'OUTBOUND_GROUP', label: 'Salidas' },
                { id: 'SNAPSHOT', label: 'Cierre' },
                { id: 'ERROR', label: 'Solo errores' }
              ] as Array<{ id: LogFilter; label: string }>
            ).map((f) => {
              const active = logFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setLogFilter(f.id);
                    setLogPage(1);
                  }}
                  className={`stg-focus px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="stg-table text-xs">
            <thead>
              <tr>
                <th className="py-2.5 px-4 text-left">Fecha / Hora</th>
                <th className="py-2.5 px-3.5 text-left">Worker</th>
                <th className="py-2.5 px-3.5 text-left">Origen</th>
                <th className="py-2.5 px-3.5 text-right">Duración</th>
                <th className="py-2.5 px-3.5 text-left">Estado</th>
                <th className="py-2.5 px-4 text-left">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-xs text-slate-500">
                    Sin ejecuciones registradas para este filtro.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 stg-mono font-semibold text-slate-700 whitespace-nowrap">
                      {formatLogTimestamp(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      {entry.workerLabel}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200/80">
                        {entry.origin}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right stg-mono text-slate-500 whitespace-nowrap">
                      {formatDuration(entry.durationMs)}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      {entry.status === 'OK' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          OK
                        </span>
                      ) : entry.status === 'ERROR' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Error SAP
                        </span>
                      ) : entry.status === 'CONFIG' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Config
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          Omitido
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-xl leading-relaxed">
                      {entry.detail}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Barra de paginación */}
        {filteredLogs.length > 0 && (
          <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="stg-num">
                Mostrando <strong className="text-slate-900">{showingFrom}–{showingTo}</strong> de{' '}
                <strong className="text-slate-900">{filteredLogs.length}</strong> eventos
              </span>
              <div className="inline-flex items-center gap-1.5">
                <label htmlFor="stg-log-page-size" className="text-slate-500">
                  Por página
                </label>
                <select
                  id="stg-log-page-size"
                  value={logPageSize}
                  onChange={(e) => {
                    setLogPageSize(Number(e.target.value));
                    setLogPage(1);
                  }}
                  className="stg-focus h-7 px-2 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer stg-num"
                >
                  {[5, 8, 15, 25].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeLogPage <= 1}
                onClick={() => setLogPage(Math.max(1, safeLogPage - 1))}
                className="stg-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={14} aria-hidden="true" />
                Anterior
              </button>

              <span className="px-2 text-xs text-slate-600 stg-num">
                Página <strong className="text-slate-900">{safeLogPage}</strong> de{' '}
                <strong className="text-slate-900">{totalLogPages}</strong>
              </span>

              <button
                type="button"
                disabled={safeLogPage >= totalLogPages}
                onClick={() => setLogPage(Math.min(totalLogPages, safeLogPage + 1))}
                className="stg-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                Siguiente
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

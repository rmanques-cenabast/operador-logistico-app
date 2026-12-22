import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../contexts/AuthContext';
import {
  Download,
  Camera,
  Loader2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  ShieldCheck
} from 'lucide-react';
import { LineaNegocio, OverviewResponse, reportsService } from '../services/reportsService';
import { OverviewTab } from '../components/reports/OverviewTab';
import { ReconciliationTab } from '../components/reports/ReconciliationTab';
import { OperationsTab } from '../components/reports/OperationsTab';
import { SnapshotsTab } from '../components/reports/SnapshotsTab';
import { TraceDetailModal } from '../components/reports/TraceDetailModal';
import { formatShortDate } from '../components/reports/reportBadges';
import { useDialogA11y } from '../components/reports/ReportPrimitives';
import { formatDbTime } from '../utils/dateFormat';
import '../components/reports/reports.css';

export type ReportView = 'overview' | 'reconciliation' | 'operations' | 'snapshots';

interface ReportsProps {
  activeView?: ReportView;
}

const VIEW_META: Record<
  ReportView,
  {
    title: string;
    subtitle: string;
    showSnapshotControls: boolean;
  }
> = {
  overview: {
    title: 'Resumen ejecutivo de bodega',
    subtitle: 'Estado general del inventario al cierre, alertas prioritarias y evolución histórica.',
    showSnapshotControls: true
  },
  reconciliation: {
    title: 'Conciliación de stock',
    subtitle: 'Control diario de variaciones por material entre el saldo teórico de bodega y el real en SAP.',
    showSnapshotControls: true
  },
  operations: {
    title: 'Operación diaria de bodega',
    subtitle: 'Flujo operativo de entradas, salidas, movimientos internos y estado de integración con SAP.',
    showSnapshotControls: false
  },
  snapshots: {
    title: 'Cierres diarios e histórico',
    subtitle: 'Registro histórico de cierres diarios, captura manual de contingencia y comparador entre fechas.',
    showSnapshotControls: true
  }
};

const Reports: React.FC<ReportsProps> = ({ activeView = 'overview' }) => {
  const { lineaNegocio, lineaNegocioLabel } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const meta = VIEW_META[activeView];

  const urlFecha = searchParams.get('fecha') || '';
  const urlSnapshotId = searchParams.get('idSnapshot') ? Number(searchParams.get('idSnapshot')) : undefined;
  const urlClasificacion = searchParams.get('clasificacion') || 'TODOS';

  const [selectedFecha, setSelectedFecha] = useState<string>(urlFecha);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<number | undefined>(urlSnapshotId);
  const [trendDays, setTrendDays] = useState<number>(30);

  const [overviewData, setOverviewData] = useState<OverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState<boolean>(false);
  const [confirmCaptureTarget, setConfirmCaptureTarget] = useState<LineaNegocio | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Estado del panel lateral de trazabilidad ("¿Por qué cambió?")
  const [traceTarget, setTraceTarget] = useState<{ almacen: string; material: string } | null>(null);

  const closeConfirmModal = useCallback(() => setConfirmCaptureTarget(null), []);
  const confirmDialogRef = useDialogA11y(Boolean(confirmCaptureTarget), closeConfirmModal);

  useEffect(() => {
    if (urlFecha) setSelectedFecha(urlFecha);
    setSelectedSnapshotId(urlSnapshotId);
  }, [urlFecha, urlSnapshotId]);

  useEffect(() => {
    setSelectedFecha('');
    setSelectedSnapshotId(undefined);
    setBanner(null);
    setOverviewError(null);
  }, [lineaNegocio]);

  const loadOverview = useCallback(async () => {
    if (!meta.showSnapshotControls) return;
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const res = await reportsService.getOverview({
        linea: lineaNegocio,
        fecha: selectedFecha || undefined,
        idSnapshot: selectedSnapshotId,
        days: trendDays
      });
      setOverviewData(res);
      if (!selectedFecha && res.snapshot?.fechaCorte) {
        setSelectedFecha(res.snapshot.fechaCorte);
      }
    } catch (err: any) {
      const msg = err?.message || 'Error al cargar información de cierres.';
      setOverviewError(msg);
      if (activeView !== 'overview') {
        setBanner({ type: 'error', text: msg });
      }
    } finally {
      setLoadingOverview(false);
    }
  }, [lineaNegocio, selectedFecha, selectedSnapshotId, trendDays, meta.showSnapshotControls, activeView]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, refreshTrigger]);

  const handleRequestSnapshot = (target: LineaNegocio) => {
    if (capturing) return;
    setConfirmCaptureTarget(target);
  };

  const handleConfirmRunSnapshot = async () => {
    const target = confirmCaptureTarget;
    if (!target) return;
    setConfirmCaptureTarget(null);

    setCapturing(true);
    setBanner(null);
    try {
      const res = await reportsService.runSnapshot({ linea: target });
      const primary = Array.isArray(res) ? res.find((r: any) => r.lineaNegocio === lineaNegocio) || res[0] : res;
      const newFecha = primary?.fechaCorte || '';
      if (primary?.estado !== 'FALLIDO') {
        setSelectedFecha(newFecha);
        setSelectedSnapshotId(undefined);
      }
      setRefreshTrigger((n) => n + 1);
      if (primary?.estado === 'FALLIDO') {
        setBanner({
          type: 'error',
          text:
            primary?.observaciones ||
            `La captura de ${target} falló (0/${primary?.almacenesEsperados ?? 15} almacenes).`
        });
      } else {
        setBanner({
          type: 'success',
          text: `Cierre capturado correctamente (${primary?.estado || 'COMPLETADO'}): ${(
            primary?.totalMateriales ?? 0
          ).toLocaleString('es-CL')} materiales y ${(primary?.totalLotes ?? 0).toLocaleString('es-CL')} lotes.`
        });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error al ejecutar captura manual de cierre.' });
    } finally {
      setCapturing(false);
    }
  };

  const handleDownloadExcel = async (fechaOverride?: string, idSnapOverride?: number) => {
    setExporting(true);
    setBanner(null);
    try {
      await reportsService.downloadDailyExcel({
        linea: lineaNegocio,
        fecha: fechaOverride ?? (selectedFecha || undefined),
        idSnapshot: idSnapOverride ?? selectedSnapshotId
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'No se pudo generar el Informe Diario Excel.' });
    } finally {
      setExporting(false);
    }
  };

  const handleJumpToReconciliation = (clasificacion: string = 'TODOS') => {
    const qs = new URLSearchParams();
    if (clasificacion && clasificacion !== 'TODOS') qs.set('clasificacion', clasificacion);
    if (selectedFecha) qs.set('fecha', selectedFecha);
    if (selectedSnapshotId) qs.set('idSnapshot', String(selectedSnapshotId));
    navigate(`/reportes/conciliacion${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  const handleSelectSnapshotFromHistory = (fechaCorte: string, idSnapshot: number) => {
    const qs = new URLSearchParams({ fecha: fechaCorte, idSnapshot: String(idSnapshot) });
    navigate(`/reportes?${qs.toString()}`);
  };

  const handleChangeDateSelector = (val: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (val.startsWith('SNAP_')) {
      const id = Number(val.replace('SNAP_', ''));
      setSelectedSnapshotId(id);
      nextParams.set('idSnapshot', String(id));
    } else {
      setSelectedSnapshotId(undefined);
      setSelectedFecha(val);
      nextParams.delete('idSnapshot');
      if (val) nextParams.set('fecha', val);
      else nextParams.delete('fecha');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const availableDates = overviewData?.availableDates || [];
  const activeSnap = overviewData?.snapshot;

  return (
    <>
      <Header showSearch={false} />
      <main className="page-content reports-workspace" data-linea={lineaNegocio}>
        <div className="w-full space-y-5">
          {/* Cabecera limpia directa sobre el fondo gris, igual al resto del sistema */}
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[22px] font-bold text-slate-900 tracking-[-0.02em] leading-tight">
                {meta.title}
              </h1>
              <p className="text-[13px] text-slate-500 mt-1 leading-snug">{meta.subtitle}</p>
            </div>

            {meta.showSnapshotControls && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="inline-flex items-center gap-2 h-9 pl-3 pr-2 rounded-lg bg-white border border-slate-200 shadow-sm transition-colors focus-within:border-[var(--rpt-accent)] focus-within:ring-2 focus-within:ring-blue-500/15">
                  <Calendar size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                  <label htmlFor="rpt-cierre-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                    Cierre
                  </label>
                  <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
                  <select
                    id="rpt-cierre-select"
                    value={selectedSnapshotId ? `SNAP_${selectedSnapshotId}` : selectedFecha}
                    onChange={(e) => handleChangeDateSelector(e.target.value)}
                    disabled={availableDates.length === 0}
                    className="bg-transparent text-xs font-semibold text-slate-800 rpt-num outline-none cursor-pointer disabled:cursor-not-allowed pr-1"
                  >
                    {availableDates.length === 0 ? (
                      <option value="">Sin cierres aún</option>
                    ) : (
                      <>
                        {selectedSnapshotId && activeSnap && !activeSnap.esOficial && (
                          <option value={`SNAP_${activeSnap.idSnapshot}`}>
                            {formatShortDate(activeSnap.fechaCorte)} · v{activeSnap.versionDia} histórica
                          </option>
                        )}
                        {availableDates.map((d) => (
                          <option key={d.idSnapshot} value={d.fechaCorte}>
                            {formatShortDate(d.fechaCorte)} · {formatDbTime(d.fechaFin) || `v${d.versionDia}`} Oficial
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={capturing}
                  aria-busy={capturing}
                  onClick={() => handleRequestSnapshot(lineaNegocio)}
                  className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {capturing ? (
                    <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Camera size={14} className="shrink-0 text-slate-500" aria-hidden="true" />
                  )}
                  {capturing ? 'Capturando...' : 'Capturar cierre'}
                </button>

                <button
                  type="button"
                  disabled={exporting || !activeSnap}
                  aria-busy={exporting}
                  onClick={() => handleDownloadExcel()}
                  className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {exporting ? (
                    <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Download size={14} className="shrink-0" aria-hidden="true" />
                  )}
                  {exporting ? 'Generando...' : 'Exportar Excel'}
                </button>
              </div>
            )}
          </header>

          {/* Banner de notificación */}
          {banner && (
            <div
              role={banner.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`rpt-animate-fade px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {banner.type === 'success' ? (
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle size={16} className="text-rose-700 shrink-0" aria-hidden="true" />
                )}
                <span className="leading-relaxed">{banner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Cerrar notificación"
                className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer rpt-focus shrink-0"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Vista dedicada según menú lateral */}
          {activeView === 'overview' && (
            <OverviewTab
              data={overviewData}
              loading={loadingOverview}
              error={overviewError}
              onRetry={loadOverview}
              linea={lineaNegocio}
              trendDays={trendDays}
              onChangeTrendDays={setTrendDays}
              onJumpToReconciliation={handleJumpToReconciliation}
              onJumpToOperations={() => navigate('/reportes/operacion')}
              onOpenTrace={(almacen, material) => setTraceTarget({ almacen, material })}
              onTriggerCapture={() => handleRequestSnapshot(lineaNegocio)}
              capturing={capturing}
            />
          )}

          {activeView === 'reconciliation' && (
            <ReconciliationTab
              linea={lineaNegocio}
              fecha={selectedFecha || undefined}
              idSnapshot={selectedSnapshotId}
              initialClassification={urlClasificacion}
              refreshTrigger={refreshTrigger}
              onOpenTrace={(almacen, material) => setTraceTarget({ almacen, material })}
            />
          )}

          {activeView === 'operations' && <OperationsTab linea={lineaNegocio} />}

          {activeView === 'snapshots' && (
            <SnapshotsTab
              linea={lineaNegocio}
              capturing={capturing}
              onRunSnapshot={handleRequestSnapshot}
              onSelectSnapshot={handleSelectSnapshotFromHistory}
              onDownloadExcel={(f, id) => handleDownloadExcel(f, id)}
              refreshTrigger={refreshTrigger}
            />
          )}
        </div>
      </main>

      {/* Modal de Confirmación de Captura Manual */}
      {confirmCaptureTarget && (
        <div
          className="reports-overlay rpt-animate-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          data-linea={lineaNegocio}
          onClick={closeConfirmModal}
        >
          <div
            ref={confirmDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rpt-capture-dialog-title"
            aria-describedby="rpt-capture-dialog-desc"
            tabIndex={-1}
            className="rpt-animate-scale bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: 'var(--rpt-accent)' }}
                  aria-hidden="true"
                >
                  <Camera size={17} />
                </div>
                <div>
                  <h3 id="rpt-capture-dialog-title" className="text-sm font-semibold text-slate-900">
                    Capturar cierre manual ({confirmCaptureTarget})
                  </h3>
                  <p className="text-xs text-slate-500">{lineaNegocioLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeConfirmModal}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer rpt-focus"
                aria-label="Cerrar diálogo"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div id="rpt-capture-dialog-desc" className="px-5 py-4 space-y-3 text-[13px] text-slate-600 leading-relaxed">
              <p>
                ¿Deseas tomar una fotografía actual del stock en SAP y ejecutar la conciliación diaria para{' '}
                <strong className="text-slate-900 font-semibold">{lineaNegocioLabel}</strong>?
              </p>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                <ShieldCheck size={15} className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Se consultarán los 15 almacenes en tiempo real y se guardará una nueva versión del día sin sobrescribir el historial.
                </span>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeConfirmModal}
                className="rpt-btn-secondary rpt-focus px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRunSnapshot}
                className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Camera size={14} aria-hidden="true" />
                Confirmar captura
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel Lateral de Trazabilidad ("¿Por qué cambió?") */}
      <TraceDetailModal
        isOpen={Boolean(traceTarget)}
        onClose={() => setTraceTarget(null)}
        linea={lineaNegocio}
        almacen={traceTarget?.almacen || ''}
        material={traceTarget?.material || ''}
        fecha={selectedFecha || undefined}
        idSnapshot={selectedSnapshotId}
        onJustificationUpdated={() => setRefreshTrigger((n) => n + 1)}
      />
    </>
  );
};

export default Reports;

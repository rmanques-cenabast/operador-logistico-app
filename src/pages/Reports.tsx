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
  X
} from 'lucide-react';
import { LineaNegocio, OverviewResponse, reportsService } from '../services/reportsService';
import { OverviewTab } from '../components/reports/OverviewTab';
import { ReconciliationTab } from '../components/reports/ReconciliationTab';
import { OperationsTab } from '../components/reports/OperationsTab';
import { SnapshotsTab } from '../components/reports/SnapshotsTab';
import { TraceDetailModal } from '../components/reports/TraceDetailModal';
import { formatShortDate } from '../components/reports/reportBadges';
import { formatDbTime } from '../utils/dateFormat';

export type ReportView = 'overview' | 'reconciliation' | 'operations' | 'snapshots';

interface ReportsProps {
  activeView?: ReportView;
}

const VIEW_META: Record<ReportView, { title: string; subtitle: string; showSnapshotControls: boolean }> = {
  overview: {
    title: 'Reportes — Resumen Ejecutivo',
    subtitle: 'Torre de control diaria: stock valorizado, desfases no explicados, quiebres y alertas críticas del cierre.',
    showSnapshotControls: true
  },
  reconciliation: {
    title: 'Reportes — Conciliación y Desfases',
    subtitle: 'Cartola diaria de stock (Ayer + Inbound - Outbound ± Ajustes vs SAP Real) con trazabilidad SKU por SKU.',
    showSnapshotControls: true
  },
  operations: {
    title: 'Reportes — Operación Global',
    subtitle: 'Consolidado operativo de Inbound, Outbound, Mermas/Rutas de Inventario y Salud de Sincronización SAP.',
    showSnapshotControls: false
  },
  snapshots: {
    title: 'Reportes — Cierres e Histórico',
    subtitle: 'Bitácora inmutable de fotografías diarias (MB52), captura manual de contingencia y comparador entre fechas.',
    showSnapshotControls: true
  }
};

const Reports: React.FC<ReportsProps> = ({ activeView = 'overview' }) => {
  const { lineaNegocio, lineaNegocioLabel } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const accentColor = lineaNegocio === 'INT' ? '#059669' : '#2563eb';
  const meta = VIEW_META[activeView];

  const urlFecha = searchParams.get('fecha') || '';
  const urlSnapshotId = searchParams.get('idSnapshot') ? Number(searchParams.get('idSnapshot')) : undefined;
  const urlClasificacion = searchParams.get('clasificacion') || 'TODOS';

  const [selectedFecha, setSelectedFecha] = useState<string>(urlFecha);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<number | undefined>(urlSnapshotId);
  const [trendDays, setTrendDays] = useState<number>(30);

  const [overviewData, setOverviewData] = useState<OverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(false);
  const [capturing, setCapturing] = useState<boolean>(false);
  const [confirmCaptureTarget, setConfirmCaptureTarget] = useState<LineaNegocio | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Estado del panel lateral de trazabilidad ("¿Por qué cambió?")
  const [traceTarget, setTraceTarget] = useState<{ almacen: string; material: string } | null>(null);

  // Sincronizar si cambian los query params desde navegación interna
  useEffect(() => {
    if (urlFecha) setSelectedFecha(urlFecha);
    setSelectedSnapshotId(urlSnapshotId);
  }, [urlFecha, urlSnapshotId]);

  // Al cambiar de visor (FP / INT) reiniciar selección de fecha/snapshot
  useEffect(() => {
    setSelectedFecha('');
    setSelectedSnapshotId(undefined);
    setBanner(null);
  }, [lineaNegocio]);

  const loadOverview = useCallback(async () => {
    if (!meta.showSnapshotControls) return;
    setLoadingOverview(true);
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
      setBanner({ type: 'error', text: err?.message || 'Error al cargar información de cierres.' });
    } finally {
      setLoadingOverview(false);
    }
  }, [lineaNegocio, selectedFecha, selectedSnapshotId, trendDays, meta.showSnapshotControls]);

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
          text: primary?.observaciones || `La captura de ${target} falló (0/${primary?.almacenesEsperados ?? 15} almacenes).`
        });
      } else {
        setBanner({
          type: 'success',
          text: `Cierre capturado correctamente (${primary?.estado || 'COMPLETADO'}): ${primary?.totalMateriales ?? 0} SKUs, ${primary?.totalLotes ?? 0} lotes.`
        });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error al ejecutar captura manual de snapshot.' });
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
      <main className="page-content space-y-5">
        {/* Cabecera de la Sub-vista */}
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">{meta.title}</h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                  style={{ background: accentColor }}
                >
                  {lineaNegocioLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{meta.subtitle}</p>
            </div>

            {/* Controles de Cierre (visibles en vistas basadas en snapshots) */}
            {meta.showSnapshotControls && (
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <Calendar size={14} className="text-slate-500" />
                  <span className="text-[10px] font-bold uppercase text-slate-500">Cierre:</span>
                  <select
                    value={selectedSnapshotId ? `SNAP_${selectedSnapshotId}` : selectedFecha}
                    onChange={(e) => handleChangeDateSelector(e.target.value)}
                    disabled={availableDates.length === 0}
                    className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                  >
                    {availableDates.length === 0 ? (
                      <option value="">Sin cierres aún</option>
                    ) : (
                      <>
                        {selectedSnapshotId && activeSnap && !activeSnap.esOficial && (
                          <option value={`SNAP_${activeSnap.idSnapshot}`}>
                            {formatShortDate(activeSnap.fechaCorte)} (v{activeSnap.versionDia} Histórica)
                          </option>
                        )}
                        {availableDates.map((d) => (
                          <option key={d.idSnapshot} value={d.fechaCorte}>
                            {formatShortDate(d.fechaCorte)} (Oficial {formatDbTime(d.fechaFin) || `v${d.versionDia}`})
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={capturing}
                  onClick={() => handleRequestSnapshot(lineaNegocio)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {capturing ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                  {capturing ? 'Capturando...' : 'Capturar cierre ahora'}
                </button>

                <button
                  type="button"
                  disabled={exporting || !activeSnap}
                  onClick={() => handleDownloadExcel()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-bold transition-opacity disabled:opacity-40"
                  style={{ background: accentColor }}
                >
                  {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  {exporting ? 'Generando...' : 'Informe Excel'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Banner de notificación */}
        {banner && (
          <div
            className={`px-4 py-3 rounded-lg border text-xs font-semibold flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Vista dedicada según sub-ruta del menú lateral */}
        {activeView === 'overview' && (
          <OverviewTab
            data={overviewData}
            loading={loadingOverview}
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
      </main>

      {/* Modal de Confirmación de Captura Manual */}
      {confirmCaptureTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          onClick={() => setConfirmCaptureTarget(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                  style={{ background: accentColor }}
                >
                  <Camera size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Capturar cierre manual ({confirmCaptureTarget})</h3>
                  <p className="text-[11px] text-slate-500">{lineaNegocioLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmCaptureTarget(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-5 py-4 space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>
                ¿Deseas capturar un snapshot manual de SAP (<strong className="text-slate-800">MB52</strong>) y ejecutar la conciliación diaria para <strong className="text-slate-800">{confirmCaptureTarget}</strong>?
              </p>
              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Esto consultará SAP en vivo para los 15 almacenes de la línea y creará una nueva versión inmutable del día sin sobrescribir el historial existente.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setConfirmCaptureTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRunSnapshot}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold transition-opacity hover:opacity-90"
                style={{ background: accentColor }}
              >
                <Camera size={13} />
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
      />
    </>
  );
};

export default Reports;

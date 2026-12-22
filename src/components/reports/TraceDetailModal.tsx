import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Layers,
  Clock,
  CheckCircle2,
  ArrowRight,
  FileCheck2,
  Pencil,
  RotateCcw,
  Loader2
} from 'lucide-react';
import {
  LineaNegocio,
  MOTIVOS_JUSTIFICACION,
  MOTIVOS_JUSTIFICACION_MAP,
  MotivoJustificacion,
  TraceResponse,
  reportsService
} from '../../services/reportsService';
import { CLASSIFICATION_META, formatCLP, formatQty, formatShortDate, formatSignedQty } from './reportBadges';
import { ReportErrorBanner, ReportSkeletonKpis, useDialogA11y } from './ReportPrimitives';
import { formatDbDate, formatDbTime } from '../../utils/dateFormat';

interface TraceDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  linea: LineaNegocio;
  almacen: string;
  material: string;
  fecha?: string;
  idSnapshot?: number;
  onJustificationUpdated?: () => void;
}

type MovementTab = 'inbound' | 'outbound' | 'ajustes';

const formatDateTimeCell = (val?: string | null) => {
  if (!val) return '-';
  const d = formatDbDate(val);
  const t = formatDbTime(val);
  return t ? `${d} ${t}` : d;
};

const LOTE_STATUS_LABEL: Record<string, { label: string; className: string }> = {
  NUEVO: { label: 'Nuevo', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  AGOTADO: { label: 'Agotado', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  MODIFICADO: { label: 'Modificado', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  SIN_CAMBIOS: { label: 'Sin cambios', className: 'bg-slate-100 text-slate-600 border-slate-200' }
};

const ALERT_CLASSIFICATIONS = new Set([
  'QUIEBRE',
  'FALTANTE_NO_EXPLICADO',
  'SOBRANTE_NO_EXPLICADO',
  'DESFASE_PENDIENTE_SAP',
  'RIESGO_QUIEBRE',
  'AUMENTO_ATIPICO'
]);

export const TraceDetailModal: React.FC<TraceDetailModalProps> = ({
  isOpen,
  onClose,
  linea,
  almacen,
  material,
  fecha,
  idSnapshot,
  onJustificationUpdated
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trace, setTrace] = useState<TraceResponse | null>(null);
  const [activeTab, setActiveTab] = useState<MovementTab>('inbound');

  // Estado del formulario de justificación
  const [isEditingJustif, setIsEditingJustif] = useState(false);
  const [motivoGestion, setMotivoGestion] = useState<MotivoJustificacion>('MOVIMIENTO_DIRECTO_SAP');
  const [docSapRespaldo, setDocSapRespaldo] = useState('');
  const [comentarioAuditor, setComentarioAuditor] = useState('');
  const [savingJustif, setSavingJustif] = useState(false);
  const [justifError, setJustifError] = useState<string | null>(null);

  const drawerRef = useDialogA11y(isOpen, onClose);

  const loadTrace = useCallback(async () => {
    if (!isOpen || !almacen || !material) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reportsService.getTrace({
        linea,
        almacen,
        material,
        fecha,
        idSnapshot
      });
      setTrace(res);
      setIsEditingJustif(false);
      setJustifError(null);
      if (res.conciliacion) {
        setMotivoGestion(res.conciliacion.motivoGestion || 'MOVIMIENTO_DIRECTO_SAP');
        setDocSapRespaldo(res.conciliacion.documentoSapRespaldo || '');
        setComentarioAuditor(res.conciliacion.comentarioAuditor || '');
      }
      // Seleccionar automáticamente la primera pestaña con movimientos
      if (res.inbound.length > 0) setActiveTab('inbound');
      else if (res.outbound.length > 0) setActiveTab('outbound');
      else if (res.ajustes.length > 0) setActiveTab('ajustes');
      else setActiveTab('inbound');
    } catch (e: any) {
      setError(e?.message || 'Error al cargar la trazabilidad del material.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, linea, almacen, material, fecha, idSnapshot]);

  useEffect(() => {
    loadTrace();
  }, [loadTrace]);

  if (!isOpen) return null;

  const conc = trace?.conciliacion;
  const meta = conc ? CLASSIFICATION_META[conc.clasificacion] : null;
  const isJustified = conc?.estadoGestion === 'JUSTIFICADO';
  const canJustify = Boolean(
    conc &&
      (Math.abs(conc.desfaseUnidades) > 0.0005 ||
        ALERT_CLASSIFICATIONS.has(conc.clasificacion) ||
        isJustified)
  );

  const handleSaveJustification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conc) return;
    const trimmed = comentarioAuditor.trim();
    if (trimmed.length < 3) {
      setJustifError('Ingresa una observación breve (mínimo 3 caracteres) para respaldar la justificación.');
      return;
    }

    setSavingJustif(true);
    setJustifError(null);
    try {
      const updated = await reportsService.saveJustification({
        idConciliacion: conc.idConciliacion,
        linea,
        estadoGestion: 'JUSTIFICADO',
        motivoGestion,
        documentoSapRespaldo: docSapRespaldo.trim() || null,
        comentarioAuditor: trimmed
      });
      setTrace((prev) => (prev ? { ...prev, conciliacion: updated } : prev));
      setIsEditingJustif(false);
      onJustificationUpdated?.();
    } catch (err: any) {
      setJustifError(err?.message || 'No se pudo guardar la justificación.');
    } finally {
      setSavingJustif(false);
    }
  };

  const handleRevertJustification = async () => {
    if (!conc) return;
    setSavingJustif(true);
    setJustifError(null);
    try {
      const updated = await reportsService.saveJustification({
        idConciliacion: conc.idConciliacion,
        linea,
        estadoGestion: 'PENDIENTE'
      });
      setTrace((prev) => (prev ? { ...prev, conciliacion: updated } : prev));
      setMotivoGestion('MOVIMIENTO_DIRECTO_SAP');
      setDocSapRespaldo('');
      setComentarioAuditor('');
      setIsEditingJustif(false);
      onJustificationUpdated?.();
    } catch (err: any) {
      setJustifError(err?.message || 'No se pudo quitar la justificación.');
    } finally {
      setSavingJustif(false);
    }
  };

  const totalHoy = conc ? Math.max(0, conc.stockHoyTotal) : 0;
  const pctLibre = totalHoy > 0 && conc ? (conc.stockHoyLibre / totalHoy) * 100 : 0;
  const pctCalidad = totalHoy > 0 && conc ? (conc.stockHoyCalidad / totalHoy) * 100 : 0;
  const pctBloq = totalHoy > 0 && conc ? (conc.stockHoyBloqueado / totalHoy) * 100 : 0;

  const totalMovimientos = trace
    ? trace.inbound.length + trace.outbound.length + trace.ajustes.length
    : 0;

  const movementTabs: Array<{
    key: MovementTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = trace
    ? [
        {
          key: 'inbound',
          label: 'Entradas',
          count: trace.inbound.length,
          icon: <ArrowDownLeft size={14} aria-hidden="true" />
        },
        {
          key: 'outbound',
          label: 'Salidas',
          count: trace.outbound.length,
          icon: <ArrowUpRight size={14} aria-hidden="true" />
        },
        {
          key: 'ajustes',
          label: 'Ajustes',
          count: trace.ajustes.length,
          icon: <SlidersHorizontal size={14} aria-hidden="true" />
        }
      ]
    : [];

  return (
    <div
      className="reports-overlay rpt-animate-fade fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]"
      data-linea={linea}
      onClick={onClose}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trace-drawer-title"
        tabIndex={-1}
        className="rpt-animate-slide-right w-full max-w-[1040px] bg-slate-50 h-full shadow-2xl flex flex-col overflow-hidden outline-none border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header limpio y sobrio */}
        <header className="px-6 py-4 bg-white border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-semibold text-slate-700">
                Almacén <span className="rpt-mono">{almacen}</span>
              </span>
              {conc?.almacenNombre && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="truncate">{conc.almacenNombre}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 id="trace-drawer-title" className="text-xl font-bold text-slate-900 tracking-tight">
                Material <span className="rpt-mono">{material}</span>
              </h2>
              {meta && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                  style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.dot }}
                    aria-hidden="true"
                  />
                  {meta.label}
                </span>
              )}
              {isJustified && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  Justificado
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              {conc?.motivoResumen && <span className="text-slate-600">{conc.motivoResumen}</span>}
              {trace?.ventana && (
                <span className="inline-flex items-center gap-1 text-slate-500 rpt-num">
                  <Clock size={12} aria-hidden="true" className="shrink-0 text-slate-400" />
                  {trace.ventana.desde ? formatDateTimeCell(trace.ventana.desde) : 'Línea base'} →{' '}
                  {formatDateTimeCell(trace.ventana.hasta)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rpt-focus p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar panel de trazabilidad"
            title="Cerrar (Esc)"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="space-y-4" aria-busy="true" aria-label="Cargando trazabilidad del material">
              <ReportSkeletonKpis count={3} columnsClass="grid-cols-1 sm:grid-cols-3" />
              <div className="rpt-skeleton h-40 w-full rounded-xl" />
              <div className="rpt-skeleton h-28 w-full rounded-xl" />
            </div>
          )}

          {error && <ReportErrorBanner message={error} onRetry={loadTrace} />}

          {!loading && !error && trace && (
            <>
              {/* 1. Balance de stock + Composición actual (1 sola tarjeta unificada, sin arcoíris) */}
              {conc && (
                <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  {/* Balance en flujo cronológico izquierda -> derecha (cero ambigüedad) */}
                  <div className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="text-xs font-semibold text-slate-700">
                        ¿Cómo se explica el stock de hoy?
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Stock ayer ± Movimientos = Esperado vs Real en SAP
                      </span>
                    </div>

                    <div className="flex flex-wrap lg:flex-nowrap items-stretch gap-2">
                      {/* 1. Stock ayer */}
                      <div className="flex-1 min-w-[140px] px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                        <div className="text-[11px] font-medium text-slate-500">Stock ayer</div>
                        <div className="mt-1.5 text-lg font-bold text-slate-900 rpt-num whitespace-nowrap">
                          {formatQty(conc.stockAyerTotal)}{' '}
                          <span className="text-[11px] font-medium text-slate-400">UN</span>
                        </div>
                        <div className="text-[11px] text-slate-400 rpt-num mt-0.5">
                          {conc.fechaCorteAnterior ? `Cierre ${formatShortDate(conc.fechaCorteAnterior)}` : 'Sin cierre previo'}
                        </div>
                      </div>

                      <div className="hidden lg:flex items-center text-xs font-bold text-slate-400 px-0.5" aria-hidden="true">
                        ±
                      </div>

                      {/* 2. Movimientos del periodo */}
                      <div className="flex-1 min-w-[165px] px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                        <div className="text-[11px] font-medium text-slate-500">Movimientos del día</div>
                        <div className="mt-1.5 space-y-0.5 text-xs rpt-num">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Entradas</span>
                            <span className={conc.entradasInbound > 0 ? 'font-semibold text-emerald-700' : 'text-slate-400'}>
                              +{formatQty(conc.entradasInbound)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Salidas</span>
                            <span className={conc.salidasOutbound > 0 ? 'font-semibold text-blue-700' : 'text-slate-400'}>
                              −{formatQty(conc.salidasOutbound)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Ajustes</span>
                            <span className={Math.abs(conc.ajustesNetos) > 0.0005 ? 'font-semibold text-amber-700' : 'text-slate-400'}>
                              {formatSignedQty(conc.ajustesNetos)}
                            </span>
                          </div>
                          {conc.movimientosInternos > 0.0005 && (
                            <div
                              className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-200/70"
                              title="Cambio de estado interno (ej. 321/344) dentro del mismo almacén; no altera el stock total"
                            >
                              <span className="text-amber-700 font-medium">Cambio estado</span>
                              <span className="font-semibold text-amber-700">
                                {formatQty(conc.movimientosInternos)} UN
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="hidden lg:flex items-center text-sm font-bold text-slate-400 px-0.5" aria-hidden="true">
                        =
                      </div>

                      {/* 3. Stock esperado (debería haber) */}
                      <div className="flex-1 min-w-[140px] px-3.5 py-3 rounded-lg bg-slate-100/80 border border-slate-300/80 flex flex-col justify-between">
                        <div className="text-[11px] font-semibold text-slate-600">Stock esperado</div>
                        <div className="mt-1.5 text-lg font-bold text-slate-900 rpt-num whitespace-nowrap">
                          {formatQty(conc.stockEsperadoTotal)}{' '}
                          <span className="text-[11px] font-medium text-slate-400">UN</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">Debería haber</div>
                      </div>

                      <div className="hidden lg:flex items-center text-[11px] font-semibold uppercase text-slate-400 px-0.5" aria-hidden="true">
                        vs
                      </div>

                      {/* 4. Stock real en SAP (separado y claro) */}
                      <div className="flex-1 min-w-[140px] px-3.5 py-3 rounded-lg bg-white border-2 border-slate-300 flex flex-col justify-between">
                        <div className="text-[11px] font-semibold text-slate-700">Stock real SAP</div>
                        <div className="mt-1.5 text-lg font-bold text-slate-900 rpt-num whitespace-nowrap">
                          {formatQty(conc.stockHoyTotal)}{' '}
                          <span className="text-[11px] font-medium text-slate-400">UN</span>
                        </div>
                        <div className="text-[11px] text-slate-500 rpt-num mt-0.5">
                          Cierre {formatShortDate(conc.fechaCorte)}
                        </div>
                      </div>

                      <div className="hidden lg:flex items-center text-slate-400 px-0.5" aria-hidden="true">
                        <ArrowRight size={14} />
                      </div>

                      {/* 5. Diferencia (veredicto explícito en lenguaje humano) */}
                      <div
                        className={`flex-1 min-w-[145px] px-3.5 py-3 rounded-lg border flex flex-col justify-between ${
                          Math.abs(conc.desfaseUnidades) > 0.0005
                            ? conc.desfaseUnidades < 0
                              ? 'bg-rose-50/85 border-rose-200'
                              : 'bg-purple-50/85 border-purple-200'
                            : 'bg-emerald-50/70 border-emerald-200'
                        }`}
                      >
                        <div
                          className={`text-[11px] font-semibold ${
                            conc.desfaseUnidades < -0.0005
                              ? 'text-rose-800'
                              : conc.desfaseUnidades > 0.0005
                              ? 'text-purple-800'
                              : 'text-emerald-800'
                          }`}
                        >
                          Diferencia
                        </div>
                        <div
                          className={`mt-1.5 text-lg font-bold rpt-num whitespace-nowrap ${
                            conc.desfaseUnidades < -0.0005
                              ? 'text-rose-700'
                              : conc.desfaseUnidades > 0.0005
                              ? 'text-purple-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatSignedQty(conc.desfaseUnidades)}{' '}
                          <span className="text-[11px] font-medium opacity-75">UN</span>
                        </div>
                        <div
                          className={`text-[11px] font-medium rpt-num mt-0.5 ${
                            conc.desfaseUnidades < -0.0005
                              ? 'text-rose-700'
                              : conc.desfaseUnidades > 0.0005
                              ? 'text-purple-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {Math.abs(conc.desfaseUnidades) > 0.0005
                            ? `${conc.desfaseUnidades < 0 ? 'Faltante' : 'Sobrante'} · ${formatCLP(conc.desfaseValorCLP)}`
                            : 'Cuadrado ($0)'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Composición actual del stock (Libre / Calidad / Bloqueado) */}
                  <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-200/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">
                        Composición actual ({formatQty(conc.stockHoyTotal)} UN)
                      </span>
                      <div className="flex flex-wrap items-center gap-3.5 rpt-num">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                          <span className="text-slate-600">Libre:</span>
                          <strong className="text-slate-900">{formatQty(conc.stockHoyLibre)}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                          <span className="text-slate-600">Calidad:</span>
                          <strong className={conc.stockHoyCalidad > 0 ? 'text-amber-700' : 'text-slate-500'}>
                            {formatQty(conc.stockHoyCalidad)}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
                          <span className="text-slate-600">Bloqueado:</span>
                          <strong className={conc.stockHoyBloqueado > 0 ? 'text-rose-700' : 'text-slate-500'}>
                            {formatQty(conc.stockHoyBloqueado)}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {totalHoy > 0 && (
                      <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden flex">
                        {pctLibre > 0 && <div className="h-full bg-emerald-500" style={{ width: `${pctLibre}%` }} />}
                        {pctCalidad > 0 && <div className="h-full bg-amber-500" style={{ width: `${pctCalidad}%` }} />}
                        {pctBloq > 0 && <div className="h-full bg-rose-500" style={{ width: `${pctBloq}%` }} />}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 1b. Gestión / Justificación de diferencia (auditable sin alterar saldos SAP) */}
              {conc && canJustify && (
                <section
                  className={`rounded-xl border shadow-sm overflow-hidden ${
                    isJustified && !isEditingJustif
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  {isJustified && !isEditingJustif ? (
                    <div className="px-4 py-3.5 flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                          <FileCheck2 size={15} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-emerald-900">Diferencia justificada</span>
                            {conc.motivoGestion && (
                              <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                {MOTIVOS_JUSTIFICACION_MAP[conc.motivoGestion]}
                              </span>
                            )}
                            {conc.documentoSapRespaldo && (
                              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[11px] rpt-mono font-semibold">
                                Doc. SAP {conc.documentoSapRespaldo}
                              </span>
                            )}
                          </div>
                          {conc.comentarioAuditor && (
                            <p className="text-xs text-slate-700 leading-relaxed">{conc.comentarioAuditor}</p>
                          )}
                          <div className="text-[11px] text-slate-500 rpt-num">
                            Registrado por <strong className="text-slate-700">{conc.usuarioAuditor || 'Usuario'}</strong>
                            {conc.fechaGestion ? ` · ${formatDateTimeCell(conc.fechaGestion)}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={savingJustif}
                          onClick={() => {
                            setMotivoGestion(conc.motivoGestion || 'MOVIMIENTO_DIRECTO_SAP');
                            setDocSapRespaldo(conc.documentoSapRespaldo || '');
                            setComentarioAuditor(conc.comentarioAuditor || '');
                            setJustifError(null);
                            setIsEditingJustif(true);
                          }}
                          className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          <Pencil size={12} aria-hidden="true" />
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={savingJustif}
                          onClick={handleRevertJustification}
                          className="rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                        >
                          {savingJustif ? (
                            <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <RotateCcw size={12} aria-hidden="true" />
                          )}
                          Quitar
                        </button>
                      </div>
                    </div>
                  ) : !isEditingJustif ? (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <FileCheck2 size={15} aria-hidden="true" />
                        </div>
                        <div className="text-xs">
                          <div className="font-semibold text-slate-900">¿Movimiento directo en SAP o diferencia explicada?</div>
                          <div className="text-slate-500">
                            Registra una justificación auditable para cerrarla como revisada sin alterar los saldos reales.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setJustifError(null);
                          setIsEditingJustif(true);
                        }}
                        className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                      >
                        <FileCheck2 size={13} aria-hidden="true" />
                        Justificar diferencia
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveJustification} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                          <FileCheck2 size={14} aria-hidden="true" className="text-[var(--rpt-accent-ink)]" />
                          {isJustified ? 'Editar justificación' : 'Registrar justificación de diferencia'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingJustif(false);
                            setJustifError(null);
                          }}
                          className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="justif-motivo" className="block text-xs font-semibold text-slate-700 mb-1">
                            Motivo
                          </label>
                          <select
                            id="justif-motivo"
                            value={motivoGestion}
                            onChange={(e) => setMotivoGestion(e.target.value as MotivoJustificacion)}
                            className="rpt-control w-full h-9 px-2.5 text-xs cursor-pointer"
                          >
                            {MOTIVOS_JUSTIFICACION.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="justif-docsap" className="block text-xs font-semibold text-slate-700 mb-1">
                            Doc. SAP de respaldo <span className="font-normal text-slate-400">(opcional)</span>
                          </label>
                          <input
                            id="justif-docsap"
                            type="text"
                            maxLength={40}
                            value={docSapRespaldo}
                            onChange={(e) => setDocSapRespaldo(e.target.value)}
                            placeholder="Ej. 4909799550"
                            className="rpt-control w-full h-9 px-3 text-xs rpt-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="justif-obs" className="block text-xs font-semibold text-slate-700 mb-1">
                          Observación
                        </label>
                        <textarea
                          id="justif-obs"
                          rows={2}
                          maxLength={450}
                          value={comentarioAuditor}
                          onChange={(e) => {
                            setComentarioAuditor(e.target.value);
                            if (justifError) setJustifError(null);
                          }}
                          placeholder="Ej. Movimiento 311 realizado directamente en SAP por equipo de calidad..."
                          aria-invalid={Boolean(justifError)}
                          aria-describedby={justifError ? 'justif-error' : undefined}
                          className="rpt-control w-full px-3 py-2 text-xs leading-relaxed resize-none"
                        />
                        {justifError && (
                          <p id="justif-error" role="alert" className="text-xs text-rose-700 font-medium mt-1">
                            {justifError}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingJustif}
                          onClick={() => {
                            setIsEditingJustif(false);
                            setJustifError(null);
                          }}
                          className="rpt-btn-secondary rpt-focus px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingJustif}
                          aria-busy={savingJustif}
                          className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-4 h-8 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {savingJustif ? (
                            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          )}
                          {savingJustif ? 'Guardando...' : 'Guardar justificación'}
                        </button>
                      </div>
                    </form>
                  )}
                </section>
              )}

              {/* 2. Detalle por lote (columnas explícitas: Libre, Calidad, Bloqueado — cero abreviaciones L/C/B) */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers size={15} aria-hidden="true" className="text-slate-500" />
                    <h3 className="text-sm font-semibold text-slate-900">Detalle por lote</h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500 rpt-num">
                    {trace.lotes.length} {trace.lotes.length === 1 ? 'lote' : 'lotes'}
                  </span>
                </div>

                {trace.lotes.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="rpt-table text-[13px]">
                      <thead>
                        <tr>
                          <th className="py-2.5 px-4 text-left">Lote</th>
                          <th className="py-2.5 px-3 text-left">Estado</th>
                          <th className="py-2.5 px-3 text-right">Libre</th>
                          <th className="py-2.5 px-3 text-right">Calidad</th>
                          <th className="py-2.5 px-3 text-right">Bloqueado</th>
                          <th className="py-2.5 px-3 text-right">Ayer</th>
                          <th className="py-2.5 px-3 text-right">Hoy</th>
                          <th className="py-2.5 px-4 text-right">Variación</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trace.lotes.map((l) => {
                          const badge = LOTE_STATUS_LABEL[l.estadoLote] || LOTE_STATUS_LABEL.SIN_CAMBIOS;
                          return (
                            <tr key={l.lote} className="hover:bg-slate-50/90 transition-colors">
                              <td className="py-2.5 px-4 rpt-mono font-semibold text-slate-900 whitespace-nowrap">
                                {l.lote}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right rpt-num whitespace-nowrap ${
                                  l.hoyLibre > 0 ? 'font-medium text-emerald-700' : 'text-slate-300'
                                }`}
                              >
                                {formatQty(l.hoyLibre)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right rpt-num whitespace-nowrap ${
                                  l.hoyCalidad > 0 ? 'font-semibold text-amber-700' : 'text-slate-300'
                                }`}
                              >
                                {formatQty(l.hoyCalidad)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right rpt-num whitespace-nowrap ${
                                  l.hoyBloqueado > 0 ? 'font-semibold text-rose-700' : 'text-slate-300'
                                }`}
                              >
                                {formatQty(l.hoyBloqueado)}
                              </td>
                              <td className="py-2.5 px-3 text-right rpt-num text-slate-500 whitespace-nowrap">
                                {formatQty(l.ayerTotal)}
                              </td>
                              <td className="py-2.5 px-3 text-right rpt-num font-semibold text-slate-900 whitespace-nowrap">
                                {formatQty(l.hoyTotal)}
                              </td>
                              <td
                                className={`py-2.5 px-4 text-right rpt-num font-semibold whitespace-nowrap ${
                                  l.deltaTotal < 0
                                    ? 'text-rose-700'
                                    : l.deltaTotal > 0
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {formatSignedQty(l.deltaTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-5 text-xs text-slate-500 text-center">
                    Sin registros de lotes en los cierres comparados.
                  </div>
                )}
              </section>

              {/* 3. Movimientos en la ventana y Cola SAP (pestañas limpias en lugar de 4 cajas vacías) */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 pt-3 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                  <div
                    role="tablist"
                    aria-label="Movimientos del material en la ventana"
                    className="flex items-center gap-4 -mb-px overflow-x-auto"
                  >
                    {movementTabs.map((t) => {
                      const isSelected = activeTab === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setActiveTab(t.key)}
                          className={`rpt-focus inline-flex items-center gap-1.5 pb-2.5 text-xs border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'font-semibold text-slate-900 border-[var(--rpt-accent)]'
                              : 'font-medium text-slate-500 border-transparent hover:text-slate-800'
                          }`}
                        >
                          <span className={isSelected ? 'text-[var(--rpt-accent-ink)]' : 'text-slate-400'}>
                            {t.icon}
                          </span>
                          <span>{t.label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[11px] rpt-num font-semibold ${
                              t.count > 0
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {t.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contenido del tab activo */}
                {totalMovimientos === 0 ? (
                  <div className="px-5 py-7 text-center">
                    <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-2">
                      <CheckCircle2 size={18} aria-hidden="true" />
                    </div>
                    <p className="text-xs font-semibold text-slate-800">
                      Sin movimientos registrados en esta ventana
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Este material no registró entradas, salidas ni ajustes durante el periodo consultado.
                    </p>
                  </div>
                ) : activeTab === 'inbound' ? (
                  trace.inbound.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="rpt-table text-xs">
                        <thead>
                          <tr>
                            <th className="py-2.5 px-4 text-left">Preaviso / OC</th>
                            <th className="py-2.5 px-3 text-left">Lote</th>
                            <th className="py-2.5 px-3 text-right">Cantidad</th>
                            <th className="py-2.5 px-3 text-left">Doc. SAP</th>
                            <th className="py-2.5 px-4 text-left">Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trace.inbound.map((item, idx) => (
                            <tr key={`${item.idRecepcion}-${idx}`} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4">
                                <div className="rpt-mono font-semibold text-slate-900">{item.numeroPreAviso}</div>
                                <div className="text-[11px] text-slate-500 rpt-mono">
                                  OC: {item.numeroPedidoCompra || '-'} · Fac: {item.numeroFactura || '-'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 rpt-mono">{item.lote || '-'}</td>
                              <td className="py-2.5 px-3 text-right rpt-num font-semibold text-emerald-700">
                                +{formatQty(item.cantidad)}
                              </td>
                              <td className="py-2.5 px-3 rpt-mono">{item.documentoSap || '-'}</td>
                              <td className="py-2.5 px-4 rpt-num text-slate-500">
                                {formatDateTimeCell(item.fechaSyncSap || item.fechaRecepcion)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-5 py-6 text-xs text-slate-500 text-center">
                      Sin entradas registradas en esta ventana.
                    </div>
                  )
                ) : activeTab === 'outbound' ? (
                  trace.outbound.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="rpt-table text-xs">
                        <thead>
                          <tr>
                            <th className="py-2.5 px-4 text-left">Entrega SAP</th>
                            <th className="py-2.5 px-3 text-left">Destinatario</th>
                            <th className="py-2.5 px-3 text-left">Lote</th>
                            <th className="py-2.5 px-3 text-right">Cantidad</th>
                            <th className="py-2.5 px-3 text-left">Doc. SAP</th>
                            <th className="py-2.5 px-4 text-left">Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trace.outbound.map((item, idx) => (
                            <tr key={`${item.idEntrega}-${idx}`} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4 rpt-mono font-semibold text-slate-900 whitespace-nowrap">
                                {item.numeroEntregaSap}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 max-w-[220px] truncate" title={item.destinatario}>
                                {item.destinatario}
                              </td>
                              <td className="py-2.5 px-3 rpt-mono whitespace-nowrap">{item.lote || '-'}</td>
                              <td className="py-2.5 px-3 text-right rpt-num font-semibold text-blue-700 whitespace-nowrap">
                                −{formatQty(item.cantidadPickeada)}
                              </td>
                              <td className="py-2.5 px-3 rpt-mono text-slate-800 whitespace-nowrap">
                                {item.documentoPgi || '-'}
                              </td>
                              <td className="py-2.5 px-4 rpt-num text-slate-500 whitespace-nowrap">
                                {formatDateTimeCell(item.fechaDespacho)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-5 py-6 text-xs text-slate-500 text-center">
                      Sin salidas despachadas en esta ventana.
                    </div>
                  )
                ) : trace.ajustes.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="rpt-table text-xs">
                        <thead>
                          <tr>
                            <th className="py-2.5 px-4 text-left">Folio / Motivo</th>
                            <th className="py-2.5 px-3 text-center">Mov.</th>
                            <th className="py-2.5 px-3 text-left">Ruta</th>
                            <th className="py-2.5 px-3 text-left">Lote</th>
                            <th className="py-2.5 px-3 text-right">Cantidad</th>
                            <th className="py-2.5 px-3 text-left">Doc. SAP</th>
                            <th className="py-2.5 px-4 text-left">Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trace.ajustes.map((item, idx) => (
                            <tr key={`${item.idAjuste}-${idx}`} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4">
                                <div className="rpt-mono font-semibold text-slate-900">{item.nroAjuste}</div>
                                <div className="text-[11px] text-slate-500">{item.motivo || '-'}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 rpt-mono font-semibold text-slate-700">
                                  {item.tipoMovimiento}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 rpt-mono whitespace-nowrap">
                                {item.almacenOrigen || '-'} → {item.almacenDestino || '-'}
                              </td>
                              <td className="py-2.5 px-3 rpt-mono whitespace-nowrap">{item.lote || '-'}</td>
                              <td className="py-2.5 px-3 text-right rpt-num font-semibold whitespace-nowrap">
                                {formatSignedQty(item.cantidad)}
                              </td>
                              <td className="py-2.5 px-3 rpt-mono text-slate-800 whitespace-nowrap">
                                {item.documentoSap || '-'}
                              </td>
                              <td className="py-2.5 px-4 rpt-num text-slate-500 whitespace-nowrap">
                                {formatDateTimeCell(item.fechaSyncSap || item.fechaCreacion)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-5 py-6 text-xs text-slate-500 text-center">
                      Sin ajustes ni traspasos registrados en esta ventana.
                    </div>
                  )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

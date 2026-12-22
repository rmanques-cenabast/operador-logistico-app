import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  Layers,
  Calendar,
  Building2,
  FileText,
  PackageCheck,
  Check,
  RefreshCw,
  Truck,
  RotateCcw
} from 'lucide-react';
import { OutboundDelivery, OutboundItem, OutboundService } from '../../services/outbound.service';

interface PickingDetailModalProps {
  deliveryId: number | string;
  onClose: () => void;
  onDispatched?: () => void;
}

type StepStatus = 'done' | 'active' | 'waiting' | 'error' | 'pending';

interface StepItem {
  number: number;
  title: string;
  subtitle: string;
  status: StepStatus;
}

export const PickingDetailModal: React.FC<PickingDetailModalProps> = ({
  deliveryId,
  onClose,
  onDispatched
}) => {
  const [delivery, setDelivery] = useState<(OutboundDelivery & { lineas: OutboundItem[] }) | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [retrying, setRetrying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);

  const loadDelivery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await OutboundService.getDeliveryById(deliveryId);
      setDelivery(data);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar el detalle de la entrega.');
    } finally {
      setLoading(false);
    }
  }, [deliveryId]);

  useEffect(() => {
    loadDelivery();
  }, [loadDelivery]);

  // Accesibilidad: Escape, bloqueo de scroll y retorno de foco al cerrar
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();

  const parseDateIso = (dateStr?: string | null): string | null => {
    if (!dateStr) return null;
    const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : null;
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    const parts = cleanDate.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      return `${day}-${month}-${year}`;
    }
    const d = new Date(dateStr);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}-${month}-${year}`;
  };

  const formatUom = (uom?: string | null) => {
    if (!uom) return 'UN';
    const raw = uom.trim().toUpperCase();
    if (raw === 'KI' || raw === 'CS' || raw === 'KAR' || raw === 'KST') return 'CAJ';
    if (raw === 'ST' || raw === 'PCE' || raw === 'PC' || raw === 'EA') return 'UN';
    if (raw === 'FL' || raw === 'FLA') return 'FCO';
    if (raw === 'AMP') return 'AMP';
    if (raw === 'TUB') return 'TUB';
    if (raw === 'BL' || raw === 'BLI') return 'BLI';
    if (raw === 'SOB' || raw === 'BAG') return 'SOB';
    return raw;
  };

  const isPicking = delivery?.Estado === 'EN_PICKING';
  const isConfirmed =
    delivery?.Estado === 'PICKING_CONFIRMADO' ||
    delivery?.Estado === 'DESPACHADO' ||
    delivery?.Estado === 'DTE_EMITIDO';
  const isDespachado = delivery?.Estado === 'DESPACHADO';
  const hasSapError = delivery?.Estado_SAP === 'ERROR';
  const hasDte = Boolean(delivery?.Folio_DTE);

  const lineas = delivery?.lineas ?? [];
  const totalSolicitado = lineas.reduce((acc, l) => acc + Number(l.Cantidad_Solicitada || 0), 0);
  const totalPickeado = lineas.reduce((acc, l) => acc + Number(l.Cantidad_Pickeada || 0), 0);
  const pickingPct = totalSolicitado > 0 ? Math.min(100, Math.round((totalPickeado / totalSolicitado) * 100)) : 0;

  const compromisoIso = parseDateIso(delivery?.Fecha_Compromiso);
  const isOverdue = Boolean(!isDespachado && compromisoIso && compromisoIso < todayIso);

  const posErrorMatch =
    hasSapError && delivery?.Observaciones
      ? delivery.Observaciones.match(/(?:pos(?:ición|icion)?\.?\s*)(\d+)/i)
      : null;
  const errorPosition = posErrorMatch ? Number(posErrorMatch[1]) : null;
  const hasGeneralSapError = hasSapError && errorPosition === null;

  const smCode = isDespachado ? 'C' : isConfirmed || isPicking ? 'B' : 'A';
  const smLabel = smCode === 'C' ? 'Concluida' : smCode === 'B' ? 'En proceso' : 'No iniciada';

  const handleRetrySap = async () => {
    if (!delivery || retrying) return;
    setRetrying(true);
    setError(null);
    setSuccessBanner(null);
    try {
      await OutboundService.retryDispatchToSap(delivery.IdEntrega);
      const updated = await OutboundService.getDeliveryById(delivery.IdEntrega);
      setDelivery(updated);
      if (updated.Estado === 'DESPACHADO') {
        setSuccessBanner(
          `Salida contabilizada correctamente en SAP${updated.Documento_SAP_PGI ? ` (Doc. ${updated.Documento_SAP_PGI})` : ''}.`
        );
      }
      if (onDispatched) onDispatched();
    } catch {
      try {
        const refreshed = await OutboundService.getDeliveryById(delivery.IdEntrega);
        setDelivery(refreshed);
        if (onDispatched) onDispatched();
      } catch {
        setError('No se pudo reintentar el envío a SAP. Intenta nuevamente.');
      }
    } finally {
      setRetrying(false);
    }
  };

  const renderHeaderStatusBadge = (estado?: string) => {
    switch (estado) {
      case 'PENDIENTE_PICKING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            <Clock size={12} aria-hidden="true" className="shrink-0" />
            Pendiente picking
          </span>
        );
      case 'EN_PICKING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 whitespace-nowrap">
            <PackageCheck size={12} aria-hidden="true" className="shrink-0" />
            En picking
          </span>
        );
      case 'PICKING_CONFIRMADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200 whitespace-nowrap">
            <CheckCircle2 size={12} aria-hidden="true" className="shrink-0" />
            Picking confirmado
          </span>
        );
      case 'DESPACHADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
            <Truck size={12} aria-hidden="true" className="shrink-0" />
            Despachado
          </span>
        );
      default:
        return null;
    }
  };

  const steps: StepItem[] = [
    {
      number: 1,
      title: 'Pedido venta',
      subtitle: 'SAP VA01',
      status: 'done'
    },
    {
      number: 2,
      title: 'Entrega salida',
      subtitle: 'SAP VL01N',
      status: 'done'
    },
    {
      number: 3,
      title: 'Pickeo bodega',
      subtitle: isConfirmed
        ? 'Completado'
        : isPicking
        ? `${totalPickeado}/${totalSolicitado} pickeado`
        : 'En preparación',
      status: isConfirmed ? 'done' : 'active'
    },
    {
      number: 4,
      title: 'Salida SAP (601)',
      subtitle: hasSapError
        ? 'Error SAP'
        : isDespachado
        ? delivery?.Documento_SAP_PGI || 'PGI contabilizado'
        : isConfirmed
        ? 'En cola SAP'
        : 'Pendiente PGI',
      status: isDespachado ? 'done' : hasSapError ? 'error' : isConfirmed ? 'waiting' : 'pending'
    },
    {
      number: 5,
      title: 'Emisión DTE',
      subtitle: hasDte
        ? `Folio ${delivery?.Folio_DTE}`
        : isDespachado
        ? 'Pendiente SII'
        : 'SAP IDCP / SII',
      status: hasDte ? 'done' : isDespachado ? 'waiting' : 'pending'
    }
  ];

  const completedStepsCount = steps.filter((s) => s.status === 'done').length;
  const fullAddress = [delivery?.Direccion_Destino, delivery?.Comuna].filter(Boolean).join(', ');

  return (
    <div
      className="fixed inset-0 m-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/55"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picking-modal-title"
        tabIndex={-1}
        className="bg-slate-50 rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-[1140px] max-h-[90vh] flex flex-col overflow-hidden outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CABECERA BALANCEADA: Identidad a la izquierda, Estado y Cierre a la derecha */}
        <div className="px-6 py-4 bg-white border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0"
              style={{ backgroundColor: 'var(--out-accent, #1d4ed8)' }}
              aria-hidden="true"
            >
              {isDespachado ? <Truck size={20} /> : <PackageCheck size={20} />}
            </div>

            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-400 block">
                Entrega de salida SAP
              </span>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-0.5">
                <h2
                  id="picking-modal-title"
                  className="text-lg font-bold text-slate-900 tracking-[-0.015em] leading-tight out-mono"
                >
                  #{delivery?.Numero_Entrega_SAP || deliveryId}
                </h2>
                {delivery && (
                  <span className="text-xs text-slate-500">
                    Doc. modelo{' '}
                    <strong className="out-mono font-semibold text-slate-700">
                      {delivery.Doc_Modelo || delivery.Pedido_Venta_SAP || '—'}
                    </strong>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="out-num">
                      {lineas.length} {lineas.length === 1 ? 'línea' : 'líneas'}
                    </span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="out-num">{totalSolicitado.toLocaleString('es-CL')} unid.</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {delivery && (
              <>
                {renderHeaderStatusBadge(delivery.Estado)}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg out-mono font-bold text-xs border ${
                    smCode === 'C'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : smCode === 'B'
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                  title={`Estatus Salida de Mercancías SAP (WBSTK): ${smCode} — ${smLabel}`}
                >
                  SM: {smCode}
                </span>
                <span className="h-6 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle de entrega"
              title="Cerrar (Esc)"
              className="out-focus p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* CUERPO SCROLLABLE */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            /* ESTADO CARGANDO: Skeleton proporcional */
            <div className="space-y-4" aria-busy="true" aria-label="Cargando detalle de expedición">
              <div className="bg-white rounded-xl border border-slate-200/90 p-5">
                <div className="grid grid-cols-5 gap-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-2">
                      <div className="out-skeleton w-8 h-8 rounded-full" />
                      <div className="out-skeleton h-3 w-20" />
                      <div className="out-skeleton h-2.5 w-14" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-2.5">
                    <div className="out-skeleton h-3 w-28" />
                    <div className="out-skeleton h-4 w-44" />
                    <div className="out-skeleton h-3 w-36" />
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex justify-between">
                  <div className="out-skeleton h-4 w-44" />
                  <div className="out-skeleton h-4 w-28" />
                </div>
                <div className="p-4 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="out-skeleton h-8 w-full" />
                  ))}
                </div>
              </div>
            </div>
          ) : error && !delivery ? (
            /* ESTADO ERROR DE CARGA */
            <div
              role="alert"
              className="py-12 px-6 bg-white rounded-xl border border-rose-200 flex flex-col items-center text-center gap-3"
            >
              <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertCircle size={22} aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">No se pudo cargar la entrega</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md">{error}</p>
              </div>
              <button
                type="button"
                onClick={loadDelivery}
                className="out-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reintentar
              </button>
            </div>
          ) : !delivery ? (
            <div className="py-14 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
              No se encontró la entrega solicitada.
            </div>
          ) : (
            <>
              {/* BANNERS DE FEEDBACK */}
              {successBanner && (
                <div
                  role="status"
                  aria-live="polite"
                  className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{successBanner}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSuccessBanner(null)}
                    aria-label="Cerrar notificación"
                    className="out-focus p-1 rounded text-emerald-700 hover:bg-emerald-100 cursor-pointer shrink-0"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}

              {(error || hasGeneralSapError) && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5"
                >
                  <AlertCircle size={15} className="shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
                  <div className="leading-relaxed">
                    <strong className="font-semibold">Detalle SAP: </strong>
                    {error ||
                      (delivery.Observaciones || '')
                        .replace(/^Error al contabilizar en SAP:\s*/i, '')
                        .trim() ||
                      'Error al contabilizar la salida en SAP. Presiona "Reintentar SAP" para ver el motivo exacto.'}
                  </div>
                </div>
              )}

              {/* SECCIÓN 1: LÍNEA DE PROGRESO (PASOS 1 AL 5) */}
              <section
                aria-label="Flujo de expedición SAP"
                className="bg-white rounded-xl border border-slate-200/90 shadow-sm px-5 py-4"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-500">
                    Flujo de expedición SAP
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 out-num">
                    {completedStepsCount} de 5 etapas completadas
                  </span>
                </div>

                <ol className="grid grid-cols-2 sm:grid-cols-5 gap-y-4 gap-x-2">
                  {steps.map((step, idx) => {
                    const isLast = idx === steps.length - 1;
                    const nextStep = !isLast ? steps[idx + 1] : null;

                    const renderConnector = () => {
                      if (isLast || !nextStep) return null;
                      if (step.status === 'done' && nextStep.status === 'done') {
                        return (
                          <span
                            aria-hidden="true"
                            className="hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-[2px] bg-emerald-500 rounded-full"
                          />
                        );
                      }
                      if (step.status === 'done' && nextStep.status === 'error') {
                        return (
                          <span
                            aria-hidden="true"
                            className="hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] border-t-2 border-dashed border-rose-300"
                          />
                        );
                      }
                      if (step.status === 'done' && nextStep.status === 'waiting') {
                        return (
                          <span
                            aria-hidden="true"
                            className="hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] border-t-2 border-dashed border-amber-300"
                          />
                        );
                      }
                      if (step.status === 'done' && nextStep.status === 'active') {
                        return (
                          <span
                            aria-hidden="true"
                            className="hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] border-t-2 border-dashed border-blue-300"
                          />
                        );
                      }
                      return (
                        <span
                          aria-hidden="true"
                          className="hidden sm:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-[2px] bg-slate-200 rounded-full"
                        />
                      );
                    };

                    return (
                      <li key={step.number} className="relative flex flex-col items-center text-center">
                        {renderConnector()}

                        <div
                          className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                            step.status === 'done'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : step.status === 'error'
                              ? 'bg-rose-600 text-white ring-4 ring-rose-100'
                              : step.status === 'waiting'
                              ? 'bg-amber-50 text-amber-700 border-2 border-amber-400 ring-4 ring-amber-50'
                              : step.status === 'active'
                              ? 'text-white ring-4 ring-blue-100 shadow-sm'
                              : 'bg-slate-50 text-slate-400 border border-slate-300'
                          }`}
                          style={
                            step.status === 'active'
                              ? { backgroundColor: 'var(--out-accent, #1d4ed8)' }
                              : undefined
                          }
                          aria-current={
                            step.status === 'active' || step.status === 'waiting' ? 'step' : undefined
                          }
                        >
                          {step.status === 'done' ? (
                            <Check size={15} strokeWidth={2.75} aria-hidden="true" />
                          ) : step.status === 'error' ? (
                            <AlertCircle size={15} strokeWidth={2.5} aria-hidden="true" />
                          ) : step.status === 'waiting' ? (
                            <Clock size={14} strokeWidth={2.5} aria-hidden="true" />
                          ) : (
                            <span className="out-num">{step.number}</span>
                          )}
                        </div>

                        <span
                          className={`mt-2 text-xs font-semibold leading-tight ${
                            step.status === 'pending'
                              ? 'text-slate-400'
                              : step.status === 'error'
                              ? 'text-rose-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {step.number}. {step.title}
                        </span>

                        {step.status === 'waiting' ? (
                          <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            {step.subtitle}
                          </span>
                        ) : step.status === 'error' ? (
                          <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            {step.subtitle}
                          </span>
                        ) : (
                          <span
                            className={`mt-0.5 text-[11px] out-mono leading-tight ${
                              step.status === 'done' && step.number >= 4
                                ? 'text-emerald-700 font-semibold'
                                : step.status === 'active'
                                ? 'text-blue-700 font-medium'
                                : 'text-slate-400'
                            }`}
                          >
                            {step.subtitle}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* SECCIÓN 2: 3 TARJETAS SIMÉTRICAS CON ICONOS Y JERARQUÍA CLARA */}
              <section
                aria-label="Resumen de la entrega"
                className="grid grid-cols-1 md:grid-cols-3 gap-4"
              >
                {/* Card 1: Destinatario y Cliente */}
                <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                        Destinatario
                      </span>
                      <p className="mt-1 text-[13px] font-bold text-slate-900 leading-snug">
                        {delivery.Destinatario || 'Sin destinatario'}
                      </p>
                      {fullAddress && (
                        <p className="mt-1 text-xs text-slate-500 flex items-start gap-1 leading-snug">
                          <MapPin size={12} className="text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{fullAddress}</span>
                        </p>
                      )}
                    </div>
                    <div
                      className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Building2 size={17} />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    {delivery.Codigo_Destinatario && (
                      <span>
                        Cód.{' '}
                        <strong className="out-mono font-semibold text-slate-700">
                          {delivery.Codigo_Destinatario}
                        </strong>
                      </span>
                    )}
                    {delivery.Solicitante && (
                      <span>
                        Solicitante{' '}
                        <strong className="out-mono font-semibold text-slate-700">
                          {delivery.Solicitante}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Card 2: Compromiso y Avance de Picking */}
                <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                        Compromiso de despacho
                      </span>
                      <div className="mt-1 flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[15px] font-bold out-mono ${
                            isOverdue ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {formatDate(delivery.Fecha_Compromiso)}
                        </span>
                        {isOverdue && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Vencida
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Creada el{' '}
                        <span className="out-mono font-medium text-slate-700">
                          {formatDate(delivery.Fecha_Creacion)}
                        </span>
                      </p>
                    </div>
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        isOverdue
                          ? 'bg-rose-50 text-rose-600 border-rose-100'
                          : 'bg-sky-50 text-sky-600 border-sky-100'
                      }`}
                      aria-hidden="true"
                    >
                      <Calendar size={17} />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Avance de picking</span>
                      <span className="out-mono font-semibold text-slate-800">
                        {totalPickeado.toLocaleString('es-CL')} / {totalSolicitado.toLocaleString('es-CL')}{' '}
                        <span className="text-slate-400 font-normal">({pickingPct}%)</span>
                      </span>
                    </div>
                    <div
                      className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={pickingPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Avance de picking"
                    >
                      <div
                        className={`h-full rounded-full transition-all ${
                          pickingPct >= 100
                            ? 'bg-emerald-500'
                            : pickingPct > 0
                            ? 'bg-sky-500'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${pickingPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Card 3: Documentación SAP y DTE */}
                <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                        Documentación SAP y DTE
                      </span>
                      <p className="mt-1 text-xs text-slate-500">
                        {hasDte
                          ? 'Expedición con documento tributario emitido'
                          : isDespachado
                          ? 'Salida contabilizada · DTE pendiente'
                          : 'Sin documentos contabilizados aún'}
                      </p>
                    </div>
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        hasSapError
                          ? 'bg-rose-50 text-rose-600 border-rose-100'
                          : hasDte
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                          : 'bg-amber-50 text-amber-600 border-amber-100'
                      }`}
                      aria-hidden="true"
                    >
                      <FileText size={17} />
                    </div>
                  </div>

                  <dl className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Doc. SAP (PGI 601)</dt>
                      <dd>
                        {delivery.Documento_SAP_PGI ? (
                          <span className="out-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            {delivery.Documento_SAP_PGI}
                          </span>
                        ) : hasSapError ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                            <AlertCircle size={11} aria-hidden="true" />
                            Error SAP
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Pendiente</span>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Guía despacho (DTE 52)</dt>
                      <dd>
                        {hasDte ? (
                          <span className="out-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            {delivery.Folio_DTE}
                          </span>
                        ) : isDespachado ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                            <Clock size={10} aria-hidden="true" />
                            Pendiente emisión
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">En espera de picking</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* SECCIÓN 3: TABLA DE MATERIALES */}
              <section
                aria-label={isDespachado ? 'Materiales despachados' : 'Detalle de materiales a pickear'}
                className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden"
              >
                <div className="px-4 py-3 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Layers size={15} className="text-slate-500 shrink-0" aria-hidden="true" />
                    <h3 className="text-[13px] font-semibold text-slate-900">
                      {isDespachado ? 'Materiales despachados' : 'Materiales a pickear'}
                    </h3>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 out-num">
                      {lineas.length} {lineas.length === 1 ? 'línea' : 'líneas'}
                    </span>
                  </div>

                  <span className="text-xs text-slate-500 out-num">
                    Total:{' '}
                    <strong className="out-mono font-semibold text-slate-800">
                      {totalPickeado.toLocaleString('es-CL')} / {totalSolicitado.toLocaleString('es-CL')}
                    </strong>{' '}
                    unidades
                  </span>
                </div>

                {lineas.length === 0 ? (
                  <div className="py-10 px-4 text-center text-xs text-slate-500">
                    Esta entrega no registra líneas de materiales asociadas.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="out-table text-[13px]">
                      <thead>
                        <tr>
                          <th className="py-2.5 px-3 text-center w-14">Pos</th>
                          <th className="py-2.5 px-3 text-left">Material</th>
                          <th className="py-2.5 px-4 text-left">Descripción</th>
                          <th className="py-2.5 px-3 text-right">Solicitado</th>
                          <th className="py-2.5 px-3 text-right">Pickeado</th>
                          <th className="py-2.5 px-3 text-left">Lote SAP</th>
                          <th className="py-2.5 px-4 text-right">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineas.map((linea) => {
                          const qtyReq = Number(linea.Cantidad_Solicitada || 0);
                          const qtyPicked = Number(linea.Cantidad_Pickeada || 0);
                          const completado = qtyPicked >= qtyReq && qtyReq > 0;
                          const uom = formatUom(linea.Unidad_Medida);
                          const hasSapRowError =
                            errorPosition !== null && Number(errorPosition) === Number(linea.Posicion);

                          return (
                            <React.Fragment key={linea.IdDetalle}>
                              <tr
                                className={
                                  hasSapRowError
                                    ? 'bg-rose-50/30 border-l-2 border-l-rose-500'
                                    : 'hover:bg-slate-50/70 transition-colors'
                                }
                              >
                                <td className="py-3 px-3 text-center out-mono text-xs text-slate-400">
                                  {linea.Posicion}
                                </td>

                                <td className="py-3 px-3 out-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                                  {linea.Codigo_Material}
                                </td>

                                <td className="py-3 px-4 text-xs font-medium text-slate-800 leading-snug">
                                  {linea.Descripcion_Material}
                                </td>

                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <span className="out-num font-semibold text-slate-900">
                                    {qtyReq.toLocaleString('es-CL')}
                                  </span>
                                  <span className="ml-1 text-[11px] text-slate-400 font-medium">{uom}</span>
                                </td>

                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <span
                                    className={`out-num font-semibold ${
                                      completado
                                        ? 'text-emerald-700'
                                        : qtyPicked > 0
                                        ? 'text-sky-700'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {qtyPicked.toLocaleString('es-CL')}
                                  </span>
                                  <span className="ml-1 text-[11px] text-slate-400 font-medium">{uom}</span>
                                </td>

                                <td className="py-3 px-3 whitespace-nowrap">
                                  {linea.Lote_SAP ? (
                                    <span
                                      className={`inline-flex items-center out-mono text-xs font-semibold px-2 py-0.5 rounded border ${
                                        hasSapRowError
                                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                                          : 'bg-slate-50 text-slate-800 border-slate-200'
                                      }`}
                                    >
                                      {linea.Lote_SAP}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-slate-400 italic">Sin asignar</span>
                                  )}
                                </td>

                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  {hasSapRowError ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                      <AlertCircle size={11} aria-hidden="true" />
                                      Error SAP
                                    </span>
                                  ) : linea.Estado_Item === 'PICKEADO' || completado || isConfirmed ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 size={11} aria-hidden="true" />
                                      Pickeado
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      <Clock size={11} aria-hidden="true" />
                                      Pendiente
                                    </span>
                                  )}
                                </td>
                              </tr>

                              {hasSapRowError && (
                                <tr className="bg-rose-50/40 border-l-2 border-l-rose-500">
                                  <td colSpan={7} className="py-2.5 px-4 text-xs text-slate-700">
                                    <div className="flex items-start gap-2">
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 shrink-0">
                                        <AlertCircle size={13} aria-hidden="true" />
                                        Detalle SAP:
                                      </span>
                                      <span>
                                        {(delivery.Observaciones || '').replace(
                                          /^Error al contabilizar en SAP:\s*/i,
                                          ''
                                        )}
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* PIE DEL MODAL */}
        <div className="px-6 py-3.5 bg-white border-t border-slate-200/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Contexto operativo a la izquierda */}
          <div className="flex items-center gap-2 text-xs min-w-0">
            {isDespachado && hasDte ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
                Despachado en SAP y guía DTE {delivery?.Folio_DTE} emitida
              </span>
            ) : isDespachado ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600" aria-hidden="true" />
                Contabilizado en SAP
                {delivery?.Documento_SAP_PGI && (
                  <span className="out-mono font-semibold text-slate-900">
                    ({delivery.Documento_SAP_PGI})
                  </span>
                )}
                <span className="text-slate-300">·</span>
                <span className="text-amber-700 font-medium">Guía DTE 52 pendiente de emisión</span>
              </span>
            ) : isConfirmed && hasSapError ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
                <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
                Picking confirmado con error al contabilizar en SAP
              </span>
            ) : isConfirmed ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <Clock size={14} className="shrink-0 text-amber-600" aria-hidden="true" />
                Picking 100% confirmado · En cola de sincronización SAP
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Clock size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                En espera de confirmación de picking vía API / Worker
              </span>
            )}
          </div>

          {/* Acciones a la derecha */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isConfirmed && !isDespachado && hasSapError && (
              <button
                type="button"
                onClick={handleRetrySap}
                disabled={retrying}
                aria-busy={retrying}
                className="out-btn-primary out-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold shadow-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                <RefreshCw size={13} className={retrying ? 'animate-spin' : ''} aria-hidden="true" />
                {retrying ? 'Reintentando...' : 'Reintentar SAP'}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="out-focus px-4 h-9 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

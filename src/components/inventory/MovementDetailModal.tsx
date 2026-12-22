import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  Copy,
  Check
} from 'lucide-react';
import { AdjustmentHeader, AdjustmentDetail } from '../../hooks/useInventoryData';
import { getWarehouseInfo, getWarehouseLinea } from '../../constants/warehouses';
import { formatDbDate, formatDbTime } from '../../utils/dateFormat';

interface MovementDetailModalProps {
  header: AdjustmentHeader;
  detalle: AdjustmentDetail;
  onClose: () => void;
}

interface MovementMeta {
  category: string;
  direction: 'in' | 'out' | 'neutral';
}

const MOVEMENT_META_MAP: Record<string, MovementMeta> = {
  '311': { category: 'Traspaso de almacén', direction: 'neutral' },
  '312': { category: 'Anulación de traspaso', direction: 'neutral' },
  '321': { category: 'Cambio de estado', direction: 'neutral' },
  '322': { category: 'Cambio de estado', direction: 'neutral' },
  '343': { category: 'Cambio de estado', direction: 'neutral' },
  '344': { category: 'Cambio de estado', direction: 'neutral' },
  '349': { category: 'Cambio de estado', direction: 'neutral' },
  '350': { category: 'Cambio de estado', direction: 'neutral' },
  '309': { category: 'Conversión de material', direction: 'neutral' },
  '331': { category: 'Muestreo ISP', direction: 'out' },
  '332': { category: 'Anulación de muestra', direction: 'in' },
  '333': { category: 'Muestreo ISP', direction: 'out' },
  '555': { category: 'Merma / Desguace', direction: 'out' },
  '556': { category: 'Anulación de merma', direction: 'in' },
  '511': { category: 'Entrada especial', direction: 'in' },
  '711': { category: 'Conteo cíclico', direction: 'out' },
  '712': { category: 'Conteo cíclico', direction: 'in' },
  '717': { category: 'Conteo cíclico', direction: 'out' },
  '718': { category: 'Conteo cíclico', direction: 'in' }
};

const normalizeStockLabel = (raw?: string | null) => {
  const upper = String(raw || '').trim().toUpperCase();
  if (!upper || upper === 'UNDEFINED' || upper === 'NULL') return null;
  if (upper.includes('BLOQ')) {
    return {
      key: 'BLOQUEADO',
      label: 'Bloqueado',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  if (upper.includes('CALID')) {
    return {
      key: 'CALIDAD',
      label: 'Control de calidad',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  return {
    key: 'LIBRE',
    label: 'Libre utilización',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };
};

const formatUnits = (val: number) =>
  Number(val || 0).toLocaleString('es-CL', { maximumFractionDigits: 3 });

export const MovementDetailModal: React.FC<MovementDetailModalProps> = ({
  header,
  detalle,
  onClose
}) => {
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const estadoUpper = String(header.Estado_SAP || '').trim().toUpperCase();
  const isExitoso =
    estadoUpper === 'PROCESADO' ||
    estadoUpper === 'PROCESADO_SAP' ||
    estadoUpper === 'EXITOSO' ||
    estadoUpper === 'COMPLETADO' ||
    estadoUpper === 'SINCRONIZADO';
  const isRechazado = estadoUpper === 'RECHAZADO';
  const isError = isRechazado || estadoUpper.includes('ERROR') || estadoUpper.includes('FALLO');

  const movCode = String(detalle.Tipo_Movimiento || '').trim();
  const movMeta: MovementMeta = MOVEMENT_META_MAP[movCode] || {
    category: 'Movimiento de inventario',
    direction: Number(detalle.Cantidad || 0) < 0 ? 'out' : 'neutral'
  };

  const absQty = Math.abs(Number(detalle.Cantidad || 0));
  const qtyDisplay =
    movMeta.direction === 'out'
      ? `−${formatUnits(absQty)} UN`
      : movMeta.direction === 'in'
      ? `+${formatUnits(absQty)} UN`
      : `${formatUnits(absQty)} UN`;

  const qtyColorClass =
    movMeta.direction === 'out'
      ? 'text-rose-600'
      : movMeta.direction === 'in'
      ? 'text-emerald-600'
      : 'text-slate-900';

  const fechaFmt = formatDbDate(header.Fecha_Creacion);
  const horaFmt = formatDbTime(header.Fecha_Creacion, true);

  let errorText = header.Mensaje_Error_SAP || '';
  if (!errorText && header.logsSap && header.logsSap.length > 0) {
    const ultimoLog = header.logsSap[header.logsSap.length - 1];
    if (ultimoLog.Respuesta_SAP) {
      try {
        const res = JSON.parse(ultimoLog.Respuesta_SAP);
        if (res.mensajes && Array.isArray(res.mensajes) && res.mensajes.length > 0) {
          errorText = res.mensajes
            .map((m: any) => (m.tipo ? `[${m.tipo}] ${m.mensaje}` : m.mensaje || String(m)))
            .join(' · ');
        } else if (res.error) {
          errorText = res.error;
        }
      } catch {
        errorText = ultimoLog.Respuesta_SAP;
      }
    }
  }

  const lineaModal =
    getWarehouseLinea(detalle.Almacen_Origen) ||
    getWarehouseLinea(detalle.Almacen_Destino) ||
    (header.Linea_Negocio === 'FP' || header.Linea_Negocio === 'INT' ? header.Linea_Negocio : null);
  const lineaLabel =
    lineaModal === 'INT'
      ? 'Intermediación'
      : lineaModal === 'FP'
      ? 'Farmacias Privadas'
      : null;

  const almOrigen = (detalle.Almacen_Origen || '').trim();
  const almDestino = (detalle.Almacen_Destino || '').trim();
  const isWarehouseTransfer = Boolean(almOrigen && almDestino && almOrigen !== almDestino);
  const singleAlmacen = almOrigen || almDestino;
  const infoOrigen = getWarehouseInfo(almOrigen);
  const infoDestino = getWarehouseInfo(almDestino);
  const infoSingle = getWarehouseInfo(singleAlmacen);

  const stockOrigen = normalizeStockLabel((detalle as any).StockOrigen || (detalle as any).stockorigen);
  const stockDestino = normalizeStockLabel(
    (detalle as any).StockDestino ||
      (detalle as any).stockdestino ||
      (movCode === '311' ? 'LIBRE' : null)
  );
  const isStatusChange = Boolean(stockOrigen && stockDestino && stockOrigen.key !== stockDestino.key);
  const singleStock = stockDestino || stockOrigen;

  const handleCopyDoc = async () => {
    if (!header.Documento_SAP_Ref) return;
    try {
      await navigator.clipboard.writeText(header.Documento_SAP_Ref);
      setCopiedDoc(true);
      setTimeout(() => setCopiedDoc(false), 1600);
    } catch {
      // Clipboard no disponible
    }
  };

  return (
    <div
      className={`fixed inset-0 m-0 z-[9999] flex justify-end bg-slate-900/45 backdrop-blur-[2px] transition-opacity duration-200 font-sans [&_*]:font-sans ${
        entered ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="movement-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[560px] h-full bg-slate-50 border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden transition-transform duration-200 ease-out motion-reduce:transition-none ${
          entered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Cabecera limpia y directa */}
        <header className="px-6 py-4 bg-white border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap text-xs font-medium text-slate-500">
              <span>{movMeta.category}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="!font-mono text-slate-600">Mov. {movCode || '—'}</span>
              {lineaLabel && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>{lineaLabel}</span>
                </>
              )}
            </div>

            <div className="mt-1.5 flex items-center gap-2.5 flex-wrap">
              <h2
                id="movement-drawer-title"
                className="!font-mono text-lg font-bold text-slate-900 tracking-tight leading-none"
              >
                {header.Nro_Ajuste}
              </h2>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isExitoso
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isRechazado
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : isError
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isExitoso
                      ? 'bg-emerald-600'
                      : isRechazado
                      ? 'bg-orange-500'
                      : isError
                      ? 'bg-rose-600'
                      : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                {isExitoso
                  ? 'Contabilizado'
                  : isRechazado
                  ? 'Supervisión'
                  : isError
                  ? 'Error SAP'
                  : 'Pendiente SAP'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de detalle"
            title="Cerrar (Esc)"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {/* Cuerpo: 4 bloques lógicos en orden natural (Producto -> Bodega -> SAP -> Motivo) */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3.5">
          {/* Alerta SAP (solo si hubo error o rechazo) */}
          {(isError || errorText) && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-900"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 leading-relaxed">
                <strong className="font-semibold text-rose-800">Detalle SAP: </strong>
                <span className="break-words">
                  {errorText || 'SAP reportó un inconveniente al contabilizar este movimiento.'}
                </span>
              </div>
            </div>
          )}

          {/* 1. PRODUCTO */}
          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] font-bold uppercase tracking-[0.05em] text-slate-500">
              1. Producto
            </div>
            <dl className="px-4 divide-y divide-slate-100 text-[13px]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Material</dt>
                <dd className="!font-mono font-bold text-slate-900 tabular-nums">
                  {detalle.Codigo_Material}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Lote SAP</dt>
                <dd>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 !font-mono text-xs font-semibold text-slate-900 uppercase">
                    {detalle.Lote_SAP || 'Sin lote'}
                  </span>
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Cantidad</dt>
                <dd className={`!font-mono text-sm font-bold tabular-nums ${qtyColorClass}`}>
                  {qtyDisplay}
                </dd>
              </div>
            </dl>
          </section>

          {/* 2. MOVIMIENTO EN BODEGA */}
          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] font-bold uppercase tracking-[0.05em] text-slate-500">
              2. Movimiento en bodega
            </div>
            <dl className="px-4 divide-y divide-slate-100 text-[13px]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium shrink-0">
                  {isWarehouseTransfer ? 'Traslado' : 'Almacén'}
                </dt>
                <dd className="text-right font-semibold text-slate-900 flex items-center justify-end gap-1.5 flex-wrap">
                  {isWarehouseTransfer ? (
                    <>
                      <span className="!font-mono">{almOrigen}</span>
                      {infoOrigen?.name && (
                        <span className="text-xs font-normal text-slate-500">({infoOrigen.name})</span>
                      )}
                      <ArrowRight size={13} className="text-blue-600 shrink-0" aria-hidden="true" />
                      <span className="!font-mono">{almDestino}</span>
                      {infoDestino?.name && (
                        <span className="text-xs font-normal text-slate-500">({infoDestino.name})</span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="!font-mono">{singleAlmacen || '—'}</span>
                      {infoSingle?.name && (
                        <span className="text-xs font-normal text-slate-500">· {infoSingle.name}</span>
                      )}
                    </>
                  )}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium shrink-0">
                  {isStatusChange ? 'Cambio de stock' : 'Tipo de stock'}
                </dt>
                <dd className="flex items-center justify-end gap-1.5 flex-wrap">
                  {isStatusChange && stockOrigen && stockDestino ? (
                    <>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stockOrigen.pillClass}`}
                      >
                        {stockOrigen.label}
                      </span>
                      <ArrowRight size={12} className="text-slate-400 shrink-0" aria-hidden="true" />
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stockDestino.pillClass}`}
                      >
                        {stockDestino.label}
                      </span>
                    </>
                  ) : singleStock ? (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${singleStock.pillClass}`}
                    >
                      {singleStock.label}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Centro SAP</dt>
                <dd className="!font-mono font-semibold text-slate-900 tabular-nums">
                  {header.Centro || '6000'}
                </dd>
              </div>
            </dl>
          </section>

          {/* 3. RESPALDO SAP Y REGISTRO */}
          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] font-bold uppercase tracking-[0.05em] text-slate-500">
              3. Respaldo SAP y registro
            </div>
            <dl className="px-4 divide-y divide-slate-100 text-[13px]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Documento SAP</dt>
                <dd>
                  {header.Documento_SAP_Ref ? (
                    <button
                      type="button"
                      onClick={handleCopyDoc}
                      title="Copiar documento SAP"
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 !font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <span>{header.Documento_SAP_Ref}</span>
                      {copiedDoc ? (
                        <Check size={12} className="text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy size={12} className="text-blue-600/80" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">Pendiente</span>
                  )}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Fecha y hora</dt>
                <dd className="!font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {fechaFmt}
                  {horaFmt ? ` · ${horaFmt}` : ''}
                </dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 font-medium">Operador</dt>
                <dd className="text-xs font-semibold text-slate-900 uppercase">
                  {header.Usuario_OL || '—'}
                </dd>
              </div>

              {detalle.Numero_OC && (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 font-medium">Orden de compra</dt>
                  <dd className="!font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {detalle.Numero_OC}
                    {detalle.Posicion_OC ? (
                      <span className="text-slate-400 font-normal"> · Pos. {detalle.Posicion_OC}</span>
                    ) : null}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* 4. MOTIVO / OBSERVACIONES (SEPARADO) */}
          <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] font-bold uppercase tracking-[0.05em] text-slate-500">
              4. Motivo / Observaciones
            </div>
            <div className="px-4 py-3">
              {detalle.Motivo ? (
                <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {detalle.Motivo}
                </p>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Sin observaciones registradas.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Footer limpio */}
        <footer className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold min-w-0">
            {isExitoso ? (
              <>
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" aria-hidden="true" />
                <span className="text-emerald-700 truncate">
                  Contabilizado en SAP
                  {header.Documento_SAP_Ref ? (
                    <> · Doc. <span className="!font-mono">{header.Documento_SAP_Ref}</span></>
                  ) : null}
                </span>
              </>
            ) : isError ? (
              <>
                <AlertCircle size={15} className="text-rose-600 shrink-0" aria-hidden="true" />
                <span className="text-rose-700 truncate">Requiere revisión en SAP</span>
              </>
            ) : (
              <>
                <Clock size={15} className="text-amber-600 shrink-0" aria-hidden="true" />
                <span className="text-amber-800 truncate">Pendiente de contabilización SAP</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-xs font-semibold text-slate-700 shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
          >
            Cerrar
          </button>
        </footer>
      </aside>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { X, CheckCircle2, Clock, PackageCheck, Copy, Check } from 'lucide-react';

export interface PreAvisoLine {
  preAvisoId: string;
  provider: string;
  lineNo: number;
  poNumber: string;
  productCode: string;
  batch: string;
  expDate: string;
  receptionDate: string;
  rawReceptionDate?: string;
  createdDate?: string;
  createdTime?: string;
  rawCreatedAt?: string;
  qty: number;
  qtyExpected: number;
  qtyReceived: number;
  uom: string;
  status: string;
  badge: string;
  estadoFisico: string;
}

interface PreavisoDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPreAvisoId: string | null;
  lines: PreAvisoLine[];
  lineaNegocioLabel?: string;
}

export const PreavisoDetailModal: React.FC<PreavisoDetailModalProps> = ({
  isOpen,
  onClose,
  selectedPreAvisoId,
  lines,
  lineaNegocioLabel
}) => {
  const [copiedPo, setCopiedPo] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const currentLines = useMemo(
    () => (selectedPreAvisoId ? lines.filter((l) => l.preAvisoId === selectedPreAvisoId) : []),
    [lines, selectedPreAvisoId]
  );

  if (!isOpen || !selectedPreAvisoId) return null;

  const activePA = currentLines[0];

  // Cálculo robusto del estado del pedido (soporta mayúsculas y validación de cantidades)
  const isCompleta =
    activePA?.estadoFisico?.toUpperCase() === 'COMPLETA' ||
    (currentLines.length > 0 &&
      currentLines.every(
        (l) => l.qty <= 0 || (l.qtyReceived >= l.qtyExpected && l.qtyExpected > 0)
      ));

  const isParcial =
    !isCompleta &&
    (activePA?.estadoFisico?.toUpperCase() === 'PARCIAL' ||
      currentLines.some((l) => (l.qtyReceived || 0) > 0));

  const isPendiente = !isCompleta && !isParcial;

  const totalExpected = currentLines.reduce((acc, l) => acc + Number(l.qtyExpected || 0), 0);
  const totalReceived = currentLines.reduce((acc, l) => acc + Number(l.qtyReceived || 0), 0);
  const totalPending = currentLines.reduce((acc, l) => acc + Math.max(0, Number(l.qty ?? 0)), 0);
  const progressPercent =
    totalExpected > 0
      ? Math.min(100, Math.round((totalReceived / totalExpected) * 100))
      : isCompleta
      ? 100
      : 0;

  const uniquePos = Array.from(
    new Set(currentLines.map((l) => l.poNumber).filter((po) => po && po !== '-'))
  );
  const singlePo = uniquePos.length === 1 ? uniquePos[0] : null;

  const handleCopyPo = () => {
    if (!singlePo) return;
    navigator.clipboard?.writeText(singlePo).catch(() => {});
    setCopiedPo(true);
    setTimeout(() => setCopiedPo(false), 1600);
  };

  const overallBadge = isCompleta
    ? {
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500',
        label: 'Recibido en OL'
      }
    : isParcial
    ? {
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
        label: 'Recepción parcial'
      }
    : {
        pill: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-500',
        label: 'Pendiente recepción'
      };

  const steps = isParcial
    ? [
        {
          id: 'pendiente',
          label: 'Pendiente recepción',
          sub: 'Pre-aviso registrado',
          state: 'done' as const
        },
        {
          id: 'parcial',
          label: 'Recepción parcial',
          sub: `${progressPercent}% ingresado en OL`,
          state: 'warning' as const
        },
        {
          id: 'recibido',
          label: 'Recibido en OL',
          sub: 'Pendiente cierre total',
          state: 'idle' as const
        }
      ]
    : [
        {
          id: 'pendiente',
          label: 'Pendiente recepción',
          sub: 'Pre-aviso registrado',
          state: isCompleta ? ('done' as const) : ('active' as const)
        },
        {
          id: 'recibido',
          label: 'Recibido en OL',
          sub: isCompleta ? 'Recepción completada' : 'Esperando ingreso físico',
          state: isCompleta ? ('done' as const) : ('idle' as const)
        }
      ];

  return (
    <div
      className="fixed inset-0 z-50 m-0 flex justify-end bg-slate-900/40 backdrop-blur-[2px] font-sans [&_*]:font-sans animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preaviso-drawer-title"
    >
      {/* Panel deslizable derecho */}
      <div
        className="w-full max-w-[940px] h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Tira de 4 referencias */}
        <header className="px-6 pt-5 pb-4 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Pre-aviso de llegada
                {lineaNegocioLabel ? ` · ${lineaNegocioLabel}` : ''}
              </p>
              <div className="flex items-center flex-wrap gap-2">
                <h2
                  id="preaviso-drawer-title"
                  className="!font-mono text-xl font-bold text-slate-900 tracking-tight"
                >
                  {selectedPreAvisoId}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${overallBadge.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${overallBadge.dot}`} />
                  {overallBadge.label}
                </span>
                {activePA?.createdDate && activePA.createdDate !== 'N/A' && (
                  <span className="!font-mono text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                    Creado: {activePA.createdDate}
                    {activePA.createdTime ? ` · ${activePA.createdTime}` : ''}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Cerrar detalle de preaviso"
            >
              <X size={18} />
            </button>
          </div>

          {/* Tira limpia de 4 referencias */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Proveedor (RUT)
              </span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {activePA?.provider || '—'}
              </span>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Pedido de compra (PC)
              </span>
              {singlePo ? (
                <button
                  type="button"
                  onClick={handleCopyPo}
                  className="inline-flex items-center gap-1.5 !font-mono text-[13px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                  title="Copiar Pedido de Compra"
                >
                  {singlePo}
                  {copiedPo ? (
                    <Check size={12} className="text-emerald-600" />
                  ) : (
                    <Copy size={12} className="text-blue-400" />
                  )}
                </button>
              ) : uniquePos.length > 1 ? (
                <span className="text-[13px] font-semibold text-slate-900">
                  {uniquePos.length} pedidos
                </span>
              ) : (
                <span className="!font-mono text-[13px] font-semibold text-slate-400">—</span>
              )}
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Fecha recepción est.
              </span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {activePA?.receptionDate || '—'}
              </span>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Avance declarado
              </span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {totalReceived.toLocaleString('es-CL')} / {totalExpected.toLocaleString('es-CL')} UN
              </span>
            </div>
          </div>
        </header>

        {/* Cuerpo deslizable */}
        <div className="flex-1 overflow-y-auto bg-slate-50/80 px-6 py-5 space-y-4">
          {/* Bloque 1: Estado del pedido */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="text-[13px] font-semibold text-slate-900 truncate">
                  Estado del pedido
                </h3>
              </div>

              <span className="!font-mono text-[11.5px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                {progressPercent}% recibido
              </span>
            </div>

            <div className="p-5">
              <div className="flex items-start justify-between gap-2 max-w-2xl mx-auto">
                {steps.map((step, index) => {
                  const isLast = index === steps.length - 1;
                  const circleClasses =
                    step.state === 'done'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : step.state === 'warning'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : step.state === 'active'
                      ? 'bg-blue-600 text-white border-blue-600 ring-4 ring-blue-50'
                      : 'bg-white text-slate-400 border-slate-300';

                  const labelClasses =
                    step.state === 'done'
                      ? 'text-emerald-700'
                      : step.state === 'warning'
                      ? 'text-amber-800'
                      : step.state === 'active'
                      ? 'text-blue-700'
                      : 'text-slate-400';

                  const lineFilled =
                    (index === 0 && !isPendiente) || (index === 1 && isCompleta);
                  const lineColor =
                    index === 0 && isParcial ? 'bg-amber-400' : 'bg-emerald-500';

                  return (
                    <React.Fragment key={step.id}>
                      <div className="flex flex-col items-center text-center min-w-[120px] sm:min-w-[148px]">
                        <div
                          className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-colors ${circleClasses}`}
                        >
                          {step.state === 'done' ? (
                            <CheckCircle2 size={18} aria-hidden="true" />
                          ) : step.state === 'warning' ? (
                            <Clock size={17} aria-hidden="true" />
                          ) : step.state === 'active' ? (
                            <Clock size={17} aria-hidden="true" />
                          ) : (
                            <PackageCheck size={17} aria-hidden="true" />
                          )}
                        </div>
                        <span className={`mt-2 text-xs font-semibold ${labelClasses}`}>
                          {step.label}
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          {step.sub}
                        </span>
                      </div>

                      {!isLast && (
                        <div className="flex-1 pt-4 px-1">
                          <div className="h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                lineFilled ? lineColor : 'bg-transparent'
                              }`}
                              style={{ width: lineFilled ? '100%' : '0%' }}
                            />
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bloque 2: Resumen de productos declarados (9 columnas originales intactas) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <h3 className="text-[13px] font-semibold text-slate-900 truncate">
                  Resumen de productos declarados
                </h3>
              </div>

              <span className="!font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                {currentLines.length} {currentLines.length === 1 ? 'posición' : 'posiciones'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                    <th className="py-2.5 px-3 text-left whitespace-nowrap">Posición</th>
                    <th className="py-2.5 px-3 text-left whitespace-nowrap">Pedido Compra</th>
                    <th className="py-2.5 px-3 text-left whitespace-nowrap">Material</th>
                    <th className="py-2.5 px-3 text-left whitespace-nowrap">Lote</th>
                    <th className="py-2.5 px-3 text-left whitespace-nowrap">F. Vencimiento</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Cant. Orig.</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Recibido</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Pendiente</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Recepción OL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentLines.map((line, idx) => {
                    const lineRecibida =
                      line.qty <= 0 ||
                      (line.qtyReceived >= line.qtyExpected && line.qtyExpected > 0);
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 !font-mono font-semibold text-slate-600 whitespace-nowrap">
                          {line.lineNo !== undefined && line.lineNo !== null
                            ? String(line.lineNo).padStart(3, '0')
                            : '—'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 !font-mono font-semibold text-[11px]">
                            {line.poNumber}
                          </span>
                        </td>
                        <td className="py-3 px-3 !font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {line.productCode}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 !font-mono font-medium text-slate-700 uppercase">
                            {line.batch || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 !font-mono text-slate-600 whitespace-nowrap">
                          {line.expDate || '—'}
                        </td>
                        <td className="py-3 px-3 text-right !font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {Number(line.qtyExpected || 0).toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-3 px-3 text-right !font-mono font-semibold whitespace-nowrap ${
                            line.qtyReceived > 0 ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {Number(line.qtyReceived || 0).toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-3 px-3 text-right !font-mono font-semibold whitespace-nowrap ${
                            line.qty > 0 ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          {Number(line.qty ?? 0).toLocaleString('es-CL')}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              lineRecibida
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                lineRecibida ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                              aria-hidden="true"
                            />
                            {lineRecibida ? 'Recibido en OL' : 'Pendiente'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {currentLines.length > 1 && (
                  <tfoot>
                    <tr className="bg-slate-50/90 border-t border-slate-200 font-semibold text-slate-800">
                      <td colSpan={5} className="py-2.5 px-3 text-right text-[11px] uppercase tracking-wider text-slate-500">
                        Totales
                      </td>
                      <td className="py-2.5 px-3 text-right !font-mono text-slate-900">
                        {totalExpected.toLocaleString('es-CL')}
                      </td>
                      <td className="py-2.5 px-3 text-right !font-mono text-emerald-700">
                        {totalReceived.toLocaleString('es-CL')}
                      </td>
                      <td className="py-2.5 px-3 text-right !font-mono text-amber-700">
                        {totalPending.toLocaleString('es-CL')}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </div>

        {/* Footer fijo */}
        <footer className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-400">
            Pre-aviso <span className="!font-mono text-slate-600">{selectedPreAvisoId}</span>
            {activePA?.provider ? ` · Prov. ${activePA.provider}` : ''}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
};

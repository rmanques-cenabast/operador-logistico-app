import React, { useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy, Loader2, Paperclip } from 'lucide-react';
import { ArrivalOrder } from '../ArrivalDetailModal';
import { formatDbDate, formatDbTime } from '../../../utils/dateFormat';

interface ArrivalProductsSummaryProps {
  lines: ArrivalOrder[];
  documentsMap?: Record<string, any[]>;
  attachingDocKey?: string | null;
  attachedDocSAPs?: Set<string>;
  onAdjuntarDocASap?: (doc: any, docSAP: string) => Promise<void>;
}

const SPANISH_MONTHS: Record<string, string> = {
  ene: '01', feb: '02', mar: '03', abr: '04', may: '05', jun: '06',
  jul: '07', ago: '08', sep: '09', sept: '09', oct: '10', nov: '11', dic: '12'
};

/**
 * Normaliza fechas provenientes del preaviso ("13 nov 2030") o de SQL/ISO ("2030-11-13")
 * al formato consistente DD-MM-YYYY para mostrar y comparar sin falsos positivos.
 */
const normalizeDisplayDate = (value?: string | Date | null): string => {
  if (!value) return '-';
  const raw = String(value).trim();
  if (!raw || raw === '-' || raw === 'N/A') return '-';

  // Ya está en DD-MM-YYYY
  if (/^\d{2}-\d{2}-\d{4}$/.test(raw)) return raw;

  // Formato es-ES corto: "13 nov 2030" / "13 nov. 2030" / "13 nov, 2030"
  const esMatch = raw.toLowerCase().match(/^(\d{1,2})\s+([a-záéíóú]+)\.?,?\s+(\d{4})$/);
  if (esMatch) {
    const [, d, mon, y] = esMatch;
    const mm = SPANISH_MONTHS[mon];
    if (mm) return `${d.padStart(2, '0')}-${mm}-${y}`;
  }

  return formatDbDate(raw, raw);
};

const normVal = (v?: string | null) => String(v || '').trim().toUpperCase();

export const ArrivalProductsSummary: React.FC<ArrivalProductsSummaryProps> = ({
  lines,
  documentsMap = {},
  attachingDocKey,
  attachedDocSAPs,
  onAdjuntarDocASap
}) => {
  const [copiedMigo, setCopiedMigo] = useState<string | null>(null);

  const handleCopyMigo = (migo: string) => {
    navigator.clipboard?.writeText(migo).catch(() => {});
    setCopiedMigo(migo);
    setTimeout(() => setCopiedMigo((curr) => (curr === migo ? null : curr)), 1600);
  };

  const resolveMatchingDoc = (line: ArrivalOrder, facEntrega?: string) => {
    const key = `${line.poNumber}-${line.id}`;
    const rawDocs = documentsMap[key] || [];
    if (facEntrega && facEntrega !== '-') {
      return (
        rawDocs.find(
          (doc: any) =>
            doc.numeroFactura &&
            String(doc.numeroFactura).trim() === String(facEntrega).trim()
        ) || (rawDocs.length === 1 ? rawDocs[0] : null)
      );
    }
    return rawDocs.length === 1 ? rawDocs[0] : null;
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Cabecera de bloque */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
            2
          </span>
          <h3 className="text-[13px] font-semibold text-slate-900 truncate">
            Declarado vs. Recibido en bodega
          </h3>
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
          {lines.length === 1 ? '1 posición' : `${lines.length} posiciones`}
        </span>
      </div>

      {/* Lista de posiciones */}
      <div className="p-4 space-y-3.5">
        {lines.map((line) => {
          const entregas = line.historialEntregas || [];
          const hasEntregas = entregas.length > 0;
          const isMulti = entregas.length > 1;

          const diff = line.receivedQty - line.expectedQty;
          const sameQty = diff === 0;

          const declLote = line.loteEsperado && line.loteEsperado !== '-' ? line.loteEsperado : '-';
          const declVence = normalizeDisplayDate(line.fechaExpEsperada);

          const uniqueRecLotes = Array.from(
            new Set(entregas.map((e: any) => (e.lote ? String(e.lote).trim() : '')).filter(Boolean))
          );
          const uniqueRecVences = Array.from(
            new Set(
              entregas
                .map((e: any) => normalizeDisplayDate(e.vencimiento))
                .filter((d) => d !== '-')
            )
          );

          const recLote =
            uniqueRecLotes.length === 1
              ? uniqueRecLotes[0]
              : uniqueRecLotes.length > 1
              ? `${uniqueRecLotes.length} lotes`
              : line.loteRecibido && line.loteRecibido !== '-'
              ? line.loteRecibido
              : '-';

          const recVence =
            uniqueRecVences.length === 1
              ? uniqueRecVences[0]
              : uniqueRecVences.length > 1
              ? 'Ver desglose'
              : normalizeDisplayDate(line.fechaExpRecibida);

          const hasRecQty = line.receivedQty > 0 || hasEntregas;
          const sameLote =
            hasRecQty &&
            uniqueRecLotes.length <= 1 &&
            declLote !== '-' &&
            recLote !== '-' &&
            normVal(declLote) === normVal(recLote);
          const sameVence =
            hasRecQty &&
            uniqueRecVences.length <= 1 &&
            declVence !== '-' &&
            recVence !== '-' &&
            declVence === recVence;

          const allMatch =
            hasRecQty &&
            sameQty &&
            (declLote === '-' || sameLote) &&
            (declVence === '-' || sameVence);

          const diffLabel =
            diff === 0
              ? 'Dif. 0'
              : diff > 0
              ? `+${diff.toLocaleString('es-CL')} UN`
              : `${diff.toLocaleString('es-CL')} UN`;

          const diffBadgeClass =
            diff === 0
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : diff < 0
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-blue-50 text-blue-700 border-blue-200';

          const statusHeaderPill = !hasRecQty
            ? {
                cls: 'bg-slate-100 text-slate-600 border-slate-200',
                dot: 'bg-slate-400',
                text: 'Sin ingreso físico'
              }
            : allMatch
            ? {
                cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                dot: 'bg-emerald-500',
                text: 'Cuadra exacto'
              }
            : !sameQty
            ? {
                cls: diff < 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-blue-50 text-blue-700 border-blue-200',
                dot: diff < 0 ? 'bg-rose-500' : 'bg-blue-500',
                text: `Diferencia ${diffLabel}`
              }
            : {
                cls: 'bg-amber-50 text-amber-800 border-amber-200',
                dot: 'bg-amber-500',
                text: 'Lote o vence distinto'
              };

          return (
            <div
              key={line.rowId}
              className="border border-slate-200 rounded-xl overflow-hidden bg-white"
            >
              {/* Cabecera de Posición */}
              <div className="px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="!font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-700">
                    Pos. {String(line.lineNo).padStart(3, '0')}
                  </span>
                  <span className="!font-mono text-sm font-bold text-slate-900">
                    {line.productCode}
                  </span>
                  {line.almacenSAP && (
                    <span className="!font-mono text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                      Alm. {line.almacenSAP}
                    </span>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${statusHeaderPill.cls}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusHeaderPill.dot}`} />
                  {statusHeaderPill.text}
                </span>
              </div>

              {/* Comparación Lado a Lado: Preaviso -> Bodega */}
              <div className="p-3.5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-stretch gap-2.5 bg-white">
                {/* IZQUIERDA: Declarado en Preaviso */}
                <div className="rounded-xl p-3.5 bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/80">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Declarado en preaviso
                    </span>
                    <span className="text-[11px] text-slate-400">Lo esperado</span>
                  </div>

                  <div className="space-y-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Cantidad</span>
                      <span className="!font-mono font-semibold text-slate-900">
                        {line.expectedQty.toLocaleString('es-CL')} UN
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Lote</span>
                      <span className="!font-mono font-semibold text-slate-900 truncate" title={declLote}>
                        {declLote}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Vencimiento</span>
                      <span className="!font-mono font-semibold text-slate-900">
                        {declVence}
                      </span>
                    </div>
                  </div>
                </div>

                {/* FLECHA CENTRAL */}
                <div
                  className="flex items-center justify-center text-slate-300 py-0.5 md:py-0"
                  aria-hidden="true"
                >
                  <ArrowRight size={17} className="rotate-90 md:rotate-0" />
                </div>

                {/* DERECHA: Recibido en Bodega (borde neutro limpio, sin marco verde) */}
                <div className="rounded-xl p-3.5 bg-white border border-slate-200">
                  <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-100">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Recibido en bodega
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isMulti
                        ? `${entregas.length} entregas físicas`
                        : hasRecQty
                        ? 'Ingreso real OL'
                        : 'Pendiente'}
                    </span>
                  </div>

                  <div className="space-y-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Cantidad</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="!font-mono font-semibold text-slate-900">
                          {line.receivedQty.toLocaleString('es-CL')} UN
                        </span>
                        <span
                          className={`!font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full border ${diffBadgeClass}`}
                        >
                          {diffLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Lote</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="!font-mono font-semibold text-slate-900 truncate"
                          title={uniqueRecLotes.join(', ') || recLote}
                        >
                          {recLote}
                        </span>
                        {hasRecQty && declLote !== '-' && recLote !== '-' && (
                          <span
                            className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full border shrink-0 ${
                              sameLote
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {sameLote ? '✓ Igual' : '≠ Distinto'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Vencimiento</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="!font-mono font-semibold text-slate-900">
                          {recVence}
                        </span>
                        {hasRecQty && declVence !== '-' && recVence !== '-' && (
                          <span
                            className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full border shrink-0 ${
                              sameVence
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {sameVence ? '✓ Igual' : '≠ Distinto'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pie integrado de contabilización SAP / Desglose de entregas */}
              <div className="border-t border-slate-200 bg-slate-50/70 px-3.5 py-3">
                {!hasEntregas ? (
                  <p className="text-xs text-slate-500">
                    Sin entregas físicas registradas en el historial para esta posición.
                  </p>
                ) : !isMulti ? (
                  (() => {
                    const entrega = entregas[0];
                    const fechaFmt = formatDbDate(entrega.fecha);
                    const horaFmt = formatDbTime(entrega.fecha);
                    const facEntrega = entrega.factura || line.numeroFactura;
                    const docSAP = entrega.docSAP || line.documentoSAP;
                    const isAttached =
                      entrega.tieneFacturaSAP === 1 ||
                      Boolean(docSAP && attachedDocSAPs?.has(docSAP));
                    const matchingDoc = resolveMatchingDoc(line, facEntrega);
                    const isThisAttaching = Boolean(
                      docSAP && matchingDoc && attachingDocKey === `${matchingDoc.id}-${docSAP}`
                    );

                    return (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                          <div>
                            <span className="block text-[10.5px] font-medium text-slate-500">
                              Recepción en bodega
                            </span>
                            <span className="!font-mono text-xs font-semibold text-slate-900">
                              {fechaFmt}
                              {horaFmt ? ` · ${horaFmt}` : ''}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[10.5px] font-medium text-slate-500">
                              Factura
                            </span>
                            <span className="!font-mono text-xs font-semibold text-slate-900">
                              {facEntrega && facEntrega !== '-' ? facEntrega : '-'}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[10.5px] font-medium text-slate-500">
                              Doc. Material SAP (MIGO)
                            </span>
                            {docSAP ? (
                              <button
                                type="button"
                                onClick={() => handleCopyMigo(docSAP)}
                                className="mt-0.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100/70 transition-colors cursor-pointer !font-mono text-xs font-bold"
                                title="Copiar Documento de Material SAP"
                              >
                                {docSAP}
                                {copiedMigo === docSAP ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={11} className="text-blue-400" />
                                )}
                              </button>
                            ) : (
                              <span className="mt-0.5 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Pendiente SAP
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Acción de Anexo GOS a SAP */}
                        <div className="shrink-0">
                          {isAttached ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={13} className="text-emerald-600" />
                              Anexado a SAP
                            </span>
                          ) : docSAP && matchingDoc ? (
                            <button
                              type="button"
                              onClick={() => onAdjuntarDocASap?.(matchingDoc, docSAP)}
                              disabled={Boolean(attachingDocKey)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                              title={`Adjuntar ${matchingDoc.nombreArchivo} al Documento SAP ${docSAP}`}
                            >
                              {isThisAttaching ? (
                                <>
                                  <Loader2 size={13} className="animate-spin" />
                                  Adjuntando...
                                </>
                              ) : (
                                <>
                                  <Paperclip size={13} />
                                  Adjuntar a SAP
                                </>
                              )}
                            </button>
                          ) : docSAP && !matchingDoc ? (
                            <span
                              className="inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-amber-50 text-amber-800 border border-amber-200"
                              title="Suba primero el archivo PDF de la factura"
                            >
                              Sin PDF Factura
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                              Requiere MIGO
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Desglose de entregas recibidas ({entregas.length})
                      </span>
                      <span className="!font-mono text-[11.5px] font-semibold text-slate-600">
                        Total: {line.receivedQty.toLocaleString('es-CL')} /{' '}
                        {line.expectedQty.toLocaleString('es-CL')} UN
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-2 px-2.5 whitespace-nowrap">Fecha y hora</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Lote recibido</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Vencimiento</th>
                            <th className="py-2 px-2.5 whitespace-nowrap text-right">Cant.</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Factura</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">MIGO SAP</th>
                            <th className="py-2 px-2.5 whitespace-nowrap text-right">Anexo SAP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {entregas.map((entrega: any, idx: number) => {
                            const fechaFmt = formatDbDate(entrega.fecha);
                            const horaFmt = formatDbTime(entrega.fecha);
                            const vencFmt = normalizeDisplayDate(entrega.vencimiento);
                            const facEntrega = entrega.factura || line.numeroFactura;
                            const docSAP = entrega.docSAP;
                            const isAttached =
                              entrega.tieneFacturaSAP === 1 ||
                              Boolean(docSAP && attachedDocSAPs?.has(docSAP));
                            const matchingDoc = resolveMatchingDoc(line, facEntrega);
                            const isThisAttaching = Boolean(
                              docSAP &&
                                matchingDoc &&
                                attachingDocKey === `${matchingDoc.id}-${docSAP}`
                            );
                            const loteDiff =
                              declLote !== '-' &&
                              entrega.lote &&
                              normVal(entrega.lote) !== normVal(declLote);

                            return (
                              <tr key={`${line.rowId}-deliv-${idx}`} className="hover:bg-slate-50/70">
                                <td className="py-2 px-2.5 whitespace-nowrap !font-mono text-slate-800">
                                  {fechaFmt}
                                  {horaFmt && (
                                    <span className="text-slate-400 ml-1">{horaFmt}</span>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap !font-mono font-semibold text-slate-900">
                                  <span className="inline-flex items-center gap-1">
                                    {entrega.lote || '-'}
                                    {loteDiff && (
                                      <span
                                        className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
                                        title={`Distinto al lote declarado (${declLote})`}
                                      >
                                        ≠
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap !font-mono text-slate-700">
                                  {vencFmt}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap text-right !font-mono font-bold text-slate-900">
                                  {Number(entrega.cantidad || 0).toLocaleString('es-CL')}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap !font-mono text-slate-700">
                                  {facEntrega && facEntrega !== '-' ? facEntrega : '-'}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap">
                                  {docSAP ? (
                                    <button
                                      type="button"
                                      onClick={() => handleCopyMigo(docSAP)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100/70 !font-mono text-[11px] font-bold cursor-pointer"
                                      title="Copiar MIGO SAP"
                                    >
                                      {docSAP}
                                      {copiedMigo === docSAP ? (
                                        <Check size={11} className="text-emerald-600" />
                                      ) : (
                                        <Copy size={10} className="text-blue-400" />
                                      )}
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      Pendiente
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap text-right">
                                  {isAttached ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 size={11} />
                                      Anexado
                                    </span>
                                  ) : docSAP && matchingDoc ? (
                                    <button
                                      type="button"
                                      onClick={() => onAdjuntarDocASap?.(matchingDoc, docSAP)}
                                      disabled={Boolean(attachingDocKey)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
                                    >
                                      {isThisAttaching ? (
                                        <>
                                          <Loader2 size={11} className="animate-spin" />
                                          Adjuntando...
                                        </>
                                      ) : (
                                        <>
                                          <Paperclip size={11} />
                                          Adjuntar
                                        </>
                                      )}
                                    </button>
                                  ) : docSAP && !matchingDoc ? (
                                    <span className="text-[11px] text-amber-700 font-medium">
                                      Sin PDF
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">
                                      Requiere MIGO
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

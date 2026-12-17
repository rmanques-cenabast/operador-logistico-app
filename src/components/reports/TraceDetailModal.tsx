import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  AlertTriangle,
  Layers,
  Clock,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { LineaNegocio, TraceResponse, reportsService } from '../../services/reportsService';
import { CLASSIFICATION_META, formatCLP, formatQty, formatShortDate, formatSignedQty } from './reportBadges';
import { formatDbDate, formatDbTime } from '../../utils/dateFormat';

interface TraceDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  linea: LineaNegocio;
  almacen: string;
  material: string;
  fecha?: string;
  idSnapshot?: number;
}

const formatDateTimeCell = (val?: string | null) => {
  if (!val) return '-';
  const d = formatDbDate(val);
  const t = formatDbTime(val);
  return t ? `${d} ${t}` : d;
};

export const TraceDetailModal: React.FC<TraceDetailModalProps> = ({
  isOpen,
  onClose,
  linea,
  almacen,
  material,
  fecha,
  idSnapshot
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trace, setTrace] = useState<TraceResponse | null>(null);

  useEffect(() => {
    if (!isOpen || !almacen || !material) return;
    let cancelled = false;

    const load = async () => {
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
        if (!cancelled) setTrace(res);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Error al cargar trazabilidad del material.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, linea, almacen, material, fecha, idSnapshot]);

  if (!isOpen) return null;

  const conc = trace?.conciliacion;
  const meta = conc ? CLASSIFICATION_META[conc.clasificacion] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white h-full shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                Almacén {almacen}
              </span>
              <h3 className="text-lg font-bold text-slate-900">Material {material}</h3>
              {meta && (
                <span
                  className="text-xs font-bold px-2.5 py-0.5 rounded-full border"
                  style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                >
                  {meta.label}
                </span>
              )}
            </div>
            {conc?.motivoResumen && (
              <p className="text-xs text-slate-600 mt-1.5">{conc.motivoResumen}</p>
            )}
            {trace?.ventana && (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1.5">
                <Clock size={12} />
                <span>
                  Ventana conciliada:{' '}
                  <strong>
                    {trace.ventana.desde ? formatDateTimeCell(trace.ventana.desde) : 'Línea base (sin cierre previo)'}
                  </strong>{' '}
                  → <strong>{formatDateTimeCell(trace.ventana.hasta)}</strong>
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors"
            title="Cerrar panel"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && (
            <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
              <Loader2 size={18} className="animate-spin" />
              Cargando trazabilidad de movimientos y lotes...
            </div>
          )}

          {error && (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {!loading && !error && trace && (
            <>
              {/* Ecuación Contable WMS */}
              {conc && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Stock Ayer</div>
                    <div className="text-base font-bold text-slate-800 mt-0.5">{formatQty(conc.stockAyerTotal)}</div>
                    <div className="text-[10px] text-slate-400">{formatShortDate(conc.fechaCorteAnterior)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">+ Inbound</div>
                    <div className="text-base font-bold text-emerald-800 mt-0.5">+{formatQty(conc.entradasInbound)}</div>
                    <div className="text-[10px] text-emerald-600">{trace.inbound.length} rec.</div>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200">
                    <div className="text-[10px] font-bold text-blue-700 uppercase">- Outbound</div>
                    <div className="text-base font-bold text-blue-800 mt-0.5">-{formatQty(conc.salidasOutbound)}</div>
                    <div className="text-[10px] text-blue-600">{trace.outbound.length} desp.</div>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200">
                    <div className="text-[10px] font-bold text-amber-700 uppercase">± Ajustes</div>
                    <div className="text-base font-bold text-amber-800 mt-0.5">{formatSignedQty(conc.ajustesNetos)}</div>
                    <div className="text-[10px] text-amber-700">Int: {formatQty(conc.movimientosInternos)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 border border-slate-300">
                    <div className="text-[10px] font-bold text-slate-600 uppercase">= Esperado</div>
                    <div className="text-base font-bold text-slate-900 mt-0.5">{formatQty(conc.stockEsperadoTotal)}</div>
                    <div className="text-[10px] text-slate-500">Teórico WMS</div>
                  </div>
                  <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
                    <div className="text-[10px] font-bold text-indigo-700 uppercase">Real SAP</div>
                    <div className="text-base font-bold text-indigo-900 mt-0.5">{formatQty(conc.stockHoyTotal)}</div>
                    <div className="text-[10px] text-indigo-600">Libre: {formatQty(conc.stockHoyLibre)}</div>
                  </div>
                  <div
                    className={`p-3 rounded-lg border ${
                      Math.abs(conc.desfaseUnidades) > 0.0005
                        ? conc.desfaseUnidades < 0
                          ? 'bg-rose-50 border-rose-300'
                          : 'bg-purple-50 border-purple-300'
                        : 'bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase text-slate-600">Desfase</div>
                    <div
                      className={`text-base font-extrabold mt-0.5 ${
                        conc.desfaseUnidades < -0.0005
                          ? 'text-rose-700'
                          : conc.desfaseUnidades > 0.0005
                          ? 'text-purple-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatSignedQty(conc.desfaseUnidades)}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-600">{formatCLP(conc.desfaseValorCLP)}</div>
                  </div>
                </div>
              )}

              {/* 1. Comparativa Lote a Lote */}
              <section className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase">
                    <Layers size={14} />
                    Comparativa Lote a Lote (Ayer vs Hoy)
                  </div>
                  <span className="text-[11px] text-slate-500">{trace.lotes.length} lote(s)</span>
                </div>
                {trace.lotes.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50/70 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                          <th className="py-2 px-3 text-left">Lote</th>
                          <th className="py-2 px-3 text-center">Estado</th>
                          <th className="py-2 px-3 text-right">Ayer (L/C/B)</th>
                          <th className="py-2 px-3 text-right">Ayer Total</th>
                          <th className="py-2 px-3 text-right">Hoy (L/C/B)</th>
                          <th className="py-2 px-3 text-right">Hoy Total</th>
                          <th className="py-2 px-3 text-right">Delta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trace.lotes.map((l) => {
                          const badgeMap: Record<string, string> = {
                            NUEVO: 'bg-emerald-100 text-emerald-800',
                            AGOTADO: 'bg-rose-100 text-rose-800',
                            MODIFICADO: 'bg-amber-100 text-amber-800',
                            SIN_CAMBIOS: 'bg-slate-100 text-slate-600'
                          };
                          return (
                            <tr key={l.lote} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="py-2 px-3 font-bold text-slate-800">{l.lote}</td>
                              <td className="py-2 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeMap[l.estadoLote]}`}>
                                  {l.estadoLote}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right text-slate-500">
                                {formatQty(l.ayerLibre)} / {formatQty(l.ayerCalidad)} / {formatQty(l.ayerBloqueado)}
                              </td>
                              <td className="py-2 px-3 text-right font-semibold">{formatQty(l.ayerTotal)}</td>
                              <td className="py-2 px-3 text-right text-slate-600">
                                {formatQty(l.hoyLibre)} / {formatQty(l.hoyCalidad)} / {formatQty(l.hoyBloqueado)}
                              </td>
                              <td className="py-2 px-3 text-right font-semibold">{formatQty(l.hoyTotal)}</td>
                              <td
                                className={`py-2 px-3 text-right font-bold ${
                                  l.deltaTotal < 0
                                    ? 'text-rose-600'
                                    : l.deltaTotal > 0
                                    ? 'text-emerald-600'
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
                  <div className="p-4 text-xs text-slate-500 text-center">Sin registros de lotes en snapshots.</div>
                )}
              </section>

              {/* 2. Recepciones Inbound en Ventana */}
              <section className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-emerald-50/50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase">
                    <ArrowDownLeft size={14} />
                    Entradas Inbound Contabilizadas en Ventana
                  </div>
                  <span className="text-[11px] text-emerald-700 font-semibold">{trace.inbound.length} registro(s)</span>
                </div>
                {trace.inbound.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                          <th className="py-2 px-3 text-left">Preaviso / OC</th>
                          <th className="py-2 px-3 text-left">Lote</th>
                          <th className="py-2 px-3 text-right">Cantidad</th>
                          <th className="py-2 px-3 text-left">Doc. SAP</th>
                          <th className="py-2 px-3 text-left">Fecha Sync SAP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trace.inbound.map((item, idx) => (
                          <tr key={`${item.idRecepcion}-${idx}`} className="border-b border-slate-100">
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-800">{item.numeroPreAviso}</div>
                              <div className="text-[10px] text-slate-500">OC: {item.numeroPedidoCompra || '-'} | Fac: {item.numeroFactura || '-'}</div>
                            </td>
                            <td className="py-2 px-3">{item.lote || '-'}</td>
                            <td className="py-2 px-3 text-right font-bold text-emerald-700">+{formatQty(item.cantidad)}</td>
                            <td className="py-2 px-3">{item.documentoSap || '-'}</td>
                            <td className="py-2 px-3 text-slate-500">{formatDateTimeCell(item.fechaSyncSap || item.fechaRecepcion)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3.5 text-xs text-slate-500">Sin recepciones Inbound sincronizadas en la ventana.</div>
                )}
              </section>

              {/* 3. Despachos Outbound en Ventana */}
              <section className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-blue-50/50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-800 uppercase">
                    <ArrowUpRight size={14} />
                    Salidas Outbound (PGI 601) en Ventana
                  </div>
                  <span className="text-[11px] text-blue-700 font-semibold">{trace.outbound.length} registro(s)</span>
                </div>
                {trace.outbound.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                          <th className="py-2 px-3 text-left">Entrega SAP</th>
                          <th className="py-2 px-3 text-left">Destinatario</th>
                          <th className="py-2 px-3 text-left">Lote</th>
                          <th className="py-2 px-3 text-right">Pickeado</th>
                          <th className="py-2 px-3 text-left">Doc. PGI / Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trace.outbound.map((item, idx) => (
                          <tr key={`${item.idEntrega}-${idx}`} className="border-b border-slate-100">
                            <td className="py-2 px-3 font-bold text-slate-800">{item.numeroEntregaSap}</td>
                            <td className="py-2 px-3 text-slate-700 max-w-[200px] truncate">{item.destinatario}</td>
                            <td className="py-2 px-3">{item.lote || '-'}</td>
                            <td className="py-2 px-3 text-right font-bold text-blue-700">-{formatQty(item.cantidadPickeada)}</td>
                            <td className="py-2 px-3 text-slate-500">
                              <div>{item.documentoPgi || '-'}</div>
                              <div className="text-[10px]">{formatDateTimeCell(item.fechaDespacho)}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3.5 text-xs text-slate-500">Sin despachos Outbound sincronizados en la ventana.</div>
                )}
              </section>

              {/* 4. Ajustes y Traspasos en Ventana */}
              <section className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-amber-50/50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase">
                    <SlidersHorizontal size={14} />
                    Ajustes, Traspasos y Mermas en Ventana
                  </div>
                  <span className="text-[11px] text-amber-800 font-semibold">{trace.ajustes.length} movimiento(s)</span>
                </div>
                {trace.ajustes.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                          <th className="py-2 px-3 text-left">Folio Ajuste</th>
                          <th className="py-2 px-3 text-center">Mov.</th>
                          <th className="py-2 px-3 text-left">Ruta</th>
                          <th className="py-2 px-3 text-left">Lote</th>
                          <th className="py-2 px-3 text-right">Cantidad</th>
                          <th className="py-2 px-3 text-left">Doc. SAP / Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trace.ajustes.map((item, idx) => (
                          <tr key={`${item.idAjuste}-${idx}`} className="border-b border-slate-100">
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-800">{item.nroAjuste}</div>
                              <div className="text-[10px] text-slate-500">{item.motivo || '-'}</div>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-700">{item.tipoMovimiento}</span>
                            </td>
                            <td className="py-2 px-3">
                              {item.almacenOrigen || '-'} → {item.almacenDestino || '-'}
                            </td>
                            <td className="py-2 px-3">{item.lote || '-'}</td>
                            <td className="py-2 px-3 text-right font-bold">{formatSignedQty(item.cantidad)}</td>
                            <td className="py-2 px-3 text-slate-500">
                              <div>{item.documentoSap || '-'}</div>
                              <div className="text-[10px]">{formatDateTimeCell(item.fechaSyncSap || item.fechaCreacion)}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3.5 text-xs text-slate-500">Sin ajustes ni traspasos contabilizados en la ventana.</div>
                )}
              </section>

              {/* 5. Documentos Pendientes / Rechazados en Cola SAP */}
              <section className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-rose-50/50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-800 uppercase">
                    <AlertTriangle size={14} />
                    Cola SAP Pendiente / Rechazada para este Material
                  </div>
                  <span className="text-[11px] text-rose-700 font-semibold">{trace.pendientesSap.length} documento(s)</span>
                </div>
                {trace.pendientesSap.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {trace.pendientesSap.map((doc, idx) => (
                      <div key={`${doc.modulo}-${doc.referenciaId}-${idx}`} className="p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-slate-200 font-bold text-slate-800 text-[10px]">
                              {doc.modulo}
                            </span>
                            <span className="font-bold text-slate-900">{doc.folio}</span>
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                              {doc.estadoSap}
                            </span>
                          </div>
                          <span className="text-slate-500">
                            Cant: <strong>{formatQty(doc.cantidad)}</strong> | Lote: <strong>{doc.lote || '-'}</strong> |{' '}
                            {formatDateTimeCell(doc.fechaDocumento)}
                          </span>
                        </div>
                        {doc.respuestaSap && (
                          <div className="mt-2 p-2 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600 break-all">
                            {doc.respuestaSap}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 text-xs text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    Sin documentos pendientes ni rechazados en SAP para este material.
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

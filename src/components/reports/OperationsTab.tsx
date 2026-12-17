import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  Truck,
  SlidersHorizontal,
  Activity,
  Route as RouteIcon,
  BarChart2
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { LineaNegocio, OperationsResponse, reportsService } from '../../services/reportsService';
import { CustomDatePicker } from '../common/CustomDatePicker';
import { formatQty, formatShortDate } from './reportBadges';

interface OperationsTabProps {
  linea: LineaNegocio;
}

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getDaysAgoStr = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const CATEGORY_LABELS: Record<string, string> = {
  TRASPASOS: 'Traspasos / Cambios de Estado',
  MERMAS: 'Mermas y Desguace',
  CONTEOS: 'Conteos Cíclicos (711/712)',
  MUESTRAS: 'Muestras / Calidad',
  INGRESOS_ESPECIALES: 'Ingresos / Ajustes Especiales'
};

export const OperationsTab: React.FC<OperationsTabProps> = ({ linea }) => {
  const [presetDays, setPresetDays] = useState<number | null>(30);
  const [startDate, setStartDate] = useState<string>(() => getDaysAgoStr(29));
  const [endDate, setEndDate] = useState<string>(() => getTodayStr());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OperationsResponse | null>(null);

  const accentColor = linea === 'INT' ? '#059669' : '#2563eb';

  const applyPreset = (days: number) => {
    setPresetDays(days);
    setEndDate(getTodayStr());
    setStartDate(getDaysAgoStr(days - 1));
  };

  useEffect(() => {
    if (!startDate || !endDate) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await reportsService.getOperations({ linea, startDate, endDate });
        if (!cancelled) setData(res);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Error al cargar el consolidado operativo.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [linea, startDate, endDate]);

  return (
    <div className="space-y-5">
      {/* Selector de rango de fechas */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-wrap items-end gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">Rango Rápido</div>
          <div className="flex gap-1.5">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => applyPreset(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  presetDays === d
                    ? 'text-white border-transparent'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
                style={presetDays === d ? { background: accentColor } : undefined}
              >
                Últimos {d} días
              </button>
            ))}
          </div>
        </div>

        <div className="w-44">
          <CustomDatePicker
            label="FECHA DESDE"
            value={startDate}
            onChange={(val) => {
              setPresetDays(null);
              setStartDate(val);
            }}
            maxDate={endDate}
          />
        </div>

        <div className="w-44">
          <CustomDatePicker
            label="FECHA HASTA"
            value={endDate}
            onChange={(val) => {
              setPresetDays(null);
              setEndDate(val);
            }}
            minDate={startDate}
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      {loading && !data && (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-slate-400 text-sm">
          Cargando métricas operativas...
        </div>
      )}

      {data && (
        <>
          {/* Bloques 1 y 2: Inbound & Outbound */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* BLOQUE 1: INBOUND */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <ArrowDownToLine size={16} style={{ color: accentColor }} />
                  <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">1. Operación Inbound</h4>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Sync SAP: {data.inbound.tasaSincronizacionPct}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Preavisos</div>
                  <div className="text-lg font-extrabold text-slate-900">{data.inbound.totalPreavisos.toLocaleString('es-CL')}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Recepciones</div>
                  <div className="text-lg font-extrabold text-slate-900">{data.inbound.totalRecepciones.toLocaleString('es-CL')}</div>
                  <div className="text-[10px] text-emerald-700">{data.inbound.recepcionesProcesadas} proc. SAP</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Unid. Recibidas</div>
                  <div className="text-lg font-extrabold text-slate-900">{formatQty(data.inbound.totalUnidadesRecibidas)}</div>
                  <div className="text-[10px] text-slate-500">Dañadas: {formatQty(data.inbound.totalUnidadesDanadas)}</div>
                </div>
                <div className="p-3 rounded-lg bg-rose-50/60 border border-rose-100">
                  <div className="text-[10px] font-bold text-rose-700 uppercase">Pend. / Error</div>
                  <div className="text-lg font-extrabold text-rose-700">
                    {(data.inbound.recepcionesPendientes + data.inbound.recepcionesError).toLocaleString('es-CL')}
                  </div>
                  <div className="text-[10px] text-rose-600">{data.inbound.recepcionesError} con error</div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mb-2">Top Proveedores (por unidades)</div>
                {data.inbound.topProveedores.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
                          <th className="py-1.5 text-left">RUT Proveedor</th>
                          <th className="py-1.5 text-right">Recepciones</th>
                          <th className="py-1.5 text-right">Unidades</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.inbound.topProveedores.map((p) => (
                          <tr key={p.rutProveedor} className="border-b border-slate-50">
                            <td className="py-1.5 font-semibold text-slate-800">{p.rutProveedor}</td>
                            <td className="py-1.5 text-right text-slate-600">{p.recepciones}</td>
                            <td className="py-1.5 text-right font-bold text-slate-900">{formatQty(p.unidadesRecibidas)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 py-3">Sin recepciones en el rango seleccionado.</div>
                )}
              </div>
            </div>

            {/* BLOQUE 2: OUTBOUND */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Truck size={16} style={{ color: accentColor }} />
                  <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">2. Operación Outbound</h4>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Cumplimiento Picking: {data.outbound.cumplimientoPickingPct}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">En Picking</div>
                  <div className="text-lg font-extrabold text-slate-900">{data.outbound.pendientesPicking}</div>
                  <div className="text-[10px] text-amber-700">{data.outbound.urgentesPendientes} urgentes</div>
                </div>
                <div className="p-3 rounded-lg bg-rose-50/60 border border-rose-100">
                  <div className="text-[10px] font-bold text-rose-700 uppercase">Atrasadas</div>
                  <div className="text-lg font-extrabold text-rose-700">{data.outbound.atrasadasCompromiso}</div>
                  <div className="text-[10px] text-rose-600">Sobre compromiso</div>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Despachadas</div>
                  <div className="text-lg font-extrabold text-emerald-800">{data.outbound.despachadasRango}</div>
                  <div className="text-[10px] text-emerald-700">En rango</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Unid. Desp.</div>
                  <div className="text-lg font-extrabold text-slate-900">{formatQty(data.outbound.unidadesDespachadasRango)}</div>
                  <div className="text-[10px] text-slate-500">Confirm.: {data.outbound.pickingConfirmado}</div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mb-2">Top Destinatarios Despachados</div>
                {data.outbound.topDestinatarios.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
                          <th className="py-1.5 text-left">Destinatario</th>
                          <th className="py-1.5 text-right">Entregas</th>
                          <th className="py-1.5 text-right">Unidades</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.outbound.topDestinatarios.map((d) => (
                          <tr key={d.destinatario} className="border-b border-slate-50">
                            <td className="py-1.5 font-semibold text-slate-800 max-w-[220px] truncate">{d.destinatario}</td>
                            <td className="py-1.5 text-right text-slate-600">{d.entregas}</td>
                            <td className="py-1.5 text-right font-bold text-slate-900">{formatQty(d.unidadesDespachadas)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 py-3">Sin entregas despachadas en el rango seleccionado.</div>
                )}
              </div>
            </div>
          </div>

          {/* BLOQUE 3: INVENTARIO Y MERMAS */}
          <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={16} style={{ color: accentColor }} />
                <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">
                  3. Inventario, Mermas y Flujo de Rutas
                </h4>
              </div>
              <span className="text-xs font-bold text-slate-700">
                Total movido: <strong>{formatQty(data.inventario.totalUnidadesMovidas)} UN</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Categorías */}
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Resumen por Categoría</div>
                {data.inventario.categorias.length > 0 ? (
                  data.inventario.categorias.map((c) => (
                    <div
                      key={c.categoria}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {CATEGORY_LABELS[c.categoria] || c.categoria}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {c.documentos} docs · {c.lineas} líneas
                        </div>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900">{formatQty(c.unidades)}</div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-400 py-4">Sin ajustes registrados en el rango.</div>
                )}
              </div>

              {/* Evolución volumétrica */}
              <div className="lg:col-span-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500 mb-2">
                  <BarChart2 size={13} />
                  Evolución Diaria de Movimientos de Inventario
                </div>
                <div className="h-56 w-full">
                  {data.inventario.flujoDiario.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={data.inventario.flujoDiario.map((x) => ({
                          ...x,
                          label: formatShortDate(x.fecha).slice(0, 5)
                        }))}
                        margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={45} />
                        <Tooltip
                          formatter={(v: any) => [`${formatQty(Number(v))} UN`, 'Volumen']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                        />
                        <Area
                          type="monotone"
                          dataKey="unidades"
                          stroke={accentColor}
                          strokeWidth={2.5}
                          fill={accentColor}
                          fillOpacity={0.18}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Sin movimientos en el rango seleccionado.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Matriz Top Rutas */}
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500 mb-2">
                <RouteIcon size={13} />
                Matriz de Flujo de Materiales (Top Rutas — calculado en servidor)
              </div>
              {data.inventario.topRutas.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                        <th className="py-2 px-3 text-left">Origen</th>
                        <th className="py-2 px-3 text-left">Destino</th>
                        <th className="py-2 px-3 text-center">Cód. Mov.</th>
                        <th className="py-2 px-3 text-right">Movs.</th>
                        <th className="py-2 px-3 text-right">Volumen</th>
                        <th className="py-2 px-3 text-left">Proporción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.inventario.topRutas.map((r, i) => (
                        <tr key={`${r.almacenOrigen}-${r.almacenDestino}-${r.tipoMovimiento}-${i}`} className="border-b border-slate-100">
                          <td className="py-2 px-3 font-bold text-slate-800">{r.almacenOrigen}</td>
                          <td className="py-2 px-3 font-bold text-slate-800">{r.almacenDestino}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px]">
                              {r.tipoMovimiento}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-slate-600">{r.movimientos}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900">
                            {formatQty(r.unidades)} <span className="text-[10px] font-normal text-slate-500">({r.porcentaje}%)</span>
                          </td>
                          <td className="py-2 px-3 w-48">
                            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, r.porcentaje)}%`, background: accentColor }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-xs text-slate-400 py-3">Sin rutas registradas en el rango seleccionado.</div>
              )}
            </div>
          </div>

          {/* BLOQUE 4: SALUD SAP */}
          <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Activity size={16} style={{ color: accentColor }} />
                <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">
                  4. Salud de Sincronización SAP
                </h4>
              </div>
              <span className="text-xs text-slate-600">
                Cola actual pendiente/error: <strong>{data.saludSap.colaActual.totalPendientesOErrores}</strong> docs
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-600">Inbound pendiente/error</span>
                <span className="text-base font-extrabold text-slate-900">{data.saludSap.colaActual.inboundPendientes}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-600">Outbound PGI pendiente/error</span>
                <span className="text-base font-extrabold text-slate-900">{data.saludSap.colaActual.outboundPendientes}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-600">Ajustes pendientes/error</span>
                <span className="text-base font-extrabold text-slate-900">{data.saludSap.colaActual.ajustesPendientes}</span>
              </div>
            </div>

            {data.saludSap.logsPorModulo.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-2 px-3 text-left">Módulo SAP_Log_Sincronizacion</th>
                      <th className="py-2 px-3 text-right">Exitosos</th>
                      <th className="py-2 px-3 text-right">Rechazados</th>
                      <th className="py-2 px-3 text-right">Errores</th>
                      <th className="py-2 px-3 text-right">Total Eventos</th>
                      <th className="py-2 px-3 text-right">Tasa Éxito</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.saludSap.logsPorModulo.map((m) => {
                      const pct = m.total > 0 ? ((m.exitosos / m.total) * 100).toFixed(1) : '100.0';
                      return (
                        <tr key={m.modulo} className="border-b border-slate-100">
                          <td className="py-2 px-3 font-bold text-slate-800">{m.modulo}</td>
                          <td className="py-2 px-3 text-right font-semibold text-emerald-700">{m.exitosos}</td>
                          <td className="py-2 px-3 text-right font-semibold text-amber-700">{m.rechazados}</td>
                          <td className="py-2 px-3 text-right font-semibold text-rose-700">{m.errores}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900">{m.total}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-700">{pct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-xs text-slate-400">Sin logs de sincronización SAP registrados en el rango seleccionado.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

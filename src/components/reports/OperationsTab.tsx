import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  Truck,
  SlidersHorizontal,
  Activity,
  Route as RouteIcon,
  BarChart2,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  Calendar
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
import { ReportErrorBanner, ReportSectionHeader } from './ReportPrimitives';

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
  TRASPASOS: 'Traspasos / Cambios de estado',
  MERMAS: 'Mermas y desguace',
  CONTEOS: 'Conteos cíclicos (711/712)',
  MUESTRAS: 'Muestras / Calidad',
  INGRESOS_ESPECIALES: 'Ingresos / Ajustes especiales'
};

function getRateHealth(pct: number): {
  badgeClass: string;
  barColor: string;
  icon: React.ReactNode;
} {
  if (pct >= 95) {
    return {
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      barColor: '#059669',
      icon: <CheckCircle2 size={12} aria-hidden="true" />
    };
  }
  if (pct >= 80) {
    return {
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      barColor: '#d97706',
      icon: <AlertTriangle size={12} aria-hidden="true" />
    };
  }
  return {
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    barColor: '#e11d48',
    icon: <AlertOctagon size={12} aria-hidden="true" />
  };
}

export const OperationsTab: React.FC<OperationsTabProps> = ({ linea }) => {
  const [presetDays, setPresetDays] = useState<number | null>(30);
  const [startDate, setStartDate] = useState<string>(() => getDaysAgoStr(29));
  const [endDate, setEndDate] = useState<string>(() => getTodayStr());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OperationsResponse | null>(null);

  const chartAccent = linea === 'INT' ? '#047857' : '#1d4ed8';

  const applyPreset = (days: number) => {
    setPresetDays(days);
    setEndDate(getTodayStr());
    setStartDate(getDaysAgoStr(days - 1));
  };

  const loadOperations = useCallback(async () => {
    if (!startDate || !endDate) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reportsService.getOperations({ linea, startDate, endDate });
      setData(res);
    } catch (e: any) {
      setError(e?.message || 'Error al cargar el consolidado operativo.');
    } finally {
      setLoading(false);
    }
  }, [linea, startDate, endDate]);

  useEffect(() => {
    loadOperations();
  }, [loadOperations]);

  const inboundHealth = getRateHealth(data?.inbound.tasaSincronizacionPct ?? 100);
  const outboundHealth = getRateHealth(data?.outbound.cumplimientoPickingPct ?? 100);
  const inboundPendingOrErr = data
    ? data.inbound.recepcionesPendientes + data.inbound.recepcionesError
    : 0;
  const hasInventoryActivity = Boolean(
    data &&
      (data.inventario.categorias.length > 0 ||
        data.inventario.flujoDiario.length > 0 ||
        data.inventario.topRutas.length > 0)
  );

  const hasAlerts = Boolean(
    data &&
      (data.outbound.atrasadasCompromiso > 0 ||
        inboundPendingOrErr > 0 ||
        data.saludSap.colaActual.totalPendientesOErrores > 0)
  );

  return (
    <div className="space-y-4">
      {/* Barra de periodo + veredicto operativo en vivo */}
      <section className="rpt-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">Periodo</span>
            <div
              role="group"
              aria-label="Seleccionar rango rápido de fechas"
              className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/90"
            >
              {[7, 30, 90].map((d) => {
                const active = presetDays === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(d)}
                    className={`px-2.5 h-7 rounded-md text-xs font-semibold cursor-pointer transition-all rpt-focus whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d} días
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden sm:block h-5 w-px bg-slate-200" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Desde</span>
              <div className="w-36">
                <CustomDatePicker
                  value={startDate}
                  onChange={(val) => {
                    setPresetDays(null);
                    setStartDate(val);
                  }}
                  maxDate={endDate}
                />
              </div>
            </div>
            <span className="text-slate-400 text-xs" aria-hidden="true">→</span>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Hasta</span>
              <div className="w-36">
                <CustomDatePicker
                  value={endDate}
                  onChange={(val) => {
                    setPresetDays(null);
                    setEndDate(val);
                  }}
                  minDate={startDate}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {data ? (
            hasAlerts ? (
              <>
                {data.outbound.atrasadasCompromiso > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold rpt-num">
                    <Clock size={12} aria-hidden="true" />
                    {data.outbound.atrasadasCompromiso.toLocaleString('es-CL')} entregas atrasadas
                  </span>
                )}
                {inboundPendingOrErr > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold rpt-num">
                    <AlertOctagon size={12} aria-hidden="true" />
                    {inboundPendingOrErr} entrada(s) con error SAP
                  </span>
                )}
                {data.saludSap.colaActual.totalPendientesOErrores > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold rpt-num">
                    <AlertTriangle size={12} aria-hidden="true" />
                    {data.saludSap.colaActual.totalPendientesOErrores} docs en cola SAP
                  </span>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                <CheckCircle2 size={12} aria-hidden="true" />
                Operación estable sin atrasos ni errores SAP
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500 rpt-num text-xs">
              <Calendar size={12} aria-hidden="true" />
              {formatShortDate(startDate)} → {formatShortDate(endDate)}
            </span>
          )}
        </div>
      </section>

      {error && <ReportErrorBanner message={error} onRetry={loadOperations} />}

      {loading && !data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-busy="true" aria-label="Cargando métricas operativas">
          <div className="rpt-card p-5 space-y-3">
            <div className="rpt-skeleton h-4 w-48" />
            <div className="rpt-skeleton h-28 w-full" />
            <div className="rpt-skeleton h-24 w-full" />
          </div>
          <div className="rpt-card p-5 space-y-3">
            <div className="rpt-skeleton h-4 w-48" />
            <div className="rpt-skeleton h-28 w-full" />
            <div className="rpt-skeleton h-24 w-full" />
          </div>
        </div>
      )}

      {data && (
        <>
          {/* Entradas (Inbound) | Salidas (Outbound) — sin métricas repetidas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rpt-card overflow-hidden flex flex-col">
              <ReportSectionHeader
                title="Entradas a bodega (Inbound)"
                description="Preavisos, recepciones físicas e integración con SAP."
                icon={<ArrowDownToLine size={15} />}
                rightSlot={
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border rpt-num ${inboundHealth.badgeClass}`}
                  >
                    {inboundHealth.icon}
                    Sync SAP {data.inbound.tasaSincronizacionPct}%
                  </span>
                }
              />

              <div className="p-4 space-y-4 flex-1">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600">Recepciones sincronizadas con SAP</span>
                    <span className="rpt-num font-semibold text-slate-900">
                      {data.inbound.recepcionesProcesadas} de {data.inbound.totalRecepciones} ({data.inbound.tasaSincronizacionPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, data.inbound.tasaSincronizacionPct))}%`,
                        backgroundColor: inboundHealth.barColor
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500">Preavisos</div>
                    <div className="text-xl font-bold text-slate-900 rpt-num mt-1">
                      {data.inbound.totalPreavisos.toLocaleString('es-CL')}
                    </div>
                  </div>
                  <div className="px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500">Recepciones</div>
                    <div className="text-xl font-bold text-slate-900 rpt-num mt-1">
                      {data.inbound.totalRecepciones.toLocaleString('es-CL')}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium mt-0.5 rpt-num">
                      {data.inbound.recepcionesProcesadas} ok SAP
                    </div>
                  </div>
                  <div className="px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500">Unid. recibidas</div>
                    <div className="text-xl font-bold text-slate-900 rpt-num mt-1">
                      {formatQty(data.inbound.totalUnidadesRecibidas)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 rpt-num">
                      Dañadas: {formatQty(data.inbound.totalUnidadesDanadas)}
                    </div>
                  </div>
                  <div
                    className={`px-3.5 py-3 rounded-lg border ${
                      inboundPendingOrErr > 0
                        ? 'bg-rose-50/80 border-rose-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-semibold ${
                        inboundPendingOrErr > 0 ? 'text-rose-800' : 'text-emerald-800'
                      }`}
                    >
                      Pend. / Error
                    </div>
                    <div
                      className={`text-xl font-bold rpt-num mt-1 ${
                        inboundPendingOrErr > 0 ? 'text-rose-700' : 'text-emerald-800'
                      }`}
                    >
                      {inboundPendingOrErr.toLocaleString('es-CL')}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 rpt-num ${
                        inboundPendingOrErr > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {data.inbound.recepcionesError} con error
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">Principales proveedores recibidos</h3>
                  {data.inbound.topProveedores.length > 0 ? (
                    <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
                      <table className="rpt-table text-xs">
                        <thead>
                          <tr>
                            <th className="py-2 px-3 text-left">RUT proveedor</th>
                            <th className="py-2 px-3 text-right">Recepciones</th>
                            <th className="py-2 px-3 text-right">Unidades</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.inbound.topProveedores.map((p) => (
                            <tr key={p.rutProveedor} className="hover:bg-slate-50">
                              <td className="py-2 px-3 rpt-mono font-semibold text-slate-900">{p.rutProveedor}</td>
                              <td className="py-2 px-3 text-right rpt-num text-slate-600">{p.recepciones}</td>
                              <td className="py-2 px-3 text-right rpt-num font-semibold text-slate-900">
                                {formatQty(p.unidadesRecibidas)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-3 py-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-500">
                      Sin recepciones registradas en el rango seleccionado.
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="rpt-card overflow-hidden flex flex-col">
              <ReportSectionHeader
                title="Salidas de bodega (Outbound)"
                description="Entregas en picking, atrasos sobre compromiso y despachos realizados."
                icon={<Truck size={15} />}
                rightSlot={
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border rpt-num ${outboundHealth.badgeClass}`}
                  >
                    {outboundHealth.icon}
                    Picking {data.outbound.cumplimientoPickingPct}%
                  </span>
                }
              />

              <div className="p-4 space-y-4 flex-1">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600">Cumplimiento de unidades pickeadas</span>
                    <span className="rpt-num font-semibold text-slate-900">
                      {formatQty(data.outbound.unidadesPickeadasRango)} de {formatQty(data.outbound.unidadesSolicitadasRango)} UN ({data.outbound.cumplimientoPickingPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, data.outbound.cumplimientoPickingPct))}%`,
                        backgroundColor: outboundHealth.barColor
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500">En picking</div>
                    <div className="text-xl font-bold text-slate-900 rpt-num mt-1">
                      {data.outbound.pendientesPicking}
                    </div>
                    <div className="text-[11px] text-amber-700 font-medium mt-0.5 rpt-num">
                      {data.outbound.urgentesPendientes} urgentes
                    </div>
                  </div>
                  <div
                    className={`px-3.5 py-3 rounded-lg border ${
                      data.outbound.atrasadasCompromiso > 0
                        ? 'bg-rose-50/80 border-rose-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-semibold ${
                        data.outbound.atrasadasCompromiso > 0 ? 'text-rose-800' : 'text-emerald-800'
                      }`}
                    >
                      Atrasadas
                    </div>
                    <div
                      className={`text-xl font-bold rpt-num mt-1 ${
                        data.outbound.atrasadasCompromiso > 0 ? 'text-rose-700' : 'text-emerald-800'
                      }`}
                    >
                      {data.outbound.atrasadasCompromiso}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        data.outbound.atrasadasCompromiso > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      Sobre compromiso
                    </div>
                  </div>
                  <div className="px-3.5 py-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[11px] font-semibold text-emerald-800">Despachadas</div>
                    <div className="text-xl font-bold text-emerald-800 rpt-num mt-1">
                      {data.outbound.despachadasRango}
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5">En el periodo</div>
                  </div>
                  <div className="px-3.5 py-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500">Unid. despachadas</div>
                    <div className="text-xl font-bold text-slate-900 rpt-num mt-1">
                      {formatQty(data.outbound.unidadesDespachadasRango)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 rpt-num">
                      Confirmadas: {data.outbound.pickingConfirmado}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">Principales destinatarios despachados</h3>
                  {data.outbound.topDestinatarios.length > 0 ? (
                    <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
                      <table className="rpt-table text-xs">
                        <thead>
                          <tr>
                            <th className="py-2 px-3 text-left">Destinatario</th>
                            <th className="py-2 px-3 text-right">Entregas</th>
                            <th className="py-2 px-3 text-right">Unidades</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.outbound.topDestinatarios.map((d) => (
                            <tr key={d.destinatario} className="hover:bg-slate-50">
                              <td
                                className="py-2 px-3 font-medium text-slate-900 max-w-[260px] truncate"
                                title={d.destinatario}
                              >
                                {d.destinatario}
                              </td>
                              <td className="py-2 px-3 text-right rpt-num text-slate-600">{d.entregas}</td>
                              <td className="py-2 px-3 text-right rpt-num font-semibold text-slate-900">
                                {formatQty(d.unidadesDespachadas)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-3 py-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-500">
                      Sin entregas despachadas en el rango seleccionado.
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Fila inferior 12 columnas: Movimientos internos (7) + Integración SAP (5) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <section className="rpt-card overflow-hidden xl:col-span-7">
              <ReportSectionHeader
                title="Movimientos internos (traspasos, mermas y conteos)"
                description="Actividad interna entre almacenes, categorías y rutas con mayor volumen."
                icon={<SlidersHorizontal size={15} />}
                rightSlot={
                  <span className="text-xs font-medium text-slate-600 rpt-num">
                    Total movido: <strong className="font-semibold text-slate-900">{formatQty(data.inventario.totalUnidadesMovidas)} UN</strong>
                  </span>
                }
              />

              <div className="p-4 space-y-4">
                {!hasInventoryActivity ? (
                  <div className="px-4 py-6 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                    <p className="text-xs font-semibold text-slate-800">
                      Sin movimientos internos registrados en este periodo
                    </p>
                    <p className="text-xs text-slate-500 mt-1 rpt-num">
                      No hubo traspasos, mermas ni conteos cíclicos entre {formatShortDate(startDate)} y {formatShortDate(endDate)}.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-5 space-y-2">
                        <h3 className="text-xs font-semibold text-slate-700">Por categoría</h3>
                        {data.inventario.categorias.length > 0 ? (
                          data.inventario.categorias.map((c) => (
                            <div
                              key={c.categoria}
                              className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {CATEGORY_LABELS[c.categoria] || c.categoria}
                                </div>
                                <div className="text-[11px] text-slate-500 rpt-num">
                                  {c.documentos} docs · {c.lineas} líneas
                                </div>
                              </div>
                              <div className="text-sm font-bold text-slate-900 rpt-num shrink-0">
                                {formatQty(c.unidades)}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-500 py-2">Sin categorías registradas.</p>
                        )}
                      </div>

                      <div className="lg:col-span-7">
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                          <BarChart2 size={14} aria-hidden="true" className="text-slate-500" />
                          Evolución diaria de movimientos
                        </h3>
                        {data.inventario.flujoDiario.length > 0 ? (
                          <div className="h-48 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={data.inventario.flujoDiario.map((x) => ({
                                  ...x,
                                  label: formatShortDate(x.fecha).slice(0, 5)
                                }))}
                                margin={{ top: 6, right: 10, left: 0, bottom: 0 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis
                                  dataKey="label"
                                  tick={{ fontSize: 11, fill: '#64748b' }}
                                  tickLine={false}
                                  axisLine={{ stroke: '#e2e8f0' }}
                                />
                                <YAxis
                                  tick={{ fontSize: 11, fill: '#64748b' }}
                                  tickLine={false}
                                  axisLine={false}
                                  width={44}
                                />
                                <Tooltip
                                  formatter={(v: any) => [`${formatQty(Number(v))} UN`, 'Volumen']}
                                  contentStyle={{
                                    borderRadius: '10px',
                                    border: '1px solid #e2e8f0',
                                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                                    fontSize: '12px'
                                  }}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="unidades"
                                  stroke={chartAccent}
                                  strokeWidth={2}
                                  fill={chartAccent}
                                  fillOpacity={0.16}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <div className="px-3 py-5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-500 text-center">
                            Sin serie diaria en el rango seleccionado.
                          </div>
                        )}
                      </div>
                    </div>

                    {data.inventario.topRutas.length > 0 && (
                      <div>
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                          <RouteIcon size={14} aria-hidden="true" className="text-slate-500" />
                          Principales rutas entre almacenes
                        </h3>
                        <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
                          <table className="rpt-table text-xs">
                            <thead>
                              <tr>
                                <th className="py-2 px-3 text-left">Origen</th>
                                <th className="py-2 px-3 text-left">Destino</th>
                                <th className="py-2 px-3 text-center">Mov.</th>
                                <th className="py-2 px-3 text-right">Cant.</th>
                                <th className="py-2 px-3 text-right">Volumen</th>
                                <th className="py-2 px-3 text-left">Proporción</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.inventario.topRutas.map((r, i) => (
                                <tr
                                  key={`${r.almacenOrigen}-${r.almacenDestino}-${r.tipoMovimiento}-${i}`}
                                  className="hover:bg-slate-50"
                                >
                                  <td className="py-2 px-3 rpt-mono font-semibold text-slate-900">{r.almacenOrigen}</td>
                                  <td className="py-2 px-3 rpt-mono font-semibold text-slate-900">{r.almacenDestino}</td>
                                  <td className="py-2 px-3 text-center">
                                    <span
                                      className="inline-flex px-2 py-0.5 rounded-md rpt-mono font-semibold text-[11px]"
                                      style={{
                                        backgroundColor: 'var(--rpt-accent-soft)',
                                        color: 'var(--rpt-accent-ink)',
                                        border: '1px solid var(--rpt-accent-border)'
                                      }}
                                    >
                                      {r.tipoMovimiento}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right rpt-num text-slate-600">{r.movimientos}</td>
                                  <td className="py-2 px-3 text-right rpt-num font-semibold text-slate-900 whitespace-nowrap">
                                    {formatQty(r.unidades)}{' '}
                                    <span className="text-[11px] font-normal text-slate-500">({r.porcentaje}%)</span>
                                  </td>
                                  <td className="py-2 px-3 w-36">
                                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                      <div
                                        className="h-full rounded-full"
                                        style={{
                                          width: `${Math.min(100, r.porcentaje)}%`,
                                          backgroundColor: 'var(--rpt-accent)'
                                        }}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>

            <section className="rpt-card overflow-hidden xl:col-span-5">
              <ReportSectionHeader
                title="Integración y cola SAP"
                description="Documentos pendientes de envío y tasa de éxito por módulo."
                icon={<Activity size={15} />}
                rightSlot={
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border rpt-num ${
                      data.saludSap.colaActual.totalPendientesOErrores > 0
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {data.saludSap.colaActual.totalPendientesOErrores} en cola
                  </span>
                }
              />

              <div className="p-4 space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500 truncate">Entradas</div>
                    <div
                      className={`text-lg font-bold rpt-num mt-0.5 ${
                        data.saludSap.colaActual.inboundPendientes > 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {data.saludSap.colaActual.inboundPendientes}
                    </div>
                  </div>
                  <div className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500 truncate">Salidas</div>
                    <div
                      className={`text-lg font-bold rpt-num mt-0.5 ${
                        data.saludSap.colaActual.outboundPendientes > 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {data.saludSap.colaActual.outboundPendientes}
                    </div>
                  </div>
                  <div className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-medium text-slate-500 truncate">Ajustes</div>
                    <div
                      className={`text-lg font-bold rpt-num mt-0.5 ${
                        data.saludSap.colaActual.ajustesPendientes > 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {data.saludSap.colaActual.ajustesPendientes}
                    </div>
                  </div>
                </div>

                {data.saludSap.logsPorModulo.length > 0 ? (
                  <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
                    <table className="rpt-table text-xs">
                      <thead>
                        <tr>
                          <th className="py-2 px-3 text-left">Módulo</th>
                          <th className="py-2 px-2 text-right">OK</th>
                          <th className="py-2 px-2 text-right">Rech.</th>
                          <th className="py-2 px-2 text-right">Err.</th>
                          <th className="py-2 px-3 text-right">Éxito</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.saludSap.logsPorModulo.map((m) => {
                          const pctNum = m.total > 0 ? (m.exitosos / m.total) * 100 : 100;
                          const pctColor =
                            pctNum >= 95
                              ? 'text-emerald-700'
                              : pctNum >= 80
                              ? 'text-amber-700'
                              : 'text-rose-700';
                          return (
                            <tr key={m.modulo} className="hover:bg-slate-50">
                              <td className="py-2 px-3 rpt-mono font-semibold text-slate-900">{m.modulo}</td>
                              <td className="py-2 px-2 text-right rpt-num font-medium text-emerald-700">{m.exitosos}</td>
                              <td className="py-2 px-2 text-right rpt-num font-medium text-amber-700">{m.rechazados}</td>
                              <td className="py-2 px-2 text-right rpt-num font-medium text-rose-700">{m.errores}</td>
                              <td className={`py-2 px-3 text-right rpt-num font-semibold ${pctColor}`}>
                                {pctNum.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-3 py-4 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-500 text-center">
                    Sin eventos de sincronización SAP registrados en el rango seleccionado.
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

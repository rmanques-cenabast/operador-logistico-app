import React from 'react';
import {
  DollarSign,
  AlertOctagon,
  PackageX,
  TrendingDown,
  Activity,
  Camera,
  Eye,
  Database,
  ArrowRight
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { LineaNegocio, OverviewResponse } from '../../services/reportsService';
import { CLASSIFICATION_META, formatCLP, formatQty, formatShortDate, formatSignedCLP, formatSignedQty } from './reportBadges';

interface OverviewTabProps {
  data: OverviewResponse | null;
  loading: boolean;
  linea: LineaNegocio;
  trendDays: number;
  onChangeTrendDays: (days: number) => void;
  onJumpToReconciliation: (clasificacion?: string) => void;
  onJumpToOperations: () => void;
  onOpenTrace: (almacen: string, material: string) => void;
  onTriggerCapture: () => void;
  capturing: boolean;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  data,
  loading,
  linea,
  trendDays,
  onChangeTrendDays,
  onJumpToReconciliation,
  onJumpToOperations,
  onOpenTrace,
  onTriggerCapture,
  capturing
}) => {
  const accentColor = linea === 'INT' ? '#059669' : '#2563eb';

  if (loading && !data) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-slate-500 text-sm">
        Cargando resumen ejecutivo...
      </div>
    );
  }

  if (data && !data.tablesReady) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-8 text-center max-w-2xl mx-auto">
        <Database size={36} className="mx-auto text-amber-600 mb-3" />
        <h3 className="text-base font-bold text-amber-900">Tablas históricas pendientes de creación en SQL Server</h3>
        <p className="text-xs text-amber-800 mt-2 leading-relaxed">
          Ejecute el script SQL <code>create_reports_snapshot_tables.sql</code> en SQL Server para habilitar los
          snapshots diarios inmutables y el Motor de Conciliación WMS. Mientras tanto, la pestaña{' '}
          <strong>3. Operación Global</strong> ya se encuentra 100% operativa.
        </p>
        <button
          type="button"
          onClick={onJumpToOperations}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
        >
          Ir a Operación Global <ArrowRight size={14} />
        </button>
      </div>
    );
  }

  if (!data || !data.hasSnapshots || !data.snapshot) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-2xl mx-auto">
        <Camera size={40} className="mx-auto text-slate-400 mb-3" />
        <h3 className="text-base font-bold text-slate-800">Aún no existen cierres diarios registrados para esta línea</h3>
        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
          El cierre automático se ejecuta todos los días a las <strong>19:00 hrs (hora Chile)</strong>. También puede
          capturar la línea base inicial ahora mismo para comenzar el historial auditable en SQL Server.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
          <button
            type="button"
            disabled={capturing}
            onClick={onTriggerCapture}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-xs font-bold transition-colors disabled:opacity-50"
            style={{ background: accentColor }}
          >
            <Camera size={15} />
            {capturing ? 'Capturando cierre en SAP...' : 'Capturar Primer Cierre (Línea Base)'}
          </button>
          <button
            type="button"
            onClick={onJumpToOperations}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100"
          >
            Ver Operación Global <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  const { kpis, snapshot, trend, topAlertas } = data;
  const chartTrend = trend.map((t) => ({
    ...t,
    label: formatShortDate(t.fechaCorte).slice(0, 5),
    valorLibreM: Math.round(t.valorLibreCLP / 1_000_000),
    valorCalidadM: Math.round(t.valorCalidadCLP / 1_000_000),
    valorBloqueadoM: Math.round(t.valorBloqueadoCLP / 1_000_000)
  }));

  return (
    <div className="space-y-5">
      {/* Alerta si el snapshot es PARCIAL */}
      {snapshot.estado === 'PARCIAL' && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-3 flex-wrap">
          <div>
            <strong>Cierre Parcial ({snapshot.almacenesCapturados}/{snapshot.almacenesEsperados} almacenes):</strong>{' '}
            No se pudieron leer desde SAP los almacenes <strong>{snapshot.almacenesFallidos.join(', ')}</strong>. Fueron
            excluidos de la conciliación para evitar falsos quiebres.
          </div>
        </div>
      )}

      {/* 5 Tarjetas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* KPI 1: Stock Valorizado Total */}
        <button
          type="button"
          onClick={() => onJumpToReconciliation('TODOS')}
          className="text-left bg-white p-4 rounded-lg border border-slate-200 hover:border-blue-400 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Stock Valorizado</span>
            <DollarSign size={16} className="text-slate-400" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">{formatCLP(kpis.valorizadoTotalCLP)}</div>
          <div
            className={`text-xs font-semibold mt-1 ${
              kpis.variacionValorizadoCLP > 0
                ? 'text-emerald-700'
                : kpis.variacionValorizadoCLP < 0
                ? 'text-rose-700'
                : 'text-slate-500'
            }`}
          >
            {formatSignedCLP(kpis.variacionValorizadoCLP)} vs cierre ant.
          </div>
          <div className="text-[10px] text-slate-400 mt-1.5">
            {snapshot.totalMateriales.toLocaleString('es-CL')} SKUs · {snapshot.totalLotes.toLocaleString('es-CL')} lotes
          </div>
        </button>

        {/* KPI 2: Desfases No Explicados */}
        <button
          type="button"
          onClick={() => onJumpToReconciliation('DESFASES')}
          className="text-left bg-white p-4 rounded-lg border border-slate-200 hover:border-rose-400 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Desfases No Explicados</span>
            <AlertOctagon size={16} className={kpis.desfasesNoExplicadosCount > 0 ? 'text-rose-600' : 'text-emerald-500'} />
          </div>
          <div className={`text-2xl font-extrabold ${kpis.desfasesNoExplicadosCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {kpis.desfasesNoExplicadosCount.toLocaleString('es-CL')}{' '}
            <span className="text-xs font-semibold text-slate-500">SKUs</span>
          </div>
          <div className="text-xs font-semibold text-slate-700 mt-1">
            Neto: {formatSignedQty(kpis.desfasesUnidadesNetas)} UN ({formatCLP(kpis.desfasesImpactoCLP)})
          </div>
          <div className="text-[10px] text-amber-700 mt-1">
            + {kpis.desfasesPendientesSapCount} con docs pendientes SAP
          </div>
        </button>

        {/* KPI 3: Quiebres de Stock */}
        <button
          type="button"
          onClick={() => onJumpToReconciliation('QUIEBRE')}
          className="text-left bg-white p-4 rounded-lg border border-slate-200 hover:border-rose-400 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Quiebres de Stock</span>
            <PackageX size={16} className={kpis.quiebresCount > 0 ? 'text-rose-600' : 'text-emerald-500'} />
          </div>
          <div className={`text-2xl font-extrabold ${kpis.quiebresCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {kpis.quiebresCount.toLocaleString('es-CL')}{' '}
            <span className="text-xs font-semibold text-slate-500">SKUs</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Cayeron a 0 UN libres hoy en almacén {linea === 'FP' ? '6101' : '6001'}
          </div>
        </button>

        {/* KPI 4: Riesgo de Quiebre */}
        <button
          type="button"
          onClick={() => onJumpToReconciliation('RIESGO_QUIEBRE')}
          className="text-left bg-white p-4 rounded-lg border border-slate-200 hover:border-orange-400 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Riesgo de Quiebre</span>
            <TrendingDown size={16} className={kpis.riesgoQuiebreCount > 0 ? 'text-orange-500' : 'text-emerald-500'} />
          </div>
          <div className={`text-2xl font-extrabold ${kpis.riesgoQuiebreCount > 0 ? 'text-orange-600' : 'text-emerald-700'}`}>
            {kpis.riesgoQuiebreCount.toLocaleString('es-CL')}{' '}
            <span className="text-xs font-semibold text-slate-500">SKUs</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Demanda Outbound pendiente supera stock libre
          </div>
        </button>

        {/* KPI 5: Salud Sincronización SAP */}
        <button
          type="button"
          onClick={onJumpToOperations}
          className="text-left bg-white p-4 rounded-lg border border-slate-200 hover:border-amber-400 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Salud Sync SAP</span>
            <Activity size={16} className={kpis.saludSap.totalPendientesOErrores > 0 ? 'text-amber-500' : 'text-emerald-500'} />
          </div>
          <div
            className={`text-2xl font-extrabold ${
              kpis.saludSap.totalPendientesOErrores > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {kpis.saludSap.totalPendientesOErrores.toLocaleString('es-CL')}{' '}
            <span className="text-xs font-semibold text-slate-500">docs</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1.5">
            Inb: <strong>{kpis.saludSap.inboundPendientes}</strong> · Out: <strong>{kpis.saludSap.outboundPendientes}</strong> · Aj:{' '}
            <strong>{kpis.saludSap.ajustesPendientes}</strong>
          </div>
        </button>
      </div>

      {/* Gráficos de Tendencia */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
                Evolución Valorizado por Estado (MM CLP)
              </h4>
              <p className="text-[11px] text-slate-500">Libre / Control Calidad / Bloqueado</p>
            </div>
            <div className="flex gap-1">
              {[14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeTrendDays(d)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded border transition-colors ${
                    trendDays === d
                      ? 'text-white border-transparent'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                  style={trendDays === d ? { background: accentColor } : undefined}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
          <div className="h-64 w-full">
            {chartTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={50} unit="M" />
                  <Tooltip
                    formatter={(val: any, name: any) => [`$${Number(val).toLocaleString('es-CL')} MM`, String(name)]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="valorLibreM" name="Libre" stackId="1" stroke="#059669" fill="#10b981" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="valorCalidadM" name="Calidad" stackId="1" stroke="#d97706" fill="#f59e0b" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="valorBloqueadoM" name="Bloqueado" stackId="1" stroke="#dc2626" fill="#ef4444" fillOpacity={0.35} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Sin historial suficiente para tendencia.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200">
          <div className="mb-4">
            <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
              Conteo Diario de Desfases y Quiebres
            </h4>
            <p className="text-[11px] text-slate-500">SKUs con alerta detectados al cierre</p>
          </div>
          <div className="h-64 w-full">
            {chartTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="desfases" name="Desfases" fill="#e11d48" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="quiebres" name="Quiebres" fill="#7c3aed" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="riesgoQuiebre" name="Riesgo Quiebre" fill="#f97316" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Sin historial suficiente para tendencia.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top 5 Alertas Críticas del Día */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
              Top 5 Alertas Críticas del Cierre ({formatShortDate(snapshot.fechaCorte)})
            </h4>
            <p className="text-[11px] text-slate-500">Priorizadas por severidad e impacto en CLP</p>
          </div>
          <button
            type="button"
            onClick={() => onJumpToReconciliation('DESFASES')}
            className="text-xs font-bold hover:underline flex items-center gap-1"
            style={{ color: accentColor }}
          >
            Ver cartola completa <ArrowRight size={13} />
          </button>
        </div>

        {topAlertas.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-2.5 px-4 text-left">Almacén</th>
                  <th className="py-2.5 px-4 text-left">Material</th>
                  <th className="py-2.5 px-4 text-left">Estado</th>
                  <th className="py-2.5 px-4 text-right">Ayer → Hoy</th>
                  <th className="py-2.5 px-4 text-right">Desfase (UN / CLP)</th>
                  <th className="py-2.5 px-4 text-left">Motivo</th>
                  <th className="py-2.5 px-4 text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {topAlertas.map((item) => {
                  const meta = CLASSIFICATION_META[item.clasificacion];
                  return (
                    <tr key={`${item.almacen}-${item.codigoMaterial}`} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-bold text-slate-800">
                        {item.almacen}
                        {item.almacenNombre && <div className="text-[10px] font-normal text-slate-500">{item.almacenNombre}</div>}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{item.codigoMaterial}</td>
                      <td className="py-2.5 px-4">
                        <span
                          className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                        >
                          {meta.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {formatQty(item.stockAyerTotal)} → <strong>{formatQty(item.stockHoyTotal)}</strong>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div
                          className={`font-bold ${
                            item.desfaseUnidades < 0
                              ? 'text-rose-700'
                              : item.desfaseUnidades > 0
                              ? 'text-purple-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {formatSignedQty(item.desfaseUnidades)} UN
                        </div>
                        <div className="text-[10px] text-slate-500">{formatCLP(item.desfaseValorCLP)}</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 max-w-xs">{item.motivoResumen}</td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenTrace(item.almacen, item.codigoMaterial)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                        >
                          <Eye size={13} /> Detalle
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-emerald-700 font-semibold">
            Sin alertas críticas ni desfases no explicados en este cierre.
          </div>
        )}
      </div>
    </div>
  );
};

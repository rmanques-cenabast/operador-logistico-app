import React from 'react';
import {
  DollarSign,
  AlertOctagon,
  PackageX,
  TrendingDown,
  TrendingUp,
  Activity,
  Camera,
  Eye,
  Database,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  LineChart as LineChartIcon,
  Layers,
  ShieldCheck,
  Clock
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
  ResponsiveContainer
} from 'recharts';
import { LineaNegocio, OverviewResponse } from '../../services/reportsService';
import {
  CLASSIFICATION_META,
  formatCLP,
  formatQty,
  formatShortDate,
  formatSignedCLP,
  formatSignedQty
} from './reportBadges';
import {
  ReportEmptyState,
  ReportErrorBanner,
  ReportKpiCard,
  ReportSectionHeader,
  ReportSkeletonKpis,
  ReportSkeletonTableRows
} from './ReportPrimitives';

interface OverviewTabProps {
  data: OverviewResponse | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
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
  error,
  onRetry,
  linea,
  trendDays,
  onChangeTrendDays,
  onJumpToReconciliation,
  onJumpToOperations,
  onOpenTrace,
  onTriggerCapture,
  capturing
}) => {
  if (loading && !data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando resumen ejecutivo">
        <div className="rpt-skeleton h-12 w-full rounded-xl" />
        <ReportSkeletonKpis count={4} columnsClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" />
        <div className="rpt-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <div className="rpt-skeleton h-4 w-56" />
          </div>
          <table className="rpt-table">
            <tbody>
              <ReportSkeletonTableRows rows={4} cols={7} />
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return <ReportErrorBanner message={error} onRetry={onRetry} />;
  }

  if (data && !data.tablesReady) {
    return (
      <div className="rpt-card border-amber-200 bg-amber-50/70 p-2">
        <ReportEmptyState
          icon={<Database size={22} className="text-amber-700" />}
          title="Tablas históricas pendientes de creación"
          description="Ejecuta el script create_reports_snapshot_tables.sql en SQL Server para habilitar los cierres diarios y la conciliación. La vista de Operación diaria ya está disponible."
          action={
            <button
              type="button"
              onClick={onJumpToOperations}
              className="rpt-btn-primary rpt-focus inline-flex items-center gap-2 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Ir a Operación diaria
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          }
        />
      </div>
    );
  }

  if (!data || !data.hasSnapshots || !data.snapshot) {
    return (
      <div className="rpt-card">
        <ReportEmptyState
          icon={<Camera size={22} />}
          title="Aún no existen cierres diarios registrados"
          description="El cierre automático corre todos los días a las 19:00 hrs. También puedes capturar el primer cierre ahora mismo para iniciar el historial."
          action={
            <>
              <button
                type="button"
                disabled={capturing}
                onClick={onTriggerCapture}
                className="rpt-btn-primary rpt-focus inline-flex items-center gap-2 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Camera size={14} aria-hidden="true" />
                {capturing ? 'Capturando cierre...' : 'Capturar primer cierre'}
              </button>
              <button
                type="button"
                onClick={onJumpToOperations}
                className="rpt-btn-secondary rpt-focus inline-flex items-center gap-2 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Ver Operación diaria
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
    );
  }

  const { kpis, snapshot, trend, topAlertas } = data;
  const chartTrend = trend.map((t) => ({
    ...t,
    label: formatShortDate(t.fechaCorte).slice(0, 5),
    valorTotalM: Math.round(t.valorTotalCLP / 1_000_000),
    valorLibreM: Math.round(t.valorLibreCLP / 1_000_000),
    valorCalidadM: Math.round(t.valorCalidadCLP / 1_000_000),
    valorBloqueadoM: Math.round(t.valorBloqueadoCLP / 1_000_000)
  }));

  const totalVal = Math.max(1, kpis.valorLibreCLP + kpis.valorCalidadCLP + kpis.valorBloqueadoCLP);
  const pctLibre = (kpis.valorLibreCLP / totalVal) * 100;
  const pctCalidad = (kpis.valorCalidadCLP / totalVal) * 100;
  const pctBloq = (kpis.valorBloqueadoCLP / totalVal) * 100;

  const totalUnidadesFisicas =
    Number(snapshot.totalUnidadesLibre || 0) +
    Number(snapshot.totalUnidadesCalidad || 0) +
    Number(snapshot.totalUnidadesBloq || 0);

  const hasCritical = kpis.desfasesNoExplicadosCount > 0 || kpis.quiebresCount > 0;
  const hasWarning =
    snapshot.estado === 'PARCIAL' ||
    kpis.riesgoQuiebreCount > 0 ||
    kpis.saludSap.totalPendientesOErrores > 0;

  const hasAnyHistoricalAlert = chartTrend.some(
    (d) => d.desfases > 0 || d.quiebres > 0 || d.riesgoQuiebre > 0
  );

  const alertSummaryParts: string[] = [];
  if (kpis.desfasesNoExplicadosCount > 0) {
    alertSummaryParts.push(`${kpis.desfasesNoExplicadosCount} con diferencia de stock`);
  }
  if (kpis.quiebresCount > 0) {
    alertSummaryParts.push(`${kpis.quiebresCount} quiebres de stock`);
  }
  if (kpis.riesgoQuiebreCount > 0) {
    alertSummaryParts.push(`${kpis.riesgoQuiebreCount} en riesgo de quiebre`);
  }
  if (kpis.saludSap.totalPendientesOErrores > 0) {
    alertSummaryParts.push(`${kpis.saludSap.totalPendientesOErrores} docs pendientes en SAP`);
  }

  const primaryCtaLabel = hasCritical
    ? kpis.desfasesNoExplicadosCount > 0
      ? 'Revisar diferencias'
      : 'Revisar quiebres'
    : kpis.riesgoQuiebreCount > 0
    ? 'Revisar riesgo de quiebre'
    : 'Revisar cola SAP';

  const handlePrimaryCta = () => {
    if (hasCritical) {
      onJumpToReconciliation(kpis.desfasesNoExplicadosCount > 0 ? 'DESFASES' : 'QUIEBRE');
    } else if (kpis.riesgoQuiebreCount > 0) {
      onJumpToReconciliation('RIESGO_QUIEBRE');
    } else {
      onJumpToOperations();
    }
  };

  const stockBreakdownRows = [
    {
      key: 'libre',
      label: 'Libre utilización',
      sublabel: 'Disponible para venta y despacho',
      dotClass: 'bg-emerald-500',
      barClass: 'bg-emerald-500',
      pct: pctLibre,
      valorCLP: kpis.valorLibreCLP,
      unidades: Number(snapshot.totalUnidadesLibre || 0)
    },
    {
      key: 'calidad',
      label: 'Control calidad',
      sublabel: 'En inspección o liberación ISP',
      dotClass: 'bg-amber-500',
      barClass: 'bg-amber-500',
      pct: pctCalidad,
      valorCLP: kpis.valorCalidadCLP,
      unidades: Number(snapshot.totalUnidadesCalidad || 0)
    },
    {
      key: 'bloqueado',
      label: 'Bloqueado',
      sublabel: 'Retenido, merma o vencimiento',
      dotClass: 'bg-rose-500',
      barClass: 'bg-rose-500',
      pct: pctBloq,
      valorCLP: kpis.valorBloqueadoCLP,
      unidades: Number(snapshot.totalUnidadesBloq || 0)
    }
  ];

  const recentAuditDays = [...chartTrend].reverse().slice(0, 6);

  return (
    <div className="space-y-5">
      {error && <ReportErrorBanner message={error} onRetry={onRetry} />}

      {/* ====================================================================
          ZONA 1: ESTADO DEL CIERRE + 4 KPIs EJECUTIVOS
          ==================================================================== */}
      <div className="space-y-4">
        {/* Semáforo de estado del día */}
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
            hasCritical
              ? 'bg-rose-50/90 border-rose-200 text-rose-950'
              : hasWarning
              ? 'bg-amber-50/90 border-amber-200 text-amber-950'
              : 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                hasCritical
                  ? 'bg-rose-100 text-rose-700'
                  : hasWarning
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
              aria-hidden="true"
            >
              {hasCritical ? (
                <AlertOctagon size={16} />
              ) : hasWarning ? (
                <AlertTriangle size={16} />
              ) : (
                <ShieldCheck size={16} />
              )}
            </div>
            <div className="text-xs leading-relaxed">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <strong className="font-semibold text-[13px]">
                  {hasCritical
                    ? 'Requiere revisión operativa'
                    : hasWarning
                    ? 'Atención preventiva recomendada'
                    : 'Bodega cuadrada sin alertas'}
                </strong>
                <span className="opacity-35" aria-hidden="true">|</span>
                <span>
                  Cierre <strong className="rpt-num">{formatShortDate(snapshot.fechaCorte)}</strong> (
                  {snapshot.almacenesCapturados}/{snapshot.almacenesEsperados} almacenes · Centro{' '}
                  <span className="rpt-mono font-medium">{snapshot.centro}</span>)
                </span>
              </div>
              <p className="opacity-85 mt-0.5">
                {alertSummaryParts.length > 0
                  ? alertSummaryParts.join(' · ')
                  : 'Todos los almacenes sin diferencias de stock ni quiebres en venta.'}
              </p>
            </div>
          </div>

          {(hasCritical || hasWarning) && (
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="rpt-focus inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer shrink-0 transition-colors shadow-sm"
            >
              {primaryCtaLabel}
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        {snapshot.estado === 'PARCIAL' && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-amber-900 text-xs flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              <strong>Cierre parcial:</strong> los almacenes{' '}
              <strong className="rpt-mono">{snapshot.almacenesFallidos.join(', ')}</strong> no respondieron desde SAP y fueron excluidos para evitar falsos quiebres.
            </span>
          </div>
        )}

        {/* 4 KPIs principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <ReportKpiCard
            label="Inventario valorizado"
            value={formatCLP(kpis.valorizadoTotalCLP)}
            icon={<DollarSign size={19} />}
            tone="accent"
            onClick={() => onJumpToReconciliation('TODOS')}
            ariaLabel="Ver detalle completo del inventario"
            sublabel={
              <span
                className={`inline-flex items-center gap-1 font-semibold rpt-num ${
                  kpis.variacionValorizadoCLP > 0
                    ? 'text-emerald-700'
                    : kpis.variacionValorizadoCLP < 0
                    ? 'text-rose-700'
                    : 'text-slate-500'
                }`}
              >
                {kpis.variacionValorizadoCLP > 0 && <TrendingUp size={13} aria-hidden="true" />}
                {kpis.variacionValorizadoCLP < 0 && <TrendingDown size={13} aria-hidden="true" />}
                {formatSignedCLP(kpis.variacionValorizadoCLP)}
                <span className="font-normal text-slate-500 ml-0.5">vs cierre anterior</span>
              </span>
            }
            footnote={
              <div className="flex items-center justify-between gap-2 rpt-num">
                <span>
                  <strong className="text-slate-800">{snapshot.totalMateriales.toLocaleString('es-CL')}</strong> materiales
                </span>
                <span>
                  <strong className="text-slate-800">{snapshot.totalLotes.toLocaleString('es-CL')}</strong> lotes
                </span>
              </div>
            }
          />

          <ReportKpiCard
            label="Diferencias de stock"
            value={kpis.desfasesNoExplicadosCount.toLocaleString('es-CL')}
            unit="materiales"
            icon={<AlertOctagon size={19} />}
            tone={kpis.desfasesNoExplicadosCount > 0 ? 'danger' : 'success'}
            onClick={() => onJumpToReconciliation('DESFASES')}
            ariaLabel="Ver materiales con diferencias de stock"
            sublabel={
              <span className="text-slate-700 font-medium rpt-num">
                Neto {formatSignedQty(kpis.desfasesUnidadesNetas)} UN · {formatCLP(kpis.desfasesImpactoCLP)}
              </span>
            }
            footnote={
              <span className={kpis.desfasesPendientesSapCount > 0 ? 'text-amber-800 font-medium' : 'text-slate-500'}>
                {kpis.desfasesPendientesSapCount > 0
                  ? `+ ${kpis.desfasesPendientesSapCount} pendientes en SAP`
                  : '100% cuadrado sin pendientes'}
                {(kpis.justificadosCount || 0) > 0 && (
                  <span className="text-emerald-700 font-semibold">
                    {' '}· {kpis.justificadosCount} justificada{kpis.justificadosCount === 1 ? '' : 's'}
                  </span>
                )}
              </span>
            }
          />

          <ReportKpiCard
            label="Quiebres y riesgo"
            value={kpis.quiebresCount.toLocaleString('es-CL')}
            unit="quiebres"
            icon={<PackageX size={19} />}
            tone={kpis.quiebresCount > 0 ? 'danger' : kpis.riesgoQuiebreCount > 0 ? 'warning' : 'success'}
            onClick={() => onJumpToReconciliation(kpis.quiebresCount > 0 ? 'QUIEBRE' : 'RIESGO_QUIEBRE')}
            ariaLabel="Ver materiales en quiebre o riesgo de quiebre"
            sublabel={
              <span className={kpis.riesgoQuiebreCount > 0 ? 'text-amber-800 font-semibold rpt-num' : 'text-slate-600 rpt-num'}>
                {kpis.riesgoQuiebreCount.toLocaleString('es-CL')} en riesgo de quiebre
              </span>
            }
            footnote={
              <span>
                Almacén venta <strong className="rpt-mono text-slate-700">{linea === 'FP' ? '6101' : '6001'}</strong> · Stock libre = 0 o bajo demanda
              </span>
            }
          />

          <ReportKpiCard
            label="Cola de integración SAP"
            value={kpis.saludSap.totalPendientesOErrores.toLocaleString('es-CL')}
            unit="docs"
            icon={<Activity size={19} />}
            tone={kpis.saludSap.totalPendientesOErrores > 0 ? 'warning' : 'success'}
            onClick={onJumpToOperations}
            ariaLabel="Revisar integración SAP en Operación diaria"
            sublabel={
              <span className="text-slate-600">
                {kpis.saludSap.totalPendientesOErrores > 0
                  ? 'Documentos pendientes o con error'
                  : 'Sincronización al día sin pendientes'}
              </span>
            }
            footnote={
              <div className="flex items-center gap-2 flex-wrap rpt-num">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                  Entradas <strong>{kpis.saludSap.inboundPendientes}</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                  Salidas <strong>{kpis.saludSap.outboundPendientes}</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                  Ajustes <strong>{kpis.saludSap.ajustesPendientes}</strong>
                </span>
              </div>
            }
          />
        </div>
      </div>

      {/* ====================================================================
          ZONA 2: DISTRIBUCIÓN DEL STOCK (5 cols) + CENTRO DE ATENCIÓN (7 cols)
          ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Panel izquierdo: Composición del inventario */}
        <section className="lg:col-span-5 rpt-card flex flex-col overflow-hidden">
          <ReportSectionHeader
            title="Composición del inventario"
            description="Valorizado y unidades físicas según estado en bodega."
            icon={<Layers size={15} />}
            rightSlot={
              <span className="text-xs font-semibold text-slate-700 rpt-num bg-slate-100 px-2.5 py-1 rounded-md">
                {totalUnidadesFisicas.toLocaleString('es-CL')} UN
              </span>
            }
          />

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {/* Barra segmentada proporcional */}
            <div>
              <div
                className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex gap-0.5"
                aria-label="Proporción de inventario libre, calidad y bloqueado"
              >
                {pctLibre > 0 && (
                  <div
                    className="h-full bg-emerald-500 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${pctLibre}%` }}
                    title={`Libre utilización: ${pctLibre.toFixed(1)}%`}
                  />
                )}
                {pctCalidad > 0 && (
                  <div
                    className="h-full bg-amber-500 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${pctCalidad}%` }}
                    title={`Control calidad: ${pctCalidad.toFixed(1)}%`}
                  />
                )}
                {pctBloq > 0 && (
                  <div
                    className="h-full bg-rose-500 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${pctBloq}%` }}
                    title={`Bloqueado: ${pctBloq.toFixed(1)}%`}
                  />
                )}
              </div>
            </div>

            {/* Desglose estructurado en 3 filas */}
            <div className="divide-y divide-slate-100">
              {stockBreakdownRows.map((row) => (
                <div key={row.key} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${row.dotClass}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">{row.label}</div>
                      <div className="text-[11px] text-slate-500 truncate">{row.sublabel}</div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 rpt-num">
                    <div className="text-xs font-bold text-slate-900">
                      {formatCLP(row.valorCLP)}
                      <span className="ml-1.5 text-[11px] font-medium text-slate-400">
                        ({row.pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {row.unidades.toLocaleString('es-CL')} UN
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pie técnico del cierre */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 rpt-num">
              <span>
                Cierre <strong className="text-slate-700">v{snapshot.versionDia}</strong> ·{' '}
                {snapshot.tipoEjecucion === 'AUTOMATICO' ? 'Automático' : 'Manual'}
              </span>
              <span>
                <strong className="text-slate-700">{snapshot.almacenesCapturados}/{snapshot.almacenesEsperados}</strong> almacenes
              </span>
            </div>
          </div>
        </section>

        {/* Panel derecho: Centro de alertas y pendientes operativos */}
        <section className="lg:col-span-7 rpt-card flex flex-col overflow-hidden">
          <ReportSectionHeader
            title={`Alertas y pendientes del cierre (${formatShortDate(snapshot.fechaCorte)})`}
            description={
              topAlertas.length > 0
                ? 'Top 5 materiales ordenados por severidad e impacto económico.'
                : 'Diagnóstico consolidado de conciliación, disponibilidad y cola SAP.'
            }
            icon={<AlertOctagon size={15} />}
            rightSlot={
              <button
                type="button"
                onClick={() => onJumpToReconciliation(topAlertas.length > 0 ? 'DESFASES' : 'TODOS')}
                className="rpt-focus inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--rpt-accent-ink)' }}
              >
                Ver conciliación completa
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            }
          />

          {topAlertas.length > 0 ? (
            <div className="flex-1 flex flex-col justify-between">
              <div className="overflow-x-auto">
                <table className="rpt-table text-[13px]">
                  <thead>
                    <tr>
                      <th className="py-2.5 px-3.5 text-left">Almacén</th>
                      <th className="py-2.5 px-3.5 text-left">Material</th>
                      <th className="py-2.5 px-3.5 text-left">Situación</th>
                      <th className="py-2.5 px-3.5 text-right">Ayer → Hoy</th>
                      <th className="py-2.5 px-3.5 text-right">Diferencia</th>
                      <th className="py-2.5 px-3.5 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topAlertas.map((item) => {
                      const meta = CLASSIFICATION_META[item.clasificacion];
                      return (
                        <tr
                          key={`${item.almacen}-${item.codigoMaterial}`}
                          className="hover:bg-slate-50/90 transition-colors"
                        >
                          <td className="py-2.5 px-3.5">
                            <div className="rpt-mono font-semibold text-xs text-slate-900">{item.almacen}</div>
                            {item.almacenNombre && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[130px]">
                                {item.almacenNombre}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3.5 rpt-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {item.codigoMaterial}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                              style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: meta.dot }}
                                aria-hidden="true"
                              />
                              {meta.shortLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-right rpt-num text-xs whitespace-nowrap text-slate-600">
                            {formatQty(item.stockAyerTotal)}{' '}
                            <span className="text-slate-400" aria-hidden="true">→</span>{' '}
                            <strong className="text-slate-900 font-semibold">{formatQty(item.stockHoyTotal)}</strong>
                          </td>
                          <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                            <div
                              className={`rpt-num text-xs font-semibold ${
                                item.desfaseUnidades < 0
                                  ? 'text-rose-700'
                                  : item.desfaseUnidades > 0
                                  ? 'text-purple-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSignedQty(item.desfaseUnidades)} UN
                            </div>
                            <div className="rpt-num text-[11px] text-slate-500">
                              {formatCLP(item.desfaseValorCLP)}
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenTrace(item.almacen, item.codigoMaterial)}
                              className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1 px-2.5 h-7 rounded-md text-xs font-semibold cursor-pointer"
                            >
                              <Eye size={12} aria-hidden="true" />
                              Ver
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {kpis.saludSap.totalPendientesOErrores > 0 && (
                <div className="px-4 py-2.5 bg-amber-50/70 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 text-amber-900 font-medium">
                    <Clock size={14} className="text-amber-700 shrink-0" aria-hidden="true" />
                    <span>
                      Además hay <strong>{kpis.saludSap.totalPendientesOErrores}</strong> docs pendientes en cola SAP
                      (Entradas {kpis.saludSap.inboundPendientes} · Salidas {kpis.saludSap.outboundPendientes} · Ajustes{' '}
                      {kpis.saludSap.ajustesPendientes}).
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onJumpToOperations}
                    className="rpt-focus text-xs font-semibold text-amber-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    Ver Operación diaria
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Checklist estructurado cuando no hay alertas de conciliación */
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                {/* Fila 1: Conciliación */}
                <div className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={16} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">Conciliación de stock cuadrada</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        0 diferencias no explicadas en los {snapshot.totalMateriales.toLocaleString('es-CL')} materiales del cierre.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                    Sin diferencias
                  </span>
                </div>

                {/* Fila 2: Quiebres y riesgo */}
                <div className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <ShieldCheck size={16} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">Disponibilidad comercial sin quiebres</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Almacén de venta <strong className="rpt-mono text-slate-800">{linea === 'FP' ? '6101' : '6001'}</strong> con 0 quiebres y 0 materiales en riesgo.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                    Operativo
                  </span>
                </div>

                {/* Fila 3: Cola de integración SAP (resalta en ámbar si hay pendientes) */}
                <div
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    kpis.saludSap.totalPendientesOErrores > 0
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-emerald-200/80 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        kpis.saludSap.totalPendientesOErrores > 0
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {kpis.saludSap.totalPendientesOErrores > 0 ? (
                        <AlertTriangle size={16} aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={16} aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {kpis.saludSap.totalPendientesOErrores > 0
                          ? `${kpis.saludSap.totalPendientesOErrores} documentos pendientes de contabilizar en SAP`
                          : 'Cola de integración SAP al día'}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 rpt-num">
                        {kpis.saludSap.totalPendientesOErrores > 0
                          ? `Entradas: ${kpis.saludSap.inboundPendientes} · Salidas: ${kpis.saludSap.outboundPendientes} · Ajustes: ${kpis.saludSap.ajustesPendientes}`
                          : 'Sin entradas, salidas ni ajustes pendientes de envío.'}
                      </p>
                    </div>
                  </div>

                  {kpis.saludSap.totalPendientesOErrores > 0 ? (
                    <button
                      type="button"
                      onClick={onJumpToOperations}
                      className="rpt-focus inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer transition-colors shadow-sm"
                    >
                      Ir a Operación
                      <ArrowRight size={12} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      Al día
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ====================================================================
          ZONA 3: TENDENCIA HISTÓRICA (7 cols valorizado + 5 cols incidencias)
          ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 rpt-card flex flex-col overflow-hidden">
          <ReportSectionHeader
            title="Evolución del inventario valorizado (MM CLP)"
            description="Histórico diario por estado de disponibilidad."
            icon={<LineChartIcon size={15} />}
            rightSlot={
              <div className="flex items-center gap-3 flex-wrap">
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    Libre
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                    Calidad
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
                    Bloqueado
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Ventana de días de tendencia"
                  className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/90"
                >
                  {[14, 30].map((d) => {
                    const active = trendDays === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeTrendDays(d)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all rpt-focus rpt-num ${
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
            }
          />
          <div className="p-4 flex-1">
            <div className="h-60 w-full">
              {chartTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartTrend} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id="rptGradLibre" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.04} />
                      </linearGradient>
                      <linearGradient id="rptGradCalidad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                      </linearGradient>
                      <linearGradient id="rptGradBloq" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      dy={4}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                      width={54}
                      unit="M"
                    />
                    <Tooltip
                      formatter={(val: any, name: any) => [`$${Number(val).toLocaleString('es-CL')} MM`, String(name)]}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
                        fontSize: '12px'
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="valorLibreM"
                      name="Libre"
                      stackId="1"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#rptGradLibre)"
                      dot={chartTrend.length <= 10 ? { r: 3, fill: '#059669', strokeWidth: 0 } : false}
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="valorCalidadM"
                      name="Calidad"
                      stackId="1"
                      stroke="#d97706"
                      strokeWidth={2}
                      fill="url(#rptGradCalidad)"
                      dot={chartTrend.length <= 10 ? { r: 3, fill: '#d97706', strokeWidth: 0 } : false}
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="valorBloqueadoM"
                      name="Bloqueado"
                      stackId="1"
                      stroke="#dc2626"
                      strokeWidth={2}
                      fill="url(#rptGradBloq)"
                      dot={chartTrend.length <= 10 ? { r: 3, fill: '#dc2626', strokeWidth: 0 } : false}
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Sin historial suficiente para graficar tendencia.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 rpt-card flex flex-col overflow-hidden">
          <ReportSectionHeader
            title="Historial de alertas por cierre"
            description="Diferencias, quiebres y riesgos detectados por día."
            icon={<BarChart3 size={15} />}
          />
          <div className="p-4 flex-1 flex flex-col justify-center">
            {chartTrend.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-500">
                Sin historial suficiente para graficar alertas.
              </div>
            ) : hasAnyHistoricalAlert ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartTrend} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      dy={4}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                      width={32}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
                        fontSize: '12px'
                      }}
                    />
                    <Bar dataKey="desfases" name="Diferencias" fill="#e11d48" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="quiebres" name="Quiebres" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="riesgoQuiebre" name="Riesgo quiebre" fill="#ea580c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              /* En vez de un gráfico vacío en blanco, muestra una bitácora limpia de cierres sin incidencias */
              <div className="flex flex-col justify-between h-full gap-3">
                <div className="px-3.5 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center gap-2.5">
                  <CheckCircle2 size={17} className="text-emerald-600 shrink-0" aria-hidden="true" />
                  <div className="text-xs">
                    <p className="font-semibold text-emerald-900">
                      0 incidencias en los últimos {chartTrend.length} cierre{chartTrend.length === 1 ? '' : 's'}
                    </p>
                    <p className="text-[11px] text-emerald-800/80 mt-0.5">
                      Sin diferencias no explicadas, quiebres ni alertas de riesgo en el período.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                  {recentAuditDays.map((day) => (
                    <div
                      key={day.idSnapshot}
                      className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                        <span className="rpt-mono font-semibold text-slate-800">
                          {formatShortDate(day.fechaCorte)}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">0 dif. · 0 quiebres</span>
                      <span className="rpt-num font-semibold text-slate-700">
                        ${day.valorTotalM.toLocaleString('es-CL')} MM
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

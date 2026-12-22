import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  X,
  Scale,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import {
  LineaNegocio,
  MOTIVOS_JUSTIFICACION_MAP,
  ReconciliationResponse,
  reportsService
} from '../../services/reportsService';
import { WAREHOUSES_FARMACIAS, WAREHOUSES_INTERMEDIACION } from '../../constants/warehouses';
import { CLASSIFICATION_META, formatCLP, formatQty, formatSignedQty } from './reportBadges';
import {
  ReportEmptyState,
  ReportErrorBanner,
  ReportSkeletonTableRows
} from './ReportPrimitives';
import { useDebounce } from '../../hooks/useDebounce';

interface ReconciliationTabProps {
  linea: LineaNegocio;
  fecha?: string;
  idSnapshot?: number;
  initialClassification: string;
  refreshTrigger?: number;
  onClassificationConsumed?: () => void;
  onOpenTrace: (almacen: string, material: string) => void;
}

const FILTER_PILLS: Array<{ key: string; label: string }> = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'CON_MOVIMIENTO', label: 'Con movimientos' },
  { key: 'FALTANTE_NO_EXPLICADO', label: 'Faltantes' },
  { key: 'SOBRANTE_NO_EXPLICADO', label: 'Sobrantes' },
  { key: 'QUIEBRE', label: 'Quiebres' },
  { key: 'RIESGO_QUIEBRE', label: 'Riesgo quiebre' },
  { key: 'DESFASE_PENDIENTE_SAP', label: 'Pendientes SAP' },
  { key: 'AUMENTO_ATIPICO', label: 'Aumentos atípicos' },
  { key: 'VARIACION_EXPLICADA', label: 'Cuadrados' },
  { key: 'SIN_CAMBIOS', label: 'Sin cambios' }
];

export const ReconciliationTab: React.FC<ReconciliationTabProps> = ({
  linea,
  fecha,
  idSnapshot,
  initialClassification,
  refreshTrigger = 0,
  onOpenTrace
}) => {
  const [almacen, setAlmacen] = useState('TODOS');
  const [clasificacion, setClasificacion] = useState(initialClassification || 'TODOS');
  const [estadoGestion, setEstadoGestion] = useState<'TODOS' | 'PENDIENTE' | 'JUSTIFICADO'>('TODOS');
  const [soloDesfases, setSoloDesfases] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReconciliationResponse | null>(null);

  const warehouses = linea === 'INT' ? WAREHOUSES_INTERMEDIACION : WAREHOUSES_FARMACIAS;

  useEffect(() => {
    setClasificacion(initialClassification || 'TODOS');
    setPage(1);
  }, [initialClassification]);

  useEffect(() => {
    setAlmacen('TODOS');
    setPage(1);
  }, [linea, fecha, idSnapshot]);

  const loadReconciliation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportsService.getReconciliation({
        linea,
        fecha,
        idSnapshot,
        almacen,
        clasificacion,
        estadoGestion,
        soloDesfases,
        search: debouncedSearch,
        page,
        limit: 50
      });
      setResult(res);
    } catch (e: any) {
      setError(e?.message || 'Error al cargar la cartola de conciliación.');
    } finally {
      setLoading(false);
    }
  }, [linea, fecha, idSnapshot, almacen, clasificacion, estadoGestion, soloDesfases, debouncedSearch, page]);

  useEffect(() => {
    loadReconciliation();
  }, [loadReconciliation, refreshTrigger]);

  const counts = result?.countsByClassification || {};
  const totalAll = Object.entries(counts)
    .filter(([k]) => k !== 'CON_MOVIMIENTO')
    .reduce((a, [, b]) => a + b, 0);
  const gestionCounts = result?.countsByGestion || { pendientesAlerta: 0, justificados: 0 };
  const totalMovInternos = result?.totals.totalMovimientosInternos || 0;
  const totalAjustesBrutos = result?.totals.totalAjustesBrutos || 0;
  const hasNetAjustes = Math.abs(result?.totals.totalAjustes || 0) > 0.0005;
  const hasInternalAjustes = totalMovInternos > 0.0005;
  const hasZeroNetTransfers = !hasNetAjustes && totalAjustesBrutos > 0.0005;
  const hasActiveFilters =
    almacen !== 'TODOS' ||
    clasificacion !== 'TODOS' ||
    estadoGestion !== 'TODOS' ||
    soloDesfases ||
    searchInput.trim().length > 0;

  const handleResetFilters = () => {
    setAlmacen('TODOS');
    setClasificacion('TODOS');
    setEstadoGestion('TODOS');
    setSoloDesfases(false);
    setSearchInput('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* 1. Ecuación visual de inventario (fórmula clara de bodega) */}
      {result && result.snapshot && (
        <section aria-label="Fórmula de conciliación de inventario" className="rpt-card px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-slate-700">
              Balance de inventario ({result.totals.totalRegistros.toLocaleString('es-CL')}{' '}
              {result.totals.totalRegistros === 1 ? 'material' : 'materiales'})
            </span>
            <span className="text-[11px] text-slate-500">
              Ayer + Entradas − Salidas ± Ajustes = Esperado vs Real en SAP
            </span>
          </div>

          <div className="flex flex-wrap xl:flex-nowrap items-stretch gap-2">
            <div className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col justify-center">
              <div className="text-[11px] font-medium text-slate-500">Stock ayer</div>
              <div className="text-base font-bold text-slate-900 rpt-num mt-0.5 leading-tight">
                {formatQty(result.totals.totalStockAyer)}
              </div>
            </div>

            <span className="text-sm font-bold text-emerald-600 px-0.5 hidden sm:inline-flex items-center" aria-hidden="true">+</span>

            <div className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200/80 flex flex-col justify-center">
              <div className="text-[11px] font-medium text-emerald-800">Entradas</div>
              <div className="text-base font-bold text-emerald-700 rpt-num mt-0.5 leading-tight">
                +{formatQty(result.totals.totalInbound)}
              </div>
            </div>

            <span className="text-sm font-bold text-blue-600 px-0.5 hidden sm:inline-flex items-center" aria-hidden="true">−</span>

            <div className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-blue-50/50 border border-blue-200/80 flex flex-col justify-center">
              <div className="text-[11px] font-medium text-blue-800">Salidas</div>
              <div className="text-base font-bold text-blue-700 rpt-num mt-0.5 leading-tight">
                −{formatQty(result.totals.totalOutbound)}
              </div>
            </div>

            <span className="text-sm font-bold text-amber-600 px-0.5 hidden sm:inline-flex items-center" aria-hidden="true">±</span>

            <div
              className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-amber-50/50 border border-amber-200/80 flex flex-col justify-center"
              title={
                hasInternalAjustes
                  ? `Ajuste neto en stock total: ${formatSignedQty(result.totals.totalAjustes)} UN · Cambio de estado interno (321/344): ${formatQty(totalMovInternos)} UN`
                  : hasZeroNetTransfers
                  ? `Traspasos entre almacenes: ${formatQty(totalAjustesBrutos / 2)} UN (neto global 0 UN)`
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-amber-800">Ajustes</span>
                {!hasNetAjustes && hasInternalAjustes && (
                  <span className="text-[10px] font-semibold text-amber-700/80 whitespace-nowrap">
                    Cambio estado
                  </span>
                )}
                {!hasNetAjustes && !hasInternalAjustes && hasZeroNetTransfers && (
                  <span className="text-[10px] font-semibold text-amber-700/80 whitespace-nowrap">
                    Traspaso
                  </span>
                )}
              </div>
              <div className="text-base font-bold text-amber-700 rpt-num mt-0.5 leading-tight whitespace-nowrap">
                {hasNetAjustes
                  ? formatSignedQty(result.totals.totalAjustes)
                  : hasInternalAjustes
                  ? formatQty(totalMovInternos)
                  : hasZeroNetTransfers
                  ? formatQty(totalAjustesBrutos / 2)
                  : formatSignedQty(result.totals.totalAjustes)}
                {hasNetAjustes && hasInternalAjustes && (
                  <span className="ml-1.5 text-[11px] font-medium text-amber-700/80">
                    (+{formatQty(totalMovInternos)} int.)
                  </span>
                )}
              </div>
            </div>

            <span className="text-sm font-bold text-slate-400 px-0.5 hidden sm:inline-flex items-center" aria-hidden="true">=</span>

            <div className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-slate-100/80 border border-slate-300/80 flex flex-col justify-center">
              <div className="text-[11px] font-semibold text-slate-600">Esperado</div>
              <div className="text-base font-bold text-slate-900 rpt-num mt-0.5 leading-tight">
                {formatQty(result.totals.totalStockEsperado)}
              </div>
            </div>

            <span className="text-[11px] font-semibold uppercase text-slate-400 px-0.5 hidden sm:inline-flex items-center" aria-hidden="true">vs</span>

            <div className="flex-1 min-w-[115px] px-3 py-2.5 rounded-lg bg-white border-2 border-slate-300 flex flex-col justify-center">
              <div className="text-[11px] font-semibold text-slate-700">Real en SAP</div>
              <div className="text-base font-bold text-slate-900 rpt-num mt-0.5 leading-tight">
                {formatQty(result.totals.totalStockHoy)}
              </div>
            </div>

            <span className="hidden sm:inline-flex items-center text-slate-400 shrink-0" aria-hidden="true">
              <ArrowRight size={15} />
            </span>

            <div
              className={`flex-1 min-w-[135px] px-3 py-2.5 rounded-lg border flex flex-col justify-center ${
                Math.abs(result.totals.totalDesfaseUnidades) > 0.0005
                  ? 'bg-rose-50/80 border-rose-200'
                  : 'bg-emerald-50/70 border-emerald-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`text-[11px] font-semibold ${
                    Math.abs(result.totals.totalDesfaseUnidades) > 0.0005 ? 'text-rose-800' : 'text-emerald-800'
                  }`}
                >
                  Diferencia neta
                </span>
                <span className="text-[11px] font-medium text-slate-500 rpt-num whitespace-nowrap">
                  {formatCLP(result.totals.totalDesfaseValorCLP)}
                </span>
              </div>
              <div
                className={`text-base font-bold rpt-num mt-0.5 leading-tight ${
                  Math.abs(result.totals.totalDesfaseUnidades) > 0.0005 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatSignedQty(result.totals.totalDesfaseUnidades)} UN
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. Barra de filtros */}
      <section className="rpt-card p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <label htmlFor="rec-almacen" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Almacén
            </label>
            <select
              id="rec-almacen"
              value={almacen}
              onChange={(e) => {
                setAlmacen(e.target.value);
                setPage(1);
              }}
              className="rpt-control w-full h-9 px-2.5 text-xs cursor-pointer"
            >
              <option value="TODOS">Todos los almacenes ({linea})</option>
              {warehouses.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[220px]">
            <label htmlFor="rec-material" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Buscar material
            </label>
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="rec-material"
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Código de material (ej. 500010065)..."
                className="rpt-control w-full h-9 pl-9 pr-8 text-xs rpt-mono"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setPage(1);
                  }}
                  aria-label="Limpiar búsqueda de material"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Filtro rápido de gestión (Pendientes vs Justificados) */}
          <div
            role="group"
            aria-label="Filtrar por estado de gestión"
            className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/90 h-9"
          >
            {(
              [
                { key: 'TODOS', label: 'Todos', count: null },
                { key: 'PENDIENTE', label: 'Pendientes', count: gestionCounts.pendientesAlerta },
                { key: 'JUSTIFICADO', label: 'Justificados', count: gestionCounts.justificados }
              ] as const
            ).map((opt) => {
              const active = estadoGestion === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setEstadoGestion(opt.key);
                    setPage(1);
                  }}
                  className={`rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.count !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] rpt-num ${
                        opt.key === 'JUSTIFICADO' && opt.count > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : opt.key === 'PENDIENTE' && opt.count > 0
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {opt.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 px-3 h-9 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors select-none">
            <input
              type="checkbox"
              checked={soloDesfases}
              onChange={(e) => {
                setSoloDesfases(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-blue-700 cursor-pointer"
            />
            <Filter size={13} aria-hidden="true" />
            Solo alertas / diferencias
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Limpiar
            </button>
          )}
        </div>

        {/* Pills de clasificación */}
        <div
          role="group"
          aria-label="Filtrar por estado de conciliación"
          className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100"
        >
          {FILTER_PILLS.map((pill) => {
            const isActive = clasificacion === pill.key;
            const countVal = pill.key === 'TODOS' ? totalAll : counts[pill.key] || 0;
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setClasificacion(pill.key);
                  setPage(1);
                }}
                className={`rpt-focus px-2.5 py-1 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-white border-transparent shadow-sm font-semibold'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                }`}
                style={isActive ? { backgroundColor: 'var(--rpt-accent)' } : undefined}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] rpt-num font-semibold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {countVal.toLocaleString('es-CL')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {error && <ReportErrorBanner message={error} onRetry={loadReconciliation} />}

      {/* 3. Tabla Cartola */}
      <section className="rpt-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="rpt-table text-[13px]">
            <thead>
              <tr>
                <th className="py-3 px-3.5 text-left">Almacén</th>
                <th className="py-3 px-3.5 text-left">Material</th>
                <th className="py-3 px-3 text-right">Stock ayer</th>
                <th className="py-3 px-3 text-right">+ Entradas</th>
                <th className="py-3 px-3 text-right">− Salidas</th>
                <th className="py-3 px-3 text-right">± Ajustes</th>
                <th className="py-3 px-3 text-right">Esperado</th>
                <th className="py-3 px-3 text-right">Real SAP</th>
                <th className="py-3 px-3 text-right">Diferencia (UN / CLP)</th>
                <th className="py-3 px-3 text-left">Estado</th>
                <th className="py-3 px-3.5 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <ReportSkeletonTableRows rows={8} cols={11} />
              ) : !result || result.data.length === 0 ? (
                <tr>
                  <td colSpan={11}>
                    <ReportEmptyState
                      icon={<Scale size={20} />}
                      title="No se encontraron materiales con los filtros aplicados"
                      description="Ajusta el almacén, el estado o el código de material para ver el resto de la conciliación."
                      action={
                        hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            <RotateCcw size={13} aria-hidden="true" />
                            Limpiar filtros
                          </button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                result.data.map((row) => {
                  const meta = CLASSIFICATION_META[row.clasificacion];
                  return (
                    <tr
                      key={`${row.almacen}-${row.codigoMaterial}`}
                      onClick={() => onOpenTrace(row.almacen, row.codigoMaterial)}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="rpt-mono font-semibold text-slate-900">{row.almacen}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[130px]" title={row.almacenNombre}>
                          {row.almacenNombre}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 rpt-mono font-semibold text-slate-900 whitespace-nowrap">
                        {row.codigoMaterial}
                      </td>
                      <td className="py-2.5 px-3 text-right rpt-num text-slate-700 whitespace-nowrap">
                        {formatQty(row.stockAyerTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right rpt-num text-emerald-700 font-medium whitespace-nowrap">
                        {row.entradasInbound > 0 ? `+${formatQty(row.entradasInbound)}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right rpt-num text-blue-700 font-medium whitespace-nowrap">
                        {row.salidasOutbound > 0 ? `−${formatQty(row.salidasOutbound)}` : '—'}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right rpt-num text-amber-700 font-medium whitespace-nowrap"
                        title={
                          row.movimientosInternos > 0.0005
                            ? `Cambio de estado interno (ej. 321/344): ${formatQty(row.movimientosInternos)} UN dentro del mismo almacén (no altera el stock total)`
                            : undefined
                        }
                      >
                        {Math.abs(row.ajustesNetos) > 0.0005 ? (
                          <div>
                            <div>{formatSignedQty(row.ajustesNetos)}</div>
                            {row.movimientosInternos > 0.0005 && (
                              <div className="text-[10px] font-medium text-amber-600/90">
                                {formatQty(row.movimientosInternos)} int.
                              </div>
                            )}
                          </div>
                        ) : row.movimientosInternos > 0.0005 ? (
                          <div>
                            <div className="font-semibold text-amber-700">
                              {formatQty(row.movimientosInternos)}
                            </div>
                            <div className="text-[10px] font-medium text-amber-600/90">
                              cambio estado
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right rpt-num font-medium text-slate-700 whitespace-nowrap">
                        {formatQty(row.stockEsperadoTotal)}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right rpt-num font-semibold text-slate-900 whitespace-nowrap"
                        title={`Libre: ${formatQty(row.stockHoyLibre)} · Calidad: ${formatQty(row.stockHoyCalidad)} · Bloqueado: ${formatQty(row.stockHoyBloqueado)}`}
                      >
                        {formatQty(row.stockHoyTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div
                          className={`rpt-num font-semibold ${
                            row.desfaseUnidades < -0.0005
                              ? 'text-rose-700'
                              : row.desfaseUnidades > 0.0005
                              ? 'text-purple-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatSignedQty(row.desfaseUnidades)}
                        </div>
                        <div className="rpt-num text-[11px] text-slate-500">{formatCLP(row.desfaseValorCLP)}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.estadoGestion === 'JUSTIFICADO' ? (
                          <div className="inline-flex flex-col items-start gap-0.5">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
                              title={
                                `${row.motivoGestion ? MOTIVOS_JUSTIFICACION_MAP[row.motivoGestion] : 'Justificado'}` +
                                (row.documentoSapRespaldo ? ` · Doc. SAP ${row.documentoSapRespaldo}` : '') +
                                (row.comentarioAuditor ? ` — ${row.comentarioAuditor}` : '')
                              }
                            >
                              <CheckCircle2 size={11} aria-hidden="true" className="shrink-0" />
                              Justificado
                            </span>
                            <span className="text-[10px] text-slate-400 pl-1">{meta.shortLabel}</span>
                          </div>
                        ) : row.clasificacion === 'SIN_CAMBIOS' && row.movimientosInternos > 0.0005 ? (
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-800 border-amber-200"
                            title={row.motivoResumen}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500"
                              aria-hidden="true"
                            />
                            Cambio estado
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                            style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                            title={row.motivoResumen}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: meta.dot }}
                              aria-hidden="true"
                            />
                            {meta.shortLabel}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTrace(row.almacen, row.codigoMaterial);
                          }}
                          aria-label={`Ver trazabilidad del material ${row.codigoMaterial} en almacén ${row.almacen}`}
                          className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          <Eye size={13} aria-hidden="true" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {result && result.pagination.totalItems > 0 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="rpt-num">
              Página <strong className="text-slate-900">{result.pagination.page}</strong> de{' '}
              <strong className="text-slate-900">{result.pagination.totalPages}</strong> ·{' '}
              <strong className="text-slate-900">{result.pagination.totalItems.toLocaleString('es-CL')}</strong> materiales
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Página anterior"
                className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} aria-hidden="true" />
                Anterior
              </button>
              <button
                type="button"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Página siguiente"
                className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Siguiente
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck2,
  Camera,
  Clock,
  DollarSign,
  Download,
  Eye,
  GitCompare,
  History,
  Layers,
  Loader2,
  Minus,
  Package,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  User,
  X
} from 'lucide-react';
import {
  CompareSnapshotsResponse,
  LineaNegocio,
  SnapshotsHistoryResponse,
  reportsService
} from '../../services/reportsService';
import { WAREHOUSES_FARMACIAS, WAREHOUSES_INTERMEDIACION } from '../../constants/warehouses';
import { formatCLP, formatQty, formatShortDate, formatSignedCLP, formatSignedQty } from './reportBadges';
import {
  ReportEmptyState,
  ReportErrorBanner,
  ReportKpiCard,
  ReportSectionHeader,
  ReportSkeletonKpis,
  ReportSkeletonTableRows,
  SnapshotStatusBadge
} from './ReportPrimitives';
import { formatDbTime } from '../../utils/dateFormat';

interface SnapshotsTabProps {
  linea: LineaNegocio;
  capturing: boolean;
  onRunSnapshot: (target: LineaNegocio) => void;
  onSelectSnapshot: (fechaCorte: string, idSnapshot: number) => void;
  onDownloadExcel: (fechaCorte: string, idSnapshot: number) => void;
  refreshTrigger: number;
}

type TypeFilter = 'TODOS' | 'AUTOMATICO' | 'MANUAL';

export const SnapshotsTab: React.FC<SnapshotsTabProps> = ({
  linea,
  capturing,
  onRunSnapshot,
  onSelectSnapshot,
  onDownloadExcel,
  refreshTrigger
}) => {
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<SnapshotsHistoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('TODOS');

  // Comparador entre dos fechas
  const [fechaA, setFechaA] = useState('');
  const [fechaB, setFechaB] = useState('');
  const [compAlmacen, setCompAlmacen] = useState('TODOS');
  const [compSearch, setCompSearch] = useState('');
  const [soloConDiferencia, setSoloConDiferencia] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareData, setCompareData] = useState<CompareSnapshotsResponse | null>(null);

  const warehouses = linea === 'INT' ? WAREHOUSES_INTERMEDIACION : WAREHOUSES_FARMACIAS;

  // Resetear filtros al cambiar línea
  useEffect(() => {
    setTypeFilter('TODOS');
    setCompAlmacen('TODOS');
    setCompSearch('');
    setCompareData(null);
    setCompareError(null);
    setFechaA('');
    setFechaB('');
  }, [linea]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportsService.getSnapshots({ linea, page: 1, limit: 30 });
      setHistory(res);
      if (res.availableDates.length >= 2) {
        setFechaB((prev) => prev || res.availableDates[0].fechaCorte);
        setFechaA((prev) => prev || res.availableDates[1].fechaCorte);
      } else if (res.availableDates.length === 1) {
        setFechaB(res.availableDates[0].fechaCorte);
        setFechaA(res.availableDates[0].fechaCorte);
      } else {
        setFechaA('');
        setFechaB('');
      }
    } catch (e: any) {
      setError(e?.message || 'Error al cargar historial de cierres.');
    } finally {
      setLoading(false);
    }
  }, [linea]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshTrigger]);

  const latestOfficial = useMemo(() => {
    if (!history?.data.length) return null;
    return history.data.find((s) => s.esOficial && s.estado !== 'FALLIDO') || history.data[0];
  }, [history]);

  const filteredSnapshots = useMemo(() => {
    const items = history?.data || [];
    if (typeFilter === 'TODOS') return items;
    return items.filter((s) => s.tipoEjecucion === typeFilter);
  }, [history, typeFilter]);

  const handleCompare = async (overrideSoloDiff?: boolean) => {
    if (!fechaA || !fechaB) return;
    const useDiff = overrideSoloDiff !== undefined ? overrideSoloDiff : soloConDiferencia;
    setComparing(true);
    setCompareError(null);
    try {
      const res = await reportsService.compareSnapshots({
        linea,
        fechaA,
        fechaB,
        almacen: compAlmacen,
        search: compSearch,
        soloConDiferencia: useDiff,
        page: 1,
        limit: 100
      });
      setCompareData(res);
    } catch (e: any) {
      setCompareError(e?.message || 'Error al comparar fechas.');
    } finally {
      setComparing(false);
    }
  };

  const handleSwapDates = () => {
    setFechaA(fechaB);
    setFechaB(fechaA);
  };

  return (
    <div className="space-y-4">
      {/* Indicador de captura en ejecución */}
      {(capturing || history?.isCaptureRunning) && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-blue-900"
        >
          <Loader2 size={15} className="animate-spin text-blue-700 shrink-0" aria-hidden="true" />
          <span>
            Hay una captura de fotografía SAP (MB52) en curso para <strong>{linea}</strong>. La nueva versión se registrará automáticamente al finalizar sin sobrescribir cierres anteriores.
          </span>
        </div>
      )}

      {/* Resumen ejecutivo del último cierre oficial */}
      {loading && !history ? (
        <ReportSkeletonKpis count={4} columnsClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" />
      ) : latestOfficial ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <ReportKpiCard
            label="Último cierre oficial"
            value={<span className="rpt-num">{formatShortDate(latestOfficial.fechaCorte)}</span>}
            icon={<CalendarCheck2 size={15} />}
            tone="accent"
            sublabel={
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 rpt-num">
                  v{latestOfficial.versionDia}
                </span>
                {latestOfficial.esOficial && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--rpt-accent-soft)',
                      color: 'var(--rpt-accent-ink)'
                    }}
                  >
                    <ShieldCheck size={11} aria-hidden="true" />
                    Oficial
                  </span>
                )}
              </div>
            }
            footnote={
              <span className="rpt-num">
                Ejecutado a las <strong className="text-slate-700">{formatDbTime(latestOfficial.fechaFin || latestOfficial.fechaInicio, true) || '-'}</strong> ·{' '}
                {history?.pagination.totalItems || 0} cierres históricos
              </span>
            }
          />

          <ReportKpiCard
            label="Materiales"
            value={latestOfficial.totalMateriales.toLocaleString('es-CL')}
            unit="materiales"
            icon={<Package size={15} />}
            tone="neutral"
            sublabel={<span className="text-slate-600">Materiales únicos con stock al corte</span>}
            footnote={
              <span>
                Cobertura: <strong className="rpt-mono text-slate-700">{latestOfficial.almacenesCapturados}/{latestOfficial.almacenesEsperados}</strong> almacenes
              </span>
            }
          />

          <ReportKpiCard
            label="Lotes"
            value={latestOfficial.totalLotes.toLocaleString('es-CL')}
            unit="lotes"
            icon={<Layers size={15} />}
            tone="neutral"
            sublabel={<span className="text-slate-600">Lotes trazados en fotografía MB52</span>}
            footnote={
              <span>
                Promedio:{' '}
                <strong className="rpt-mono text-slate-700">
                  {latestOfficial.totalMateriales > 0
                    ? (latestOfficial.totalLotes / latestOfficial.totalMateriales).toFixed(1)
                    : '0'}
                </strong>{' '}
                lotes por material
              </span>
            }
          />

          <ReportKpiCard
            label="Valor total CLP"
            value={formatCLP(latestOfficial.totalValorCLP)}
            icon={<DollarSign size={15} />}
            tone="success"
            sublabel={<span className="text-slate-600">Stock valorizado del cierre oficial</span>}
            footnote={
              <span>
                Versionado inmutable · Cierre diario automático 19:00 hrs
              </span>
            }
          />
        </div>
      ) : null}

      {error && <ReportErrorBanner message={error} onRetry={loadHistory} />}

      {/* Bitácora de Cierres Diarios */}
      <section className="rpt-card overflow-hidden">
        <ReportSectionHeader
          title={`Bitácora de cierres diarios (${linea})`}
          description="Cada cierre automático o manual genera una versión histórica sin sobrescribir las anteriores."
          icon={<History size={16} />}
          rightSlot={
            <div className="flex items-center gap-2.5 flex-wrap">
              <div
                role="group"
                aria-label="Filtrar ejecuciones por tipo"
                className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/90"
              >
                {(
                  [
                    { key: 'TODOS', label: 'Todos' },
                    { key: 'AUTOMATICO', label: 'Automático' },
                    { key: 'MANUAL', label: 'Manual' }
                  ] as const
                ).map((opt) => {
                  const active = typeFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTypeFilter(opt.key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all rpt-focus ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-medium text-slate-500 rpt-num whitespace-nowrap">
                {filteredSnapshots.length === (history?.pagination.totalItems || 0)
                  ? `${history?.pagination.totalItems || 0} ejecuciones`
                  : `${filteredSnapshots.length} de ${history?.pagination.totalItems || 0}`}
              </span>
            </div>
          }
        />

        <div className="overflow-x-auto">
          <table className="rpt-table text-[13px]">
            <thead>
              <tr>
                <th className="py-3 px-4 text-left">Fecha corte</th>
                <th className="py-3 px-3 text-center">Versión</th>
                <th className="py-3 px-3 text-center">Tipo</th>
                <th className="py-3 px-3 text-center">Estado</th>
                <th className="py-3 px-3 text-center">Almacenes</th>
                <th className="py-3 px-3 text-right">Materiales</th>
                <th className="py-3 px-3 text-right">Lotes</th>
                <th className="py-3 px-3 text-left">Movimientos</th>
                <th className="py-3 px-4 text-right">Valor total CLP</th>
                <th className="py-3 px-3 text-right">Hora / Duración</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <ReportSkeletonTableRows rows={4} cols={11} />
              ) : !history || history.data.length === 0 ? (
                <tr>
                  <td colSpan={11}>
                    <ReportEmptyState
                      icon={<Camera size={20} />}
                      title={`No existen cierres registrados para ${linea}`}
                      description="El cierre automático corre todos los días a las 19:00 hrs. También puedes capturar un cierre manual ahora para iniciar el historial."
                      action={
                        <button
                          type="button"
                          disabled={capturing}
                          onClick={() => onRunSnapshot(linea)}
                          className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Camera size={14} aria-hidden="true" />
                          Capturar primer cierre
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : filteredSnapshots.length === 0 ? (
                <tr>
                  <td colSpan={11}>
                    <ReportEmptyState
                      compact
                      icon={<History size={18} />}
                      title="Sin ejecuciones para el filtro seleccionado"
                      description={`No se encontraron cierres de tipo ${typeFilter === 'AUTOMATICO' ? 'automático' : 'manual'} en los últimos registros.`}
                      action={
                        <button
                          type="button"
                          onClick={() => setTypeFilter('TODOS')}
                          className="rpt-btn-secondary rpt-focus px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Ver todos los cierres
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredSnapshots.map((snap) => {
                  const isDisabled = snap.estado === 'FALLIDO' || snap.estado === 'EN_PROCESO';
                  const isAutomatic = snap.tipoEjecucion === 'AUTOMATICO';
                  const hasFailedWarehouses = snap.almacenesFallidos.length > 0;

                  return (
                    <tr
                      key={snap.idSnapshot}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 rpt-mono text-[13px]">
                          {formatShortDate(snap.fechaCorte)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="rpt-mono text-slate-400">#{snap.idSnapshot}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="truncate max-w-[140px]" title={snap.usuarioEjecucion}>
                            {snap.usuarioEjecucion}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-semibold text-slate-800 rpt-mono text-xs">
                            v{snap.versionDia}
                          </span>
                          {snap.esOficial && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--rpt-accent-soft)',
                                color: 'var(--rpt-accent-ink)',
                                border: '1px solid var(--rpt-accent-border)'
                              }}
                            >
                              Oficial
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            isAutomatic
                              ? 'bg-slate-50 text-slate-700 border-slate-200'
                              : 'bg-indigo-50/70 text-indigo-800 border-indigo-200/80'
                          }`}
                        >
                          {isAutomatic ? (
                            <Clock size={11} aria-hidden="true" className="shrink-0" />
                          ) : (
                            <User size={11} aria-hidden="true" className="shrink-0" />
                          )}
                          {isAutomatic ? 'Automático' : 'Manual'}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <SnapshotStatusBadge estado={snap.estado} />
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span
                          className={`rpt-mono text-xs font-semibold ${
                            hasFailedWarehouses ? 'text-amber-700' : 'text-slate-800'
                          }`}
                        >
                          {snap.almacenesCapturados}/{snap.almacenesEsperados}
                        </span>
                        {hasFailedWarehouses && (
                          <div className="text-[11px] text-rose-700 font-medium mt-0.5">
                            Falló: {snap.almacenesFallidos.join(', ')}
                          </div>
                        )}
                        {snap.estado === 'FALLIDO' && snap.observaciones && (
                          <div
                            className="text-[11px] text-slate-500 mt-0.5 max-w-[220px] mx-auto truncate"
                            title={snap.observaciones}
                          >
                            {snap.observaciones}
                          </div>
                        )}
                      </td>

                      {/* Columna independiente: MATERIALES */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="rpt-mono font-semibold text-slate-900">
                          {snap.totalMateriales.toLocaleString('es-CL')}
                        </span>
                      </td>

                      {/* Columna independiente: LOTES */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="rpt-mono font-medium text-slate-700">
                          {snap.totalLotes.toLocaleString('es-CL')}
                        </span>
                      </td>

                      {/* Movimientos del cierre (Entradas, Salidas y Ajustes) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(() => {
                          const mov = snap.movimientos;
                          if (!mov) return <span className="text-xs text-slate-400">—</span>;
                          const hasEnt = mov.entradas > 0.0005;
                          const hasSal = mov.salidas > 0.0005;
                          const hasAjNet = Math.abs(mov.ajustesNetos) > 0.0005;
                          const hasAjInt = mov.movimientosInternos > 0.0005;
                          const hasAjTrasp = !hasAjNet && mov.ajustesBrutos > 0.0005;
                          const hasAj = hasAjNet || hasAjInt || hasAjTrasp;

                          if (!hasEnt && !hasSal && !hasAj) {
                            return <span className="text-[11px] text-slate-400">Sin mov.</span>;
                          }

                          return (
                            <div className="flex flex-wrap items-center gap-1">
                              {hasEnt && (
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold rpt-num bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                                  title="Entradas Inbound contabilizadas"
                                >
                                  +{formatQty(mov.entradas)} Ent
                                </span>
                              )}
                              {hasSal && (
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold rpt-num bg-blue-50 text-blue-700 border border-blue-200/80"
                                  title="Salidas Outbound despachadas (PGI 601)"
                                >
                                  −{formatQty(mov.salidas)} Sal
                                </span>
                              )}
                              {hasAj && (
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold rpt-num bg-amber-50 text-amber-800 border border-amber-200/80"
                                  title={
                                    hasAjInt && !hasAjNet
                                      ? `Cambios de estado internos (321/344): ${formatQty(mov.movimientosInternos)} UN`
                                      : hasAjTrasp
                                      ? `Traspasos entre almacenes: ${formatQty(mov.ajustesBrutos / 2)} UN`
                                      : `Ajustes netos: ${formatSignedQty(mov.ajustesNetos)} UN${hasAjInt ? ` · +${formatQty(mov.movimientosInternos)} cambio estado` : ''}`
                                  }
                                >
                                  Aj:{' '}
                                  {hasAjNet
                                    ? formatSignedQty(mov.ajustesNetos)
                                    : hasAjInt
                                    ? `${formatQty(mov.movimientosInternos)} int.`
                                    : `${formatQty(mov.ajustesBrutos / 2)} tr.`}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="rpt-mono font-semibold text-slate-900">
                          {formatCLP(snap.totalValorCLP)}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="rpt-mono text-xs font-medium text-slate-700">
                          {formatDbTime(snap.fechaFin || snap.fechaInicio, true) || '-'}
                        </div>
                        <div className="rpt-mono text-[11px] text-slate-400 mt-0.5">
                          {snap.duracionSegundos ?? 0}s
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={() => onSelectSnapshot(snap.fechaCorte, snap.idSnapshot)}
                            aria-label={`Ver detalle del cierre ${formatShortDate(snap.fechaCorte)} versión ${snap.versionDia}`}
                            title="Abrir este cierre en Resumen y Conciliación"
                            className="rpt-btn-secondary rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Ver</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={() => onDownloadExcel(snap.fechaCorte, snap.idSnapshot)}
                            aria-label={`Descargar Excel del cierre ${formatShortDate(snap.fechaCorte)} versión ${snap.versionDia}`}
                            title="Descargar informe Excel de este cierre"
                            className="rpt-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Download size={13} aria-hidden="true" />
                            <span>Excel</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Comparador Histórico entre Dos Fechas */}
      <section className="rpt-card overflow-hidden">
        <ReportSectionHeader
          title="Comparador entre dos fechas"
          description="Compara el inventario entre dos cierres oficiales (por ejemplo, inicio de mes frente a hoy)."
          icon={<GitCompare size={16} />}
        />

        <div className="p-4 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCompare();
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            {/* Fecha A */}
            <div className="md:col-span-2">
              <label
                htmlFor="comp-fecha-a"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Fecha A (base)
              </label>
              <select
                id="comp-fecha-a"
                value={fechaA}
                onChange={(e) => setFechaA(e.target.value)}
                className="rpt-control w-full h-9 px-2.5 text-xs rpt-num cursor-pointer"
              >
                <option value="">Seleccionar...</option>
                {(history?.availableDates || []).map((d) => (
                  <option key={`A-${d.idSnapshot}`} value={d.fechaCorte}>
                    {formatShortDate(d.fechaCorte)} (v{d.versionDia})
                  </option>
                ))}
              </select>
            </div>

            {/* Intercambiar fechas */}
            <div className="md:col-span-1 flex md:justify-center">
              <button
                type="button"
                onClick={handleSwapDates}
                disabled={!fechaA || !fechaB}
                aria-label="Intercambiar Fecha A y Fecha B"
                title="Intercambiar fechas"
                className="rpt-btn-secondary rpt-focus inline-flex items-center justify-center w-9 h-9 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
              </button>
            </div>

            {/* Fecha B */}
            <div className="md:col-span-2">
              <label
                htmlFor="comp-fecha-b"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Fecha B (comparar)
              </label>
              <select
                id="comp-fecha-b"
                value={fechaB}
                onChange={(e) => setFechaB(e.target.value)}
                className="rpt-control w-full h-9 px-2.5 text-xs rpt-num cursor-pointer"
              >
                <option value="">Seleccionar...</option>
                {(history?.availableDates || []).map((d) => (
                  <option key={`B-${d.idSnapshot}`} value={d.fechaCorte}>
                    {formatShortDate(d.fechaCorte)} (v{d.versionDia})
                  </option>
                ))}
              </select>
            </div>

            {/* Almacén */}
            <div className="md:col-span-2">
              <label
                htmlFor="comp-almacen"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Almacén
              </label>
              <select
                id="comp-almacen"
                value={compAlmacen}
                onChange={(e) => setCompAlmacen(e.target.value)}
                className="rpt-control w-full h-9 px-2.5 text-xs cursor-pointer"
              >
                <option value="TODOS">Todos los almacenes</option>
                {warehouses.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Material */}
            <div className="md:col-span-2">
              <label
                htmlFor="comp-material"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Material
              </label>
              <div className="relative">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  id="comp-material"
                  type="text"
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  placeholder="Código de material..."
                  className="rpt-control w-full h-9 pl-8 pr-7 text-xs rpt-mono"
                />
                {compSearch && (
                  <button
                    type="button"
                    onClick={() => setCompSearch('')}
                    aria-label="Limpiar filtro de material"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Solo variaciones + botón Comparar */}
            <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-3 h-9">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={soloConDiferencia}
                  onChange={(e) => setSoloConDiferencia(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-2 focus:ring-blue-500 cursor-pointer"
                />
                Solo variaciones
              </label>

              <button
                type="submit"
                disabled={!fechaA || !fechaB || comparing}
                aria-busy={comparing}
                className="rpt-btn-primary rpt-focus inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {comparing ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <GitCompare size={14} aria-hidden="true" />
                )}
                {comparing ? 'Comparando...' : 'Comparar'}
              </button>
            </div>
          </form>

          {compareError && (
            <ReportErrorBanner
              title="No se pudo ejecutar la comparación"
              message={compareError}
              onRetry={() => handleCompare()}
            />
          )}

          {comparing && !compareData && (
            <ReportSkeletonKpis count={4} columnsClass="grid-cols-2 lg:grid-cols-4" />
          )}

          {compareData && (
            <div className="space-y-4 pt-1 rpt-animate-fade">
              {/* Tarjetas resumen del comparador */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                    Valor {formatShortDate(compareData.snapshotA.fechaCorte)}
                  </div>
                  <div className="text-base font-bold text-slate-900 rpt-mono mt-1">
                    {formatCLP(compareData.totals.totalValorA)}
                  </div>
                  <div className="text-[11px] text-slate-500 rpt-num mt-0.5">
                    {formatQty(compareData.totals.totalUnidadesA)} unidades
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                    Valor {formatShortDate(compareData.snapshotB.fechaCorte)}
                  </div>
                  <div className="text-base font-bold text-slate-900 rpt-mono mt-1">
                    {formatCLP(compareData.totals.totalValorB)}
                  </div>
                  <div className="text-[11px] text-slate-500 rpt-num mt-0.5">
                    {formatQty(compareData.totals.totalUnidadesB)} unidades
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                    Delta unidades
                  </div>
                  <div
                    className={`text-base font-bold rpt-mono mt-1 inline-flex items-center gap-1.5 ${
                      compareData.totals.deltaUnidades > 0
                        ? 'text-emerald-700'
                        : compareData.totals.deltaUnidades < 0
                        ? 'text-rose-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {compareData.totals.deltaUnidades > 0 ? (
                      <TrendingUp size={15} aria-hidden="true" />
                    ) : compareData.totals.deltaUnidades < 0 ? (
                      <TrendingDown size={15} aria-hidden="true" />
                    ) : (
                      <Minus size={15} aria-hidden="true" />
                    )}
                    {formatSignedQty(compareData.totals.deltaUnidades)}
                  </div>
                  <div className="text-[11px] text-slate-500 rpt-num mt-0.5">
                    {compareData.totals.totalRegistros.toLocaleString('es-CL')} registros comparados
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                    Delta valorizado
                  </div>
                  <div
                    className={`text-base font-bold rpt-mono mt-1 inline-flex items-center gap-1.5 ${
                      compareData.totals.deltaValorCLP > 0
                        ? 'text-emerald-700'
                        : compareData.totals.deltaValorCLP < 0
                        ? 'text-rose-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {compareData.totals.deltaValorCLP > 0 ? (
                      <TrendingUp size={15} aria-hidden="true" />
                    ) : compareData.totals.deltaValorCLP < 0 ? (
                      <TrendingDown size={15} aria-hidden="true" />
                    ) : (
                      <Minus size={15} aria-hidden="true" />
                    )}
                    {formatSignedCLP(compareData.totals.deltaValorCLP)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Diferencia neta en CLP
                  </div>
                </div>
              </div>

              {/* Tabla de comparación */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="rpt-table text-[13px]">
                  <thead>
                    <tr>
                      <th className="py-2.5 px-3.5 text-left">Almacén</th>
                      <th className="py-2.5 px-3.5 text-left">Material</th>
                      <th className="py-2.5 px-3.5 text-right">
                        Stock {formatShortDate(compareData.snapshotA.fechaCorte)}
                      </th>
                      <th className="py-2.5 px-3.5 text-right">
                        Stock {formatShortDate(compareData.snapshotB.fechaCorte)}
                      </th>
                      <th className="py-2.5 px-3.5 text-right">Delta UN</th>
                      <th className="py-2.5 px-3.5 text-right">Delta %</th>
                      <th className="py-2.5 px-3.5 text-right">Delta CLP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compareData.data.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <ReportEmptyState
                            compact
                            icon={<GitCompare size={18} />}
                            title="Sin diferencias entre ambas fechas"
                            description="Los materiales consultados mantuvieron exactamente el mismo stock entre la Fecha A y la Fecha B."
                            action={
                              soloConDiferencia ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSoloConDiferencia(false);
                                    handleCompare(false);
                                  }}
                                  className="rpt-btn-secondary rpt-focus px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer"
                                >
                                  Mostrar también materiales sin cambios
                                </button>
                              ) : undefined
                            }
                          />
                        </td>
                      </tr>
                    ) : (
                      compareData.data.map((row) => (
                        <tr
                          key={`${row.almacen}-${row.codigoMaterial}`}
                          className="hover:bg-slate-50/90 transition-colors"
                        >
                          <td className="py-2.5 px-3.5">
                            <span className="rpt-mono font-semibold text-slate-800">{row.almacen}</span>
                            {row.almacenNombre && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[140px]">
                                {row.almacenNombre}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3.5 rpt-mono font-semibold text-slate-900">
                            {row.codigoMaterial}
                          </td>
                          <td className="py-2.5 px-3.5 text-right rpt-mono text-slate-700">
                            {formatQty(row.totalA)}
                          </td>
                          <td className="py-2.5 px-3.5 text-right rpt-mono font-semibold text-slate-900">
                            {formatQty(row.totalB)}
                          </td>
                          <td
                            className={`py-2.5 px-3.5 text-right rpt-mono font-semibold ${
                              row.deltaUnidades < 0
                                ? 'text-rose-700'
                                : row.deltaUnidades > 0
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {formatSignedQty(row.deltaUnidades)}
                          </td>
                          <td className="py-2.5 px-3.5 text-right rpt-mono text-xs text-slate-600">
                            {row.deltaPorc !== null ? (
                              `${row.deltaPorc > 0 ? '+' : ''}${row.deltaPorc}%`
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                Nuevo
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3.5 text-right rpt-mono font-semibold ${
                              row.deltaValorCLP < 0
                                ? 'text-rose-700'
                                : row.deltaValorCLP > 0
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {formatSignedCLP(row.deltaValorCLP)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

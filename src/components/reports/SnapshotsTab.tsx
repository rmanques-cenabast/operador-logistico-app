import React, { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  Eye,
  GitCompare,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Search
} from 'lucide-react';
import {
  CompareSnapshotsResponse,
  LineaNegocio,
  SnapshotsHistoryResponse,
  reportsService
} from '../../services/reportsService';
import { WAREHOUSES_FARMACIAS, WAREHOUSES_INTERMEDIACION } from '../../constants/warehouses';
import { formatCLP, formatQty, formatShortDate, formatSignedCLP, formatSignedQty } from './reportBadges';
import { formatDbTime } from '../../utils/dateFormat';

interface SnapshotsTabProps {
  linea: LineaNegocio;
  capturing: boolean;
  onRunSnapshot: (target: LineaNegocio) => void;
  onSelectSnapshot: (fechaCorte: string, idSnapshot: number) => void;
  onDownloadExcel: (fechaCorte: string, idSnapshot: number) => void;
  refreshTrigger: number;
}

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
  const accentColor = linea === 'INT' ? '#059669' : '#2563eb';

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await reportsService.getSnapshots({ linea, page: 1, limit: 30 });
        if (!cancelled) {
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
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Error al cargar historial de cierres.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [linea, refreshTrigger]);

  const handleCompare = async () => {
    if (!fechaA || !fechaB) return;
    setComparing(true);
    setCompareError(null);
    try {
      const res = await reportsService.compareSnapshots({
        linea,
        fechaA,
        fechaB,
        almacen: compAlmacen,
        search: compSearch,
        soloConDiferencia,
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

  const renderEstadoBadge = (estado: string) => {
    if (estado === 'COMPLETADO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 size={11} /> COMPLETADO
        </span>
      );
    }
    if (estado === 'PARCIAL') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle size={11} /> PARCIAL
        </span>
      );
    }
    if (estado === 'EN_PROCESO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          <Loader2 size={11} className="animate-spin" /> EN PROCESO
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle size={11} /> FALLIDO
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Acciones de captura manual */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">
            Control de Captura Manual y Cierre Diario
          </h4>
          <p className="text-xs text-slate-500 mt-1">
            Cada captura manual crea una nueva versión inmutable del día sin sobrescribir el historial existente.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            disabled={capturing || history?.isCaptureRunning}
            onClick={() => onRunSnapshot(linea)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-bold transition-opacity disabled:opacity-50"
            style={{ background: accentColor }}
          >
            {capturing ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            {capturing ? 'Capturando SAP...' : `Capturar ${linea} ahora`}
          </button>
        </div>
      </div>

      {error && <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

      {/* Bitácora de Cierres */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
            Bitácora de Cierres Diarios Históricos ({linea})
          </h4>
          <span className="text-[11px] text-slate-500">
            {history?.pagination.totalItems || 0} ejecuciones registradas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-2.5 px-3 text-left">Fecha Corte</th>
                <th className="py-2.5 px-3 text-center">Versión</th>
                <th className="py-2.5 px-3 text-center">Tipo</th>
                <th className="py-2.5 px-3 text-center">Estado</th>
                <th className="py-2.5 px-3 text-center">Almacenes</th>
                <th className="py-2.5 px-3 text-right">SKUs / Lotes</th>
                <th className="py-2.5 px-3 text-right">Valor Total CLP</th>
                <th className="py-2.5 px-3 text-right">Hora / Duración</th>
                <th className="py-2.5 px-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Cargando bitácora de cierres...
                  </td>
                </tr>
              ) : !history || history.data.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No existen cierres registrados aún para {linea}.
                  </td>
                </tr>
              ) : (
                history.data.map((snap) => (
                  <tr key={snap.idSnapshot} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {formatShortDate(snap.fechaCorte)}
                      <div className="text-[10px] font-normal text-slate-400">#{snap.idSnapshot} · {snap.usuarioEjecucion}</div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="font-bold text-slate-700">v{snap.versionDia}</span>
                      {snap.esOficial && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9px] font-bold">
                          OFICIAL
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center text-[11px] font-semibold text-slate-600">{snap.tipoEjecucion}</td>
                    <td className="py-2.5 px-3 text-center">{renderEstadoBadge(snap.estado)}</td>
                    <td className="py-2.5 px-3 text-center font-semibold">
                      {snap.almacenesCapturados}/{snap.almacenesEsperados}
                      {snap.almacenesFallidos.length > 0 && (
                        <div className="text-[10px] text-rose-600">Falló: {snap.almacenesFallidos.join(',')}</div>
                      )}
                      {snap.estado === 'FALLIDO' && snap.observaciones && (
                        <div className="text-[10px] font-normal text-slate-500 mt-0.5 max-w-[260px] mx-auto truncate" title={snap.observaciones}>
                          {snap.observaciones}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <strong>{snap.totalMateriales.toLocaleString('es-CL')}</strong>
                      <div className="text-[10px] text-slate-400">{snap.totalLotes.toLocaleString('es-CL')} lotes</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatCLP(snap.totalValorCLP)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      <div>{formatDbTime(snap.fechaFin || snap.fechaInicio, true) || '-'}</div>
                      <div className="text-[10px]">{snap.duracionSegundos ?? 0}s</div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={snap.estado === 'FALLIDO' || snap.estado === 'EN_PROCESO'}
                          onClick={() => onSelectSnapshot(snap.fechaCorte, snap.idSnapshot)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px] disabled:opacity-40"
                          title="Ver este cierre en Resumen y Conciliación"
                        >
                          <Eye size={12} /> Ver
                        </button>
                        <button
                          type="button"
                          disabled={snap.estado === 'FALLIDO' || snap.estado === 'EN_PROCESO'}
                          onClick={() => onDownloadExcel(snap.fechaCorte, snap.idSnapshot)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-[11px] disabled:opacity-40"
                          title="Descargar Excel de este cierre"
                        >
                          <Download size={12} /> Excel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comparador entre dos fechas cualesquiera */}
      <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <GitCompare size={16} style={{ color: accentColor }} />
          <div>
            <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">
              Comparador Histórico entre Dos Fechas
            </h4>
            <p className="text-[11px] text-slate-500">
              Compara directamente dos fotografías oficiales de SQL Server (ej. inicio de mes vs hoy).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha A (Base)</label>
            <select
              value={fechaA}
              onChange={(e) => setFechaA(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">Seleccionar...</option>
              {(history?.availableDates || []).map((d) => (
                <option key={`A-${d.idSnapshot}`} value={d.fechaCorte}>
                  {formatShortDate(d.fechaCorte)} (v{d.versionDia})
                </option>
              ))}
            </select>
          </div>

          <div className="w-44">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha B (Comparar)</label>
            <select
              value={fechaB}
              onChange={(e) => setFechaB(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">Seleccionar...</option>
              {(history?.availableDates || []).map((d) => (
                <option key={`B-${d.idSnapshot}`} value={d.fechaCorte}>
                  {formatShortDate(d.fechaCorte)} (v{d.versionDia})
                </option>
              ))}
            </select>
          </div>

          <div className="w-48">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Almacén</label>
            <select
              value={compAlmacen}
              onChange={(e) => setCompAlmacen(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="TODOS">Todos</option>
              {warehouses.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">SKU</label>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={compSearch}
                onChange={(e) => setCompSearch(e.target.value)}
                placeholder="Filtrar SKU..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer pb-1.5">
            <input
              type="checkbox"
              checked={soloConDiferencia}
              onChange={(e) => setSoloConDiferencia(e.target.checked)}
            />
            Solo variaciones
          </label>

          <button
            type="button"
            disabled={!fechaA || !fechaB || comparing}
            onClick={handleCompare}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-white text-xs font-bold disabled:opacity-40"
            style={{ background: accentColor }}
          >
            {comparing ? <Loader2 size={13} className="animate-spin" /> : <GitCompare size={13} />}
            Comparar
          </button>
        </div>

        {compareError && (
          <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">{compareError}</div>
        )}

        {compareData && (
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Valor {formatShortDate(compareData.snapshotA.fechaCorte)}</div>
                <div className="text-sm font-extrabold text-slate-900">{formatCLP(compareData.totals.totalValorA)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Valor {formatShortDate(compareData.snapshotB.fechaCorte)}</div>
                <div className="text-sm font-extrabold text-slate-900">{formatCLP(compareData.totals.totalValorB)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Delta Unidades</div>
                <div className="text-sm font-extrabold text-slate-900">{formatSignedQty(compareData.totals.deltaUnidades)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Delta Valorizado</div>
                <div
                  className={`text-sm font-extrabold ${
                    compareData.totals.deltaValorCLP >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatSignedCLP(compareData.totals.deltaValorCLP)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-2 px-3 text-left">Almacén</th>
                    <th className="py-2 px-3 text-left">Material</th>
                    <th className="py-2 px-3 text-right">Stock Fecha A</th>
                    <th className="py-2 px-3 text-right">Stock Fecha B</th>
                    <th className="py-2 px-3 text-right">Delta UN</th>
                    <th className="py-2 px-3 text-right">Delta %</th>
                    <th className="py-2 px-3 text-right">Delta CLP</th>
                  </tr>
                </thead>
                <tbody>
                  {compareData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Sin diferencias encontradas entre ambas fechas.
                      </td>
                    </tr>
                  ) : (
                    compareData.data.map((row) => (
                      <tr key={`${row.almacen}-${row.codigoMaterial}`} className="border-b border-slate-100">
                        <td className="py-2 px-3 font-bold text-slate-800">{row.almacen}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{row.codigoMaterial}</td>
                        <td className="py-2 px-3 text-right">{formatQty(row.totalA)}</td>
                        <td className="py-2 px-3 text-right font-semibold">{formatQty(row.totalB)}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            row.deltaUnidades < 0 ? 'text-rose-700' : row.deltaUnidades > 0 ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {formatSignedQty(row.deltaUnidades)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {row.deltaPorc !== null ? `${row.deltaPorc > 0 ? '+' : ''}${row.deltaPorc}%` : 'Nuevo'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            row.deltaValorCLP < 0 ? 'text-rose-700' : row.deltaValorCLP > 0 ? 'text-emerald-700' : 'text-slate-400'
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
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Search, Eye, ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import {
  LineaNegocio,
  ReconciliationResponse,
  reportsService
} from '../../services/reportsService';
import { WAREHOUSES_FARMACIAS, WAREHOUSES_INTERMEDIACION } from '../../constants/warehouses';
import { CLASSIFICATION_META, formatCLP, formatQty, formatSignedQty } from './reportBadges';
import { useDebounce } from '../../hooks/useDebounce';

interface ReconciliationTabProps {
  linea: LineaNegocio;
  fecha?: string;
  idSnapshot?: number;
  initialClassification: string;
  onClassificationConsumed?: () => void;
  onOpenTrace: (almacen: string, material: string) => void;
}

const FILTER_PILLS: Array<{ key: string; label: string }> = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'FALTANTE_NO_EXPLICADO', label: 'Faltantes no explicados' },
  { key: 'SOBRANTE_NO_EXPLICADO', label: 'Sobrantes' },
  { key: 'QUIEBRE', label: 'Quiebres' },
  { key: 'RIESGO_QUIEBRE', label: 'Riesgo quiebre' },
  { key: 'DESFASE_PENDIENTE_SAP', label: 'Pendientes SAP' },
  { key: 'AUMENTO_ATIPICO', label: 'Aumentos atípicos' },
  { key: 'VARIACION_EXPLICADA', label: 'Variación explicada' },
  { key: 'SIN_CAMBIOS', label: 'Sin cambios' }
];

export const ReconciliationTab: React.FC<ReconciliationTabProps> = ({
  linea,
  fecha,
  idSnapshot,
  initialClassification,
  onOpenTrace
}) => {
  const [almacen, setAlmacen] = useState('TODOS');
  const [clasificacion, setClasificacion] = useState(initialClassification || 'TODOS');
  const [soloDesfases, setSoloDesfases] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReconciliationResponse | null>(null);

  const warehouses = linea === 'INT' ? WAREHOUSES_INTERMEDIACION : WAREHOUSES_FARMACIAS;
  const accentColor = linea === 'INT' ? '#059669' : '#2563eb';

  useEffect(() => {
    setClasificacion(initialClassification || 'TODOS');
    setPage(1);
  }, [initialClassification]);

  useEffect(() => {
    setAlmacen('TODOS');
    setPage(1);
  }, [linea, fecha, idSnapshot]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await reportsService.getReconciliation({
          linea,
          fecha,
          idSnapshot,
          almacen,
          clasificacion,
          soloDesfases,
          search: debouncedSearch,
          page,
          limit: 50
        });
        if (!cancelled) setResult(res);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Error al cargar conciliación.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [linea, fecha, idSnapshot, almacen, clasificacion, soloDesfases, debouncedSearch, page]);

  const counts = result?.countsByClassification || {};
  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      {/* Barra de filtros */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Almacén</label>
            <select
              value={almacen}
              onChange={(e) => {
                setAlmacen(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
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
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Buscar Material / SKU</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Ej. 500010065..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={soloDesfases}
              onChange={(e) => {
                setSoloDesfases(e.target.checked);
                setPage(1);
              }}
            />
            <Filter size={13} />
            Solo alertas / desfases
          </label>
        </div>

        {/* Pills de clasificación */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {FILTER_PILLS.map((pill) => {
            const isActive = clasificacion === pill.key;
            const countVal = pill.key === 'TODOS' ? totalAll : (counts[pill.key] || 0);
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setClasificacion(pill.key);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                  isActive
                    ? 'text-white border-transparent shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
                style={isActive ? { background: accentColor } : undefined}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {countVal}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Totales filtrados */}
      {result && result.snapshot && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-slate-400">Registros</div>
            <div className="text-sm font-extrabold text-slate-800">{result.totals.totalRegistros.toLocaleString('es-CL')}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-slate-400">Stock Ayer</div>
            <div className="text-sm font-extrabold text-slate-800">{formatQty(result.totals.totalStockAyer)}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-emerald-600">+ Inbound</div>
            <div className="text-sm font-extrabold text-emerald-700">+{formatQty(result.totals.totalInbound)}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-blue-600">- Outbound</div>
            <div className="text-sm font-extrabold text-blue-700">-{formatQty(result.totals.totalOutbound)}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-amber-600">± Ajustes</div>
            <div className="text-sm font-extrabold text-amber-700">{formatSignedQty(result.totals.totalAjustes)}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-slate-500">Real SAP Hoy</div>
            <div className="text-sm font-extrabold text-slate-900">{formatQty(result.totals.totalStockHoy)}</div>
          </div>
          <div className="bg-white px-3 py-2.5 rounded-lg border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-rose-600">Desfase Neto</div>
            <div className="text-sm font-extrabold text-rose-700">{formatSignedQty(result.totals.totalDesfaseUnidades)}</div>
            <div className="text-[10px] text-slate-500">{formatCLP(result.totals.totalDesfaseValorCLP)}</div>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      {/* Tabla Cartola */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-2.5 px-3 text-left">Almacén</th>
                <th className="py-2.5 px-3 text-left">Material</th>
                <th className="py-2.5 px-3 text-right">Stock Ayer</th>
                <th className="py-2.5 px-3 text-right">+ Inbound</th>
                <th className="py-2.5 px-3 text-right">- Outbound</th>
                <th className="py-2.5 px-3 text-right">± Ajustes</th>
                <th className="py-2.5 px-3 text-right">Esperado</th>
                <th className="py-2.5 px-3 text-right">Real SAP</th>
                <th className="py-2.5 px-3 text-right">Desfase (UN / CLP)</th>
                <th className="py-2.5 px-3 text-left">Estado</th>
                <th className="py-2.5 px-3 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    Cargando cartola de conciliación...
                  </td>
                </tr>
              ) : !result || result.data.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    No se encontraron registros con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                result.data.map((row) => {
                  const meta = CLASSIFICATION_META[row.clasificacion];
                  return (
                    <tr
                      key={`${row.almacen}-${row.codigoMaterial}`}
                      onClick={() => onOpenTrace(row.almacen, row.codigoMaterial)}
                      className="border-b border-slate-100 hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{row.almacen}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[110px]">{row.almacenNombre}</div>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{row.codigoMaterial}</td>
                      <td className="py-2.5 px-3 text-right text-slate-700">{formatQty(row.stockAyerTotal)}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                        {row.entradasInbound > 0 ? `+${formatQty(row.entradasInbound)}` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-blue-700 font-semibold">
                        {row.salidasOutbound > 0 ? `-${formatQty(row.salidasOutbound)}` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-700 font-semibold">
                        {Math.abs(row.ajustesNetos) > 0.0005 ? formatSignedQty(row.ajustesNetos) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-700">
                        {formatQty(row.stockEsperadoTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {formatQty(row.stockHoyTotal)}
                        <div className="text-[10px] font-normal text-slate-400">L: {formatQty(row.stockHoyLibre)}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div
                          className={`font-bold ${
                            row.desfaseUnidades < -0.0005
                              ? 'text-rose-700'
                              : row.desfaseUnidades > 0.0005
                              ? 'text-purple-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatSignedQty(row.desfaseUnidades)}
                        </div>
                        <div className="text-[10px] text-slate-500">{formatCLP(row.desfaseValorCLP)}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap"
                          style={{ background: meta.bg, color: meta.text, borderColor: meta.border }}
                          title={row.motivoResumen}
                        >
                          {meta.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTrace(row.almacen, row.codigoMaterial);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                        >
                          <Eye size={12} /> Ver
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
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <div>
              Mostrando página <strong>{result.pagination.page}</strong> de{' '}
              <strong>{result.pagination.totalPages}</strong> ({result.pagination.totalItems.toLocaleString('es-CL')}{' '}
              registros)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { Search, RefreshCw, X, RotateCcw } from 'lucide-react';
import { WAREHOUSES_INTERMEDIACION, WAREHOUSES_FARMACIAS } from '../../constants/warehouses';

interface InventoryFiltersProps {
  activeTab: string;
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  selectedTipoMov: string;
  setSelectedTipoMov: (val: string) => void;
  selectedTipoStock: string;
  setSelectedTipoStock: (val: string) => void;
  lineaNegocio?: 'INT' | 'FP';
  selectedAlmacen?: string;
  setSelectedAlmacen?: (val: string) => void;
  inputFechaDesde: string;
  setInputFechaDesde: (val: string) => void;
  inputFechaHasta: string;
  setInputFechaHasta: (val: string) => void;
  mermasFechaDesde: string;
  setMermasFechaDesde: (val: string) => void;
  mermasFechaHasta: string;
  setMermasFechaHasta: (val: string) => void;
  fetchAdjustments: (silent?: boolean) => void;
  loading?: boolean;
}

export const InventoryFilters: React.FC<InventoryFiltersProps> = ({
  activeTab,
  searchTerm,
  setSearchTerm,
  selectedTipoMov,
  setSelectedTipoMov,
  selectedTipoStock,
  setSelectedTipoStock,
  lineaNegocio = 'INT',
  selectedAlmacen,
  setSelectedAlmacen,
  inputFechaDesde,
  setInputFechaDesde,
  inputFechaHasta,
  setInputFechaHasta,
  mermasFechaDesde,
  setMermasFechaDesde,
  mermasFechaHasta,
  setMermasFechaHasta,
  fetchAdjustments,
  loading = false
}) => {
  const warehousesList = lineaNegocio === 'INT' ? WAREHOUSES_INTERMEDIACION : WAREHOUSES_FARMACIAS;
  const isInt = lineaNegocio === 'INT';

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    (Boolean(setSelectedAlmacen) && Boolean(selectedAlmacen) && selectedAlmacen !== 'TODOS') ||
    (activeTab === 'generales' && selectedTipoMov !== 'TODOS') ||
    selectedTipoStock !== 'TODOS' ||
    Boolean(mermasFechaDesde || mermasFechaHasta || inputFechaDesde || inputFechaHasta);

  const handleClearAll = () => {
    setSearchTerm('');
    if (setSelectedAlmacen) setSelectedAlmacen('TODOS');
    setSelectedTipoMov('TODOS');
    setSelectedTipoStock('TODOS');
    if (activeTab === 'mermas') {
      setInputFechaDesde('');
      setInputFechaHasta('');
      setMermasFechaDesde('');
      setMermasFechaHasta('');
    }
  };

  return (
    <section
      aria-label="Filtros de movimientos de inventario"
      className="bg-white px-4 py-3 rounded-xl border border-slate-200/90 shadow-sm flex flex-wrap gap-3 items-center justify-between"
    >
      {/* Buscador principal */}
      <div className="relative flex-1 min-w-[240px]">
        <label htmlFor="inv-search" className="sr-only">
          Buscar folio, material, lote o documento SAP
        </label>
        <Search
          size={15}
          aria-hidden="true"
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
        <input
          id="inv-search"
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar folio, material, lote o doc. SAP..."
          className="inv-focus w-full h-9 pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 transition-colors"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label="Limpiar búsqueda"
            className="inv-focus absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filtros y acciones */}
      <div className="flex flex-wrap items-center gap-2.5">
        {setSelectedAlmacen && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="inv-almacen" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Almacén
            </label>
            <select
              id="inv-almacen"
              value={selectedAlmacen || 'TODOS'}
              onChange={(e) => setSelectedAlmacen(e.target.value)}
              className={`inv-focus h-9 max-w-[240px] border text-xs font-semibold rounded-lg px-2.5 cursor-pointer transition-colors ${
                selectedAlmacen && selectedAlmacen !== 'TODOS'
                  ? isInt
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                    : 'bg-blue-50 border-blue-400 text-blue-800'
                  : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-800 focus:bg-white focus:border-blue-600'
              }`}
            >
              <option value="TODOS">
                {isInt ? 'Todos (6001 - 6015)' : 'Todos (6101 - 6115)'}
              </option>
              {warehousesList.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code} - {w.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === 'generales' && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="inv-operacion" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Operación
            </label>
            <select
              id="inv-operacion"
              value={selectedTipoMov}
              onChange={(e) => setSelectedTipoMov(e.target.value)}
              className={`inv-focus h-9 border text-xs font-medium rounded-lg px-2.5 cursor-pointer transition-colors ${
                selectedTipoMov !== 'TODOS'
                  ? 'bg-blue-50 border-blue-400 text-blue-800 font-semibold'
                  : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-800 focus:bg-white focus:border-blue-600'
              }`}
            >
              <option value="TODOS">Todas las operaciones</option>
              <option value="311">Traspasos (311)</option>
              <option value="555">Mermas / Desguace (555)</option>
              <option value="711">Faltante conteo (711)</option>
              <option value="712">Sobrante conteo (712)</option>
              <option value="331">Muestreo ISP (331)</option>
              <option value="511">Entrada sin OC (511)</option>
            </select>
          </div>
        )}

        {activeTab === 'mermas' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor="inv-fecha-desde" className="text-xs font-medium text-slate-500">
                Desde
              </label>
              <input
                id="inv-fecha-desde"
                type="date"
                value={inputFechaDesde}
                onChange={(e) => setInputFechaDesde(e.target.value)}
                className="inv-focus h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-800 inv-mono"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label htmlFor="inv-fecha-hasta" className="text-xs font-medium text-slate-500">
                Hasta
              </label>
              <input
                id="inv-fecha-hasta"
                type="date"
                value={inputFechaHasta}
                onChange={(e) => setInputFechaHasta(e.target.value)}
                className="inv-focus h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-800 inv-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setMermasFechaDesde(inputFechaDesde);
                setMermasFechaHasta(inputFechaHasta);
              }}
              className="inv-btn-primary inv-focus h-9 px-3 rounded-lg text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap"
            >
              Filtrar
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <label htmlFor="inv-tipo-stock" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Tipo stock
          </label>
          <select
            id="inv-tipo-stock"
            value={selectedTipoStock}
            onChange={(e) => setSelectedTipoStock(e.target.value)}
            className={`inv-focus h-9 border text-xs font-medium rounded-lg px-2.5 cursor-pointer transition-colors ${
              selectedTipoStock !== 'TODOS'
                ? 'bg-blue-50 border-blue-400 text-blue-800 font-semibold'
                : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-800 focus:bg-white focus:border-blue-600'
            }`}
          >
            <option value="TODOS">Todos los estados</option>
            <option value="L.UTILIZACION">Libre utilización</option>
            <option value="C.CALIDAD">Control calidad</option>
            <option value="BLOQUEADO">Bloqueado</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inv-focus inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Limpiar
          </button>
        )}

        <span className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={() => fetchAdjustments(false)}
          disabled={loading}
          aria-busy={loading}
          title="Recargar movimientos de inventario"
          className="inv-focus inline-flex items-center gap-1.5 px-3 h-9 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Refrescar
        </button>
      </div>
    </section>
  );
};

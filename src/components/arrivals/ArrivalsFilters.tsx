import React from 'react';
import { Search, X, RotateCcw } from 'lucide-react';

interface ArrivalsFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  filterProvider: string;
  onProviderChange: (value: string) => void;
  filterStatus: string;
  onStatusChange: (value: string) => void;
  filterFacturaStatus: string;
  onFacturaStatusChange: (value: string) => void;
  providers: string[];
  onResetFilters?: () => void;
}

export const ArrivalsFilters: React.FC<ArrivalsFiltersProps> = ({
  searchTerm,
  onSearchChange,
  filterProvider,
  onProviderChange,
  filterStatus,
  onStatusChange,
  filterFacturaStatus,
  onFacturaStatusChange,
  providers,
  onResetFilters
}) => {
  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    filterProvider !== 'TODOS' ||
    filterStatus !== 'TODOS' ||
    filterFacturaStatus !== 'TODOS';

  const handleReset = () => {
    onSearchChange('');
    onProviderChange('TODOS');
    onStatusChange('TODOS');
    onFacturaStatusChange('TODOS');
    if (onResetFilters) onResetFilters();
  };

  return (
    <section
      aria-label="Filtros de recepción de mercancía"
      className="bg-white px-4 py-3 rounded-xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-3"
    >
      {/* Buscador */}
      <div className="relative flex-1 min-w-[260px] max-w-md">
        <label htmlFor="arrivals-search" className="sr-only">
          Buscar por preaviso, orden de compra, proveedor o material
        </label>
        <Search
          size={15}
          aria-hidden="true"
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
        <input
          id="arrivals-search"
          type="text"
          placeholder="Buscar por Preaviso, OC, Proveedor, Material..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="inb-focus w-full h-9 pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 transition-colors"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Limpiar búsqueda"
            className="inb-focus absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Controles de filtrado */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2">
          <label
            htmlFor="arrivals-provider"
            className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 whitespace-nowrap"
          >
            Proveedor
          </label>
          <select
            id="arrivals-provider"
            value={filterProvider}
            onChange={(e) => onProviderChange(e.target.value)}
            className={`inb-focus h-9 border rounded-lg px-2.5 text-xs font-medium cursor-pointer transition-colors max-w-[170px] ${
              filterProvider !== 'TODOS'
                ? 'bg-blue-50/70 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <option value="TODOS">Todos</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="arrivals-status"
            className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 whitespace-nowrap"
          >
            Estado físico
          </label>
          <select
            id="arrivals-status"
            value={filterStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            className={`inb-focus h-9 border rounded-lg px-2.5 text-xs font-medium cursor-pointer transition-colors ${
              filterStatus !== 'TODOS'
                ? 'bg-blue-50/70 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <option value="TODOS">Todos</option>
            <option value="COMPLETA">Completa</option>
            <option value="PARCIAL">Parcial</option>
            <option value="CON DIFERENCIAS">Con diferencias</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="arrivals-factura"
            className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 whitespace-nowrap"
          >
            Anexo SAP
          </label>
          <select
            id="arrivals-factura"
            value={filterFacturaStatus}
            onChange={(e) => onFacturaStatusChange(e.target.value)}
            className={`inb-focus h-9 border rounded-lg px-2.5 text-xs font-medium cursor-pointer transition-colors ${
              filterFacturaStatus !== 'TODOS'
                ? 'bg-blue-50/70 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <option value="TODOS">Todos</option>
            <option value="TODOS_PENDIENTES">Todos los pendientes</option>
            <option value="PENDIENTE_SAP">Pendiente adjuntar a SAP</option>
            <option value="FALTA_FACTURA">Falta subir factura</option>
            <option value="PROCESADO_SAP">Subido a SAP (Procesado)</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            title="Restablecer filtros"
            className="inb-focus inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Limpiar</span>
          </button>
        )}
      </div>
    </section>
  );
};

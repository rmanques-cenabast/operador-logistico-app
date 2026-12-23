import React, { useState } from 'react';
import { Search, SlidersHorizontal, X, RotateCcw, ChevronDown } from 'lucide-react';
import { CustomDatePicker } from '../common/CustomDatePicker';

interface PreavisoFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  filterProvider: string;
  onProviderChange: (value: string) => void;
  filterPoNumber: string;
  onPoNumberChange: (value: string) => void;
  filterStatus: string;
  onStatusChange: (value: string) => void;
  filterStartDate: string;
  onStartDateChange: (value: string) => void;
  filterEndDate: string;
  onEndDateChange: (value: string) => void;
  providers: string[];
  onResetFilters?: () => void;
}

export const PreavisoFilters: React.FC<PreavisoFiltersProps> = ({
  searchTerm,
  onSearchChange,
  filterProvider,
  onProviderChange,
  filterPoNumber,
  onPoNumberChange,
  filterStatus,
  onStatusChange,
  filterStartDate,
  onStartDateChange,
  filterEndDate,
  onEndDateChange,
  providers,
  onResetFilters
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeFiltersCount = [
    filterProvider.trim() !== '',
    filterPoNumber.trim() !== '',
    filterStatus !== 'TODOS',
    filterStartDate !== '',
    filterEndDate !== '',
    searchTerm.trim() !== ''
  ].filter(Boolean).length;

  const handleReset = () => {
    onSearchChange('');
    onProviderChange('');
    onPoNumberChange('');
    onStatusChange('TODOS');
    onStartDateChange('');
    onEndDateChange('');
    if (onResetFilters) onResetFilters();
  };

  return (
    <section
      aria-label="Filtros de preavisos"
      className="bg-white rounded-xl border border-slate-200/90 shadow-sm transition-all"
    >
      {/* Barra principal */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 flex flex-wrap items-center gap-2.5 min-w-[260px]">
          {/* Búsqueda por N° Pre-Aviso */}
          <div className="relative flex-1 min-w-[240px] max-w-lg">
            <label htmlFor="preaviso-search" className="sr-only">
              Buscar por número de pre-aviso
            </label>
            <Search
              size={15}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              id="preaviso-search"
              type="text"
              placeholder="Buscar por N° Pre-Aviso (ej. PRE-15)..."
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

          {/* Desplegable filtros avanzados */}
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`inb-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold transition-colors border shadow-sm cursor-pointer ${
              showAdvanced || activeFiltersCount > 0
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Filtros</span>
            {activeFiltersCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold inb-num">
                {activeFiltersCount}
              </span>
            )}
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="inb-focus inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Restablecer todos los filtros"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      {/* Panel desplegable de filtros específicos */}
      {showAdvanced && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/60 rounded-b-xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* RUT / Proveedor */}
            <div>
              <label
                htmlFor="preaviso-provider"
                className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 mb-1.5"
              >
                RUT / Proveedor
              </label>
              <div className="relative">
                <input
                  id="preaviso-provider"
                  type="text"
                  list="providers-autocomplete"
                  value={filterProvider}
                  onChange={(e) => onProviderChange(e.target.value)}
                  placeholder="Escribir RUT (ej. 9654...)"
                  className="inb-focus w-full h-9 bg-white border border-slate-200 rounded-lg pl-3 pr-7 inb-mono text-xs text-slate-800 placeholder:text-slate-400 placeholder:font-sans focus:border-blue-600 transition-colors"
                />
                <datalist id="providers-autocomplete">
                  {providers.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
                {filterProvider && (
                  <button
                    type="button"
                    onClick={() => onProviderChange('')}
                    aria-label="Limpiar proveedor"
                    className="inb-focus absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Pedido de Compra (PC) */}
            <div>
              <label
                htmlFor="preaviso-po"
                className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 mb-1.5"
              >
                Pedido compra (PC)
              </label>
              <div className="relative">
                <input
                  id="preaviso-po"
                  type="text"
                  value={filterPoNumber}
                  onChange={(e) => onPoNumberChange(e.target.value)}
                  placeholder="Ej. 4500041356"
                  className="inb-focus w-full h-9 bg-white border border-slate-200 rounded-lg pl-3 pr-7 inb-mono text-xs text-slate-800 placeholder:text-slate-400 placeholder:font-sans focus:border-blue-600 transition-colors"
                />
                {filterPoNumber && (
                  <button
                    type="button"
                    onClick={() => onPoNumberChange('')}
                    aria-label="Limpiar pedido de compra"
                    className="inb-focus absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Estado */}
            <div>
              <label
                htmlFor="preaviso-status"
                className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500 mb-1.5"
              >
                Estado recepción
              </label>
              <select
                id="preaviso-status"
                value={filterStatus}
                onChange={(e) => onStatusChange(e.target.value)}
                className="inb-focus w-full h-9 bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 cursor-pointer transition-colors"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="APROBADO OL">Recibido en OL</option>
              </select>
            </div>

            {/* Fecha Desde */}
            <div>
              <CustomDatePicker
                label="Fecha desde (recep.)"
                placeholder="dd/mm/aaaa"
                value={filterStartDate}
                onChange={onStartDateChange}
              />
            </div>

            {/* Fecha Hasta */}
            <div>
              <CustomDatePicker
                label="Fecha hasta (recep.)"
                placeholder="dd/mm/aaaa"
                value={filterEndDate}
                onChange={onEndDateChange}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

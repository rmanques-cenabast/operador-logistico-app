import React from 'react';
import { Search, RefreshCw, X, CloudDownload, RotateCcw } from 'lucide-react';
import { CustomDatePicker } from '../common/CustomDatePicker';

interface OutboundFiltersProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  tipoDestinatarioFilter?: string;
  setTipoDestinatarioFilter?: (value: string) => void;
  fechaDesde: string;
  setFechaDesde: (value: string) => void;
  fechaHasta: string;
  setFechaHasta: (value: string) => void;
  onRefresh: () => void;
  loading: boolean;
  onSyncSap?: () => void;
  syncing?: boolean;
  showStatusFilter?: boolean;
  showDateSyncControls?: boolean;
}

export const OutboundFilters: React.FC<OutboundFiltersProps> = ({
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  tipoDestinatarioFilter = 'TODOS',
  setTipoDestinatarioFilter,
  fechaDesde,
  setFechaDesde,
  fechaHasta,
  setFechaHasta,
  onRefresh,
  loading,
  onSyncSap,
  syncing = false,
  showStatusFilter = true,
  showDateSyncControls = true
}) => {
  const getDefaultDates = () => {
    const hoy = new Date();
    const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 4, hoy.getDate());
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { desde: fmt(desde), hasta: fmt(hoy) };
  };
  const defaultDates = getDefaultDates();

  const handleClear = () => {
    setSearchTerm('');
    setStatusFilter('TODOS');
    if (setTipoDestinatarioFilter) setTipoDestinatarioFilter('TODOS');
    setFechaDesde(defaultDates.desde);
    setFechaHasta(defaultDates.hasta);
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    (showStatusFilter && statusFilter !== 'TODOS') ||
    tipoDestinatarioFilter !== 'TODOS' ||
    (showDateSyncControls && (fechaDesde !== defaultDates.desde || fechaHasta !== defaultDates.hasta));

  return (
    <section
      aria-label="Filtros y acciones de salidas"
      className="bg-white px-4 py-3 rounded-xl border border-slate-200/90 shadow-sm flex flex-wrap gap-3 items-center justify-between"
    >
      {/* Buscador principal */}
      <div className="relative flex-1 min-w-[260px]">
        <label htmlFor="outbound-search" className="sr-only">
          Buscar entrega SAP, pedido, destinatario o DTE
        </label>
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          size={15}
          aria-hidden="true"
        />
        <input
          id="outbound-search"
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar entrega SAP, pedido, destinatario o DTE..."
          className="w-full h-9 pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-colors"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filtros y acciones */}
      <div className="flex flex-wrap items-center gap-2.5">
        {setTipoDestinatarioFilter && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="outbound-destino" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Destino
            </label>
            <select
              id="outbound-destino"
              value={tipoDestinatarioFilter}
              onChange={(e) => setTipoDestinatarioFilter(e.target.value)}
              className="h-9 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg px-2.5 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer transition-colors"
            >
              <option value="TODOS">Todos los destinos</option>
              <option value="HOSPITAL">Hospitales</option>
              <option value="CESFAM / APS">CESFAM / APS</option>
              <option value="MUNICIPALIDAD">Municipalidades</option>
              <option value="SERVICIO DE SALUD">Servicios de Salud</option>
              <option value="FARMACIA PRIVADA">Farmacias Privadas</option>
            </select>
          </div>
        )}

        {showStatusFilter && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="outbound-estado" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Estado
            </label>
            <select
              id="outbound-estado"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-800 text-xs font-medium rounded-lg px-2.5 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer transition-colors"
            >
              <option value="TODOS">Todos los estados</option>
              <option value="PENDIENTE_PICKING">Pendientes de picking</option>
              <option value="EN_PICKING">En picking</option>
              <option value="PICKING_CONFIRMADO">Picking confirmado</option>
              <option value="DTE_EMITIDO">DTE emitido</option>
            </select>
          </div>
        )}

        {showDateSyncControls && (
          <>
            <span className="hidden xl:block h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Desde</span>
              <div className="w-[156px]">
                <CustomDatePicker
                  placeholder="dd/mm/aaaa"
                  value={fechaDesde}
                  onChange={setFechaDesde}
                  maxDate={fechaHasta}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Hasta</span>
              <div className="w-[156px]">
                <CustomDatePicker
                  placeholder="dd/mm/aaaa"
                  value={fechaHasta}
                  onChange={setFechaHasta}
                  minDate={fechaDesde}
                />
              </div>
            </div>
          </>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClear}
            className="out-focus inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Limpiar
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-busy={loading}
          className="out-focus inline-flex items-center gap-1.5 px-3 h-9 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Refrescar
        </button>

        {onSyncSap && (
          <button
            type="button"
            onClick={onSyncSap}
            disabled={syncing || loading}
            aria-busy={syncing}
            className="out-btn-primary out-focus inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            title="Descargar entregas de salida pendientes desde SAP"
          >
            <CloudDownload size={14} className={syncing ? 'animate-bounce' : ''} aria-hidden="true" />
            {syncing ? 'Bajando de SAP...' : 'Sincronizar SAP'}
          </button>
        )}
      </div>
    </section>
  );
};

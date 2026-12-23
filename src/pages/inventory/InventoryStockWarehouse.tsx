import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../components/Header';
import { VISOR_API_URL, getApiHeaders } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import writeXlsxFile from 'write-excel-file/browser';
import {
  Warehouse,
  Search,
  RefreshCw,
  Download,
  Layers,
  PackageCheck,
  AlertTriangle,
  ShieldAlert,
  RotateCcw,
  Clock,
  X
} from 'lucide-react';
import '../../components/inventory/stockWarehouse.css';

interface StockItem {
  codigoMaterial: string;
  centro: string;
  almacen: string;
  lote: string;
  umb: string;
  moneda: string;
  libre: number;
  valorLibre: number;
  traslado: number;
  calidad: number;
  valorCalidad: number;
  noLibre: number;
  bloqueado: number;
  valorBloqueado: number;
  devoluciones: number;
  total: number;
}

const ALMACENES_FARMACIAS = [
  { codigo: '6101', nombre: '6101 - Disponible para Venta' },
  { codigo: '6102', nombre: '6102 - Destrucción / Mermas' },
  { codigo: '6103', nombre: '6103 - Deteriorado Imputable' },
  { codigo: '6104', nombre: '6104 - Corta Expiración' },
  { codigo: '6105', nombre: '6105 - Faltante Picking' },
  { codigo: '6106', nombre: '6106 - Control de Calidad' },
  { codigo: '6107', nombre: '6107 - Deteriorado / Faltante' },
  { codigo: '6108', nombre: '6108 - Devolución Cliente' },
  { codigo: '6109', nombre: '6109 - Devolución Cliente Rebote' },
  { codigo: '6110', nombre: '6110 - Retiro de Mercado' },
  { codigo: '6111', nombre: '6111 - Acondicionamiento Entrada' },
  { codigo: '6112', nombre: '6112 - Acondicionamiento Salida' },
  { codigo: '6113', nombre: '6113 - Inspección Rótulo' },
  { codigo: '6114', nombre: '6114 - Contramuestra' },
  { codigo: '6115', nombre: '6115 - Recepción / Andén' }
];

const TIPOS_STOCK = [
  { id: 'ALL', label: 'Todos los tipos de stock' },
  { id: 'LIBRE', label: 'Libre utilización' },
  { id: 'CALIDAD', label: 'En control calidad' },
  { id: 'BLOQUEADO', label: 'Bloqueado' },
  { id: 'TRASLADO', label: 'Tránsito / Traslado' },
  { id: 'NO_LIBRE', label: 'Stock no libre' },
  { id: 'DEVOLUCIONES', label: 'Devoluciones' }
];

const InventoryStockWarehouse: React.FC = () => {
  const { lineaNegocio } = useAuth();
  const [selectedAlmacen, setSelectedAlmacen] = useState<string>('6101');
  const [selectedStockType, setSelectedStockType] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchStock = async (almacen: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${VISOR_API_URL}/inventory/stock-almacen?almacen=${almacen}&limit=3000`, {
        headers: getApiHeaders()
      });
      const data = await response.json();
      if (response.ok && data.status === 'success') {
        setItems(data.data?.items || []);
        setLastUpdated(new Date());
      } else {
        setError(data.message || 'No se pudo obtener el stock del almacén seleccionado.');
      }
    } catch (err: any) {
      setError(err.message || 'Error de comunicación con el servicio de stock.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock(selectedAlmacen);
  }, [selectedAlmacen]);

  // 1. Filtrado por término de búsqueda (Material SKU o Lote)
  const searchedItems = useMemo(() => {
    if (!searchTerm.trim()) return items;
    const term = searchTerm.toLowerCase().trim();
    return items.filter(
      item =>
        item.codigoMaterial.toLowerCase().includes(term) ||
        item.lote.toLowerCase().includes(term)
    );
  }, [items, searchTerm]);

  // 2. Filtrado final para la tabla aplicando también el tipo de stock seleccionado
  const filteredItems = useMemo(() => {
    let result = searchedItems;

    if (selectedStockType === 'LIBRE') {
      result = result.filter(item => item.libre > 0);
    } else if (selectedStockType === 'CALIDAD') {
      result = result.filter(item => item.calidad > 0);
    } else if (selectedStockType === 'BLOQUEADO') {
      result = result.filter(item => item.bloqueado > 0);
    } else if (selectedStockType === 'TRASLADO') {
      result = result.filter(item => item.traslado > 0);
    } else if (selectedStockType === 'NO_LIBRE') {
      result = result.filter(item => item.noLibre > 0);
    } else if (selectedStockType === 'DEVOLUCIONES') {
      result = result.filter(item => item.devoluciones > 0);
    }

    return result;
  }, [searchedItems, selectedStockType]);

  // 3. Métricas dinámicas calculadas según la búsqueda activa (para las cards superiores)
  const metrics = useMemo(() => {
    return searchedItems.reduce(
      (acc, item) => {
        acc.totalLotes += 1;
        acc.totalLibre += item.libre;
        acc.totalValorLibre += item.valorLibre;
        acc.totalTraslado += item.traslado;
        acc.totalCalidad += item.calidad;
        acc.totalValorCalidad += item.valorCalidad;
        acc.totalNoLibre += item.noLibre;
        acc.totalBloqueado += item.bloqueado;
        acc.totalValorBloqueado += item.valorBloqueado || 0;
        acc.totalDevoluciones += item.devoluciones;
        acc.totalGeneral += item.total;
        return acc;
      },
      {
        totalLotes: 0,
        totalLibre: 0,
        totalValorLibre: 0,
        totalTraslado: 0,
        totalCalidad: 0,
        totalValorCalidad: 0,
        totalNoLibre: 0,
        totalBloqueado: 0,
        totalValorBloqueado: 0,
        totalDevoluciones: 0,
        totalGeneral: 0
      }
    );
  }, [searchedItems]);

  // Totales de la tabla (calculados sobre los registros filtrados en pantalla)
  const tableTotals = useMemo(() => {
    return filteredItems.reduce(
      (acc, item) => {
        acc.totalValorLibre += item.valorLibre;
        acc.totalValorCalidad += item.valorCalidad;
        acc.totalValorBloqueado += item.valorBloqueado || 0;
        return acc;
      },
      {
        totalValorLibre: 0,
        totalValorCalidad: 0,
        totalValorBloqueado: 0
      }
    );
  }, [filteredItems]);

  const exportToXLSX = async () => {
    if (filteredItems.length === 0 || exporting) return;

    setExporting(true);
    try {
      const fileName = `Stock_Almacen_${selectedAlmacen}_${new Date().toISOString().slice(0, 10)}.xlsx`;

      await writeXlsxFile(filteredItems, {
        sheet: `Stock - ${selectedAlmacen}`,
        columns: [
          { header: { value: 'Material', fontWeight: 'bold' }, width: 14, type: String, value: (i) => i.codigoMaterial },
          { header: { value: 'Ce.', fontWeight: 'bold' }, width: 6, type: String, value: (i) => i.centro || '6000' },
          { header: { value: 'Alm.', fontWeight: 'bold' }, width: 6, type: String, value: (i) => i.almacen },
          { header: { value: 'Lote', fontWeight: 'bold' }, width: 16, type: String, value: (i) => i.lote },
          { header: { value: 'UMB', fontWeight: 'bold' }, width: 6, type: String, value: (i) => i.umb || 'UN' },
          { header: { value: 'Libre utilización', fontWeight: 'bold' }, width: 18, type: Number, value: (i) => i.libre },
          { header: { value: 'Mon.', fontWeight: 'bold' }, width: 6, type: String, value: (i) => i.moneda || 'CLP' },
          { header: { value: 'Valor libre util.', fontWeight: 'bold' }, width: 18, type: Number, value: (i) => i.valorLibre },
          { header: { value: 'Trans./Trasl.', fontWeight: 'bold' }, width: 14, type: Number, value: (i) => i.traslado },
          { header: { value: 'En control calidad', fontWeight: 'bold' }, width: 18, type: Number, value: (i) => i.calidad },
          { header: { value: 'Valor en insp.cal.', fontWeight: 'bold' }, width: 18, type: Number, value: (i) => i.valorCalidad },
          { header: { value: 'Stock no libre', fontWeight: 'bold' }, width: 14, type: Number, value: (i) => i.noLibre },
          { header: { value: 'Bloqueado', fontWeight: 'bold' }, width: 14, type: Number, value: (i) => i.bloqueado },
          { header: { value: 'Valor stock bloq.', fontWeight: 'bold' }, width: 18, type: Number, value: (i) => i.valorBloqueado || 0 },
          { header: { value: 'Devoluciones', fontWeight: 'bold' }, width: 14, type: Number, value: (i) => i.devoluciones },
          { header: { value: 'Total Físico', fontWeight: 'bold' }, width: 14, type: Number, value: (i) => i.total }
        ]
      }).toFile(fileName);
    } finally {
      setExporting(false);
    }
  };

  const nombreAlmacenActual = useMemo(() => {
    const match = ALMACENES_FARMACIAS.find(a => a.codigo === selectedAlmacen);
    return match ? match.nombre : `Almacén ${selectedAlmacen}`;
  }, [selectedAlmacen]);

  const hasActiveFilters = selectedStockType !== 'ALL' || searchTerm.trim() !== '';

  const handleClearFilters = () => {
    setSelectedStockType('ALL');
    setSearchTerm('');
  };

  const formattedLastUpdated = `${String(lastUpdated.getHours()).padStart(2, '0')}:${String(
    lastUpdated.getMinutes()
  ).padStart(2, '0')}:${String(lastUpdated.getSeconds()).padStart(2, '0')}`;

  return (
    <>
      <Header showSearch={false} />
      <div
        className="stock-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-5">
          {/* Cabecera limpia alineada con Reportes y Salidas */}
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                Stock por almacén (MB52)
              </h1>
              <p className="text-[13px] text-slate-500 mt-1 leading-snug">
                Visualización en tiempo real de materiales y saldos por lote desde SAP ERP.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => fetchStock(selectedAlmacen)}
                disabled={loading}
                aria-busy={loading}
                className="stk-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                title="Refrescar datos desde SAP"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
                {loading ? 'Consultando...' : 'Refrescar'}
              </button>

              <button
                type="button"
                onClick={exportToXLSX}
                disabled={filteredItems.length === 0 || exporting || loading}
                aria-busy={exporting}
                className="stk-btn-primary stk-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold shadow-sm disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                title={filteredItems.length === 0 ? 'No hay lotes para exportar' : 'Descargar tabla en formato Excel (.xlsx)'}
              >
                <Download size={14} aria-hidden="true" />
                {exporting ? 'Exportando...' : 'Exportar XLSX'}
              </button>
            </div>
          </header>

          {/* Tarjetas KPI interactivas (mismos 4 indicadores, accesibles por teclado) */}
          <section aria-label="Resumen de stock del almacén" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total lotes */}
            <button
              type="button"
              onClick={() => setSelectedStockType('ALL')}
              aria-pressed={selectedStockType === 'ALL'}
              className={`stk-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                selectedStockType === 'ALL'
                  ? 'border-blue-500 ring-2 ring-blue-500/15 bg-blue-50/20'
                  : 'border-slate-200/90 hover:border-blue-300'
              }`}
              title="Clic para ver todos los lotes"
            >
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Total lotes
                </span>
                {loading ? (
                  <div className="stk-skeleton h-7 w-20 mt-1.5" />
                ) : (
                  <div className="text-2xl font-bold text-slate-900 stk-num mt-1 leading-tight">
                    {metrics.totalLotes.toLocaleString('es-CL')}
                  </div>
                )}
                <span
                  className={`text-xs font-medium mt-1 block truncate ${
                    searchTerm.trim() ? 'text-blue-700' : 'text-slate-500'
                  }`}
                >
                  {searchTerm.trim()
                    ? `Filtrado de ${items.length.toLocaleString('es-CL')} lotes totales`
                    : 'Registros con saldo positivo'}
                </span>
              </div>
              <div
                className="w-10 h-10 bg-blue-50 text-blue-600 border border-blue-100 rounded-xl flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Layers size={20} />
              </div>
            </button>

            {/* Libre utilización */}
            <button
              type="button"
              onClick={() => setSelectedStockType(prev => (prev === 'LIBRE' ? 'ALL' : 'LIBRE'))}
              aria-pressed={selectedStockType === 'LIBRE'}
              className={`stk-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                selectedStockType === 'LIBRE'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/15 bg-emerald-50/20'
                  : 'border-slate-200/90 hover:border-emerald-300'
              }`}
              title="Clic para filtrar por Libre Utilización"
            >
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Libre utilización
                </span>
                {loading ? (
                  <div className="stk-skeleton h-7 w-28 mt-1.5" />
                ) : (
                  <div className="text-2xl font-bold text-emerald-700 stk-num mt-1 leading-tight">
                    {metrics.totalLibre.toLocaleString('es-CL')}{' '}
                    <span className="text-xs font-semibold text-emerald-600/80">UN</span>
                  </div>
                )}
                <span className="text-xs text-emerald-700 font-medium mt-1 block">
                  Disponible para uso / despacho
                </span>
              </div>
              <div
                className="w-10 h-10 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <PackageCheck size={20} />
              </div>
            </button>

            {/* Control calidad */}
            <button
              type="button"
              onClick={() => setSelectedStockType(prev => (prev === 'CALIDAD' ? 'ALL' : 'CALIDAD'))}
              aria-pressed={selectedStockType === 'CALIDAD'}
              className={`stk-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                selectedStockType === 'CALIDAD'
                  ? 'border-amber-500 ring-2 ring-amber-500/15 bg-amber-50/20'
                  : 'border-slate-200/90 hover:border-amber-300'
              }`}
              title="Clic para filtrar por Control de Calidad"
            >
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Control calidad
                </span>
                {loading ? (
                  <div className="stk-skeleton h-7 w-24 mt-1.5" />
                ) : (
                  <div className="text-2xl font-bold text-amber-700 stk-num mt-1 leading-tight">
                    {metrics.totalCalidad.toLocaleString('es-CL')}{' '}
                    <span className="text-xs font-semibold text-amber-600/80">UN</span>
                  </div>
                )}
                <span className="text-xs text-amber-700 font-medium mt-1 block">
                  En inspección / liberación
                </span>
              </div>
              <div
                className="w-10 h-10 bg-amber-50 text-amber-600 border border-amber-100 rounded-xl flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <AlertTriangle size={20} />
              </div>
            </button>

            {/* Bloqueado */}
            <button
              type="button"
              onClick={() => setSelectedStockType(prev => (prev === 'BLOQUEADO' ? 'ALL' : 'BLOQUEADO'))}
              aria-pressed={selectedStockType === 'BLOQUEADO'}
              className={`stk-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                selectedStockType === 'BLOQUEADO'
                  ? 'border-rose-500 ring-2 ring-rose-500/15 bg-rose-50/20'
                  : 'border-slate-200/90 hover:border-rose-300'
              }`}
              title="Clic para filtrar por Stock Bloqueado"
            >
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Bloqueado
                </span>
                {loading ? (
                  <div className="stk-skeleton h-7 w-24 mt-1.5" />
                ) : (
                  <div className="text-2xl font-bold text-rose-700 stk-num mt-1 leading-tight">
                    {metrics.totalBloqueado.toLocaleString('es-CL')}{' '}
                    <span className="text-xs font-semibold text-rose-600/80">UN</span>
                  </div>
                )}
                <span className="text-xs text-rose-700 font-medium mt-1 block">
                  Stock retenido / no disponible
                </span>
              </div>
              <div
                className="w-10 h-10 bg-rose-50 text-rose-600 border border-rose-100 rounded-xl flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <ShieldAlert size={20} />
              </div>
            </button>
          </section>

          {/* Barra de Filtros: Almacén + Tipo de Stock + Buscador SKU/Lote + Última búsqueda */}
          <section
            aria-label="Filtros de stock por almacén"
            className="bg-white px-4 py-3 rounded-xl border border-slate-200/90 shadow-sm flex flex-wrap gap-3 items-center justify-between"
          >
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              {/* Selector de Almacén */}
              <div className="flex items-center gap-2 min-w-[240px] flex-1 sm:flex-initial">
                <label
                  htmlFor="select-almacen"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  Almacén
                </label>
                <select
                  id="select-almacen"
                  value={selectedAlmacen}
                  onChange={(e) => setSelectedAlmacen(e.target.value)}
                  disabled={loading}
                  className="stk-focus h-9 w-full sm:w-[250px] bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-800 text-xs font-semibold rounded-lg px-2.5 focus:bg-white focus:border-blue-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {ALMACENES_FARMACIAS.map(alm => (
                    <option key={alm.codigo} value={alm.codigo}>
                      {alm.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selector Tipo de Stock */}
              <div className="flex items-center gap-2 min-w-[220px] flex-1 sm:flex-initial">
                <label
                  htmlFor="select-stock-type"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  Tipo de stock
                </label>
                <select
                  id="select-stock-type"
                  value={selectedStockType}
                  onChange={(e) => setSelectedStockType(e.target.value)}
                  disabled={loading}
                  className={`stk-focus h-9 w-full sm:w-[210px] border text-xs font-semibold rounded-lg px-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                    selectedStockType !== 'ALL'
                      ? 'bg-blue-50 border-blue-400 text-blue-800'
                      : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-800 focus:bg-white focus:border-blue-600'
                  }`}
                >
                  {TIPOS_STOCK.map(tipo => (
                    <option key={tipo.id} value={tipo.id}>
                      {tipo.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Buscador Material / Lote */}
              <div className="relative flex-1 min-w-[220px]">
                <label htmlFor="stock-search" className="sr-only">
                  Buscar por Material o Lote
                </label>
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <input
                  id="stock-search"
                  type="text"
                  placeholder="Buscar por Material o Lote..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="stk-focus w-full h-9 pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 transition-colors"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Limpiar búsqueda"
                    className="stk-focus absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="stk-focus inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  title="Quitar filtros y mostrar todo"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Limpiar
                </button>
              )}

              <span
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-medium text-slate-500 stk-mono whitespace-nowrap"
                aria-live="polite"
              >
                <Clock size={12} className="text-slate-400 shrink-0" aria-hidden="true" />
                Últ. búsqueda: {formattedLastUpdated}
              </span>
            </div>
          </section>

          {/* Mensaje de Error con botón de recuperación */}
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchStock(selectedAlmacen)}
                className="stk-focus inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white border border-rose-200 hover:bg-rose-100/70 text-rose-800 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw size={12} aria-hidden="true" />
                Reintentar
              </button>
            </div>
          )}

          {/* Tabla de Resultados MB52 (16 columnas exactas + fila de totales) */}
          <section
            aria-label="Detalle de stock por lote MB52"
            className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden"
          >
            {/* Subcabecera contextual de la tabla */}
            <div className="px-4 py-3 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-800 stk-num">
                  Mostrando{' '}
                  <strong className="text-slate-950">
                    {filteredItems.length.toLocaleString('es-CL')}
                  </strong>{' '}
                  {filteredItems.length === 1 ? 'lote' : 'lotes'} en{' '}
                  <span className="text-slate-950">{nombreAlmacenActual}</span>
                </span>
                {selectedStockType !== 'ALL' && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Filtro: {TIPOS_STOCK.find(t => t.id === selectedStockType)?.label}
                  </span>
                )}
              </div>
              {searchTerm.trim() && (
                <span className="text-xs text-slate-500">
                  Búsqueda: <strong className="text-slate-700">&ldquo;{searchTerm.trim()}&rdquo;</strong>
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="stk-table text-[12.5px]">
                <thead>
                  <tr>
                    <th className="stk-sticky-col py-3 px-3.5 text-left">Material</th>
                    <th className="py-3 px-2.5 text-center">Ce.</th>
                    <th className="py-3 px-2.5 text-center">Alm.</th>
                    <th className="py-3 px-3 text-left">Lote</th>
                    <th className="py-3 px-2.5 text-center">UMB</th>
                    <th className="py-3 px-3 text-right">Libre utilización</th>
                    <th className="py-3 px-2.5 text-center">Mon.</th>
                    <th className="py-3 px-3 text-right">Valor libre util.</th>
                    <th className="py-3 px-3 text-right">Trans./Trasl.</th>
                    <th className="py-3 px-3 text-right">En control calidad</th>
                    <th className="py-3 px-3 text-right">Valor en insp.cal.</th>
                    <th className="py-3 px-3 text-right">Stock no libre</th>
                    <th className="py-3 px-3 text-right">Bloqueado</th>
                    <th className="py-3 px-3 text-right">Valor stock bloq.</th>
                    <th className="py-3 px-3 text-right">Devoluciones</th>
                    <th className="py-3 px-3.5 text-right text-slate-700">Total Físico</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 8 }).map((_, rIdx) => (
                      <tr key={rIdx} aria-hidden="true">
                        {Array.from({ length: 16 }).map((__, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-3.5 px-3 ${cIdx === 0 ? 'stk-sticky-col' : ''}`}
                          >
                            <div
                              className={`stk-skeleton h-3.5 ${
                                cIdx === 0 || cIdx === 3
                                  ? 'w-24'
                                  : cIdx === 1 || cIdx === 2 || cIdx === 4 || cIdx === 6
                                  ? 'w-10 mx-auto'
                                  : 'w-16 ml-auto'
                              }`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={16} className="py-14 px-6 text-center whitespace-normal">
                        <div className="max-w-sm mx-auto">
                          <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3">
                            <Warehouse size={20} aria-hidden="true" />
                          </div>
                          <p className="text-sm font-semibold text-slate-900">
                            No se encontraron lotes con saldo positivo
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            El almacén seleccionado no registra stock disponible o no coincide con tu búsqueda.
                          </p>
                          {hasActiveFilters && (
                            <button
                              type="button"
                              onClick={handleClearFilters}
                              className="stk-focus mt-3.5 inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                              Limpiar filtros
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item, idx) => (
                      <tr
                        key={`${item.codigoMaterial}-${item.lote}-${idx}`}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="stk-sticky-col py-2.5 px-3.5 stk-mono font-semibold text-slate-900 text-xs">
                          {item.codigoMaterial}
                        </td>
                        <td className="py-2.5 px-2.5 text-center stk-mono text-slate-500 text-xs">
                          {item.centro || '6000'}
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/80 stk-mono font-semibold text-[11px]">
                            {item.almacen}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 stk-mono font-semibold text-slate-800 text-xs uppercase">
                          {item.lote}
                        </td>
                        <td className="py-2.5 px-2.5 text-center text-slate-500 text-[11px] font-medium">
                          {item.umb || 'UN'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.libre > 0 ? 'font-semibold text-emerald-700' : 'text-slate-300'
                          }`}
                        >
                          {item.libre.toLocaleString('es-CL')}
                        </td>
                        <td className="py-2.5 px-2.5 text-center text-slate-400 text-[11px] font-medium">
                          {item.moneda || 'CLP'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.valorLibre > 0 ? 'font-semibold text-slate-900' : 'text-slate-300'
                          }`}
                        >
                          {item.valorLibre.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.traslado > 0 ? 'font-semibold text-sky-700' : 'text-slate-300'
                          }`}
                        >
                          {item.traslado.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.calidad > 0 ? 'font-semibold text-amber-700' : 'text-slate-300'
                          }`}
                        >
                          {item.calidad.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.valorCalidad > 0 ? 'font-semibold text-slate-900' : 'text-slate-300'
                          }`}
                        >
                          {item.valorCalidad.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.noLibre > 0 ? 'font-semibold text-amber-700' : 'text-slate-300'
                          }`}
                        >
                          {item.noLibre.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.bloqueado > 0 ? 'font-semibold text-rose-700' : 'text-slate-300'
                          }`}
                        >
                          {item.bloqueado.toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            (item.valorBloqueado || 0) > 0 ? 'font-semibold text-slate-900' : 'text-slate-300'
                          }`}
                        >
                          {(item.valorBloqueado || 0).toLocaleString('es-CL')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right stk-num text-xs ${
                            item.devoluciones > 0 ? 'font-semibold text-violet-700' : 'text-slate-300'
                          }`}
                        >
                          {item.devoluciones.toLocaleString('es-CL')}
                        </td>
                        <td className="py-2.5 px-3.5 text-right stk-num font-bold text-slate-900 text-xs">
                          {item.total.toLocaleString('es-CL')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredItems.length > 0 && !loading && (
                  <tfoot>
                    <tr className="text-xs font-bold text-slate-900">
                      <td className="stk-sticky-col py-3 px-3.5 stk-mono text-slate-700">*</td>
                      <td className="py-3 px-2.5" />
                      <td className="py-3 px-2.5" />
                      <td className="py-3 px-3" />
                      <td className="py-3 px-2.5" />
                      <td className="py-3 px-3" />
                      <td className="py-3 px-2.5 text-center stk-mono text-[11px] text-slate-600">
                        CLP
                      </td>
                      <td className="py-3 px-3 text-right stk-num text-slate-950">
                        {tableTotals.totalValorLibre.toLocaleString('es-CL')}
                      </td>
                      <td className="py-3 px-3" />
                      <td className="py-3 px-3" />
                      <td className="py-3 px-3 text-right stk-num text-slate-950">
                        {tableTotals.totalValorCalidad.toLocaleString('es-CL')}
                      </td>
                      <td className="py-3 px-3" />
                      <td className="py-3 px-3" />
                      <td className="py-3 px-3 text-right stk-num text-slate-950">
                        {tableTotals.totalValorBloqueado.toLocaleString('es-CL')}
                      </td>
                      <td className="py-3 px-3" />
                      <td className="py-3 px-3.5 text-right" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </main>
      </div>
    </>
  );
};

export default InventoryStockWarehouse;

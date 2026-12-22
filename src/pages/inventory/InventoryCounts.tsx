import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  Scale,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
  ClipboardCheck,
  Building2,
  Truck
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../contexts/AuthContext';
import { useInventoryData, AdjustmentHeader, AdjustmentDetail } from '../../hooks/useInventoryData';
import { MovementDetailModal } from '../../components/inventory/MovementDetailModal';
import { getWarehouseInfo } from '../../constants/warehouses';
import { formatDbDate, formatDbTime } from '../../utils/dateFormat';

type DirectionFilter = 'TODOS' | 'FALTANTES' | 'SOBRANTES';

const COUNT_MOVEMENTS = new Set(['711', '712', '717', '718']);
const SHORTAGE_MOVEMENTS = new Set(['711', '717']);

const getCountMovementMeta = (mov: string, qty: number) => {
  const code = String(mov || '').trim();
  const isShortage = SHORTAGE_MOVEMENTS.has(code) || (!COUNT_MOVEMENTS.has(code) && qty < 0);

  if (code === '717') {
    return {
      isShortage: true,
      label: 'Faltante Bloq.',
      code: '717',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500'
    };
  }
  if (code === '718') {
    return {
      isShortage: false,
      label: 'Sobrante Bloq.',
      code: '718',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500'
    };
  }
  if (isShortage) {
    return {
      isShortage: true,
      label: 'Faltante',
      code: code || '711',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500'
    };
  }
  return {
    isShortage: false,
    label: 'Sobrante',
    code: code || '712',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500'
  };
};

const getStockTypeMeta = (det: AdjustmentDetail) => {
  const raw =
    (det as any).StockDestino ||
    (det as any).stockdestino ||
    (det as any).StockOrigen ||
    (det as any).stockorigen ||
    (det as any).TipoStockDestino ||
    (det as any).tipo_stock_destino ||
    '';
  const upper = String(raw || '').trim().toUpperCase();

  if (upper.includes('BLOQ') || det.Tipo_Movimiento === '717' || det.Tipo_Movimiento === '718') {
    return {
      key: 'BLOQUEADO',
      label: 'Bloqueado',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200/80'
    };
  }
  if (upper.includes('CALID')) {
    return {
      key: 'CALIDAD',
      label: 'Control de calidad',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80'
    };
  }
  return {
    key: 'LIBRE',
    label: 'Libre utilización',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
  };
};

const getSapStatusMeta = (estadoRaw?: string) => {
  const upper = String(estadoRaw || '').trim().toUpperCase();
  if (upper === 'PROCESADO' || upper === 'PROCESADO_SAP' || upper === 'EXITOSO' || upper === 'COMPLETADO' || upper === 'SINCRONIZADO') {
    return {
      synced: true,
      label: 'Sincronizado',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500'
    };
  }
  if (upper === 'RECHAZADO') {
    return {
      synced: false,
      label: 'Supervisión',
      pillClass: 'bg-orange-50 text-orange-700 border-orange-200',
      dotClass: 'bg-orange-500'
    };
  }
  if (upper.includes('ERROR') || upper.includes('FALLO')) {
    return {
      synced: false,
      label: 'Error SAP',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500'
    };
  }
  return {
    synced: false,
    label: 'Pendiente',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500'
  };
};

const formatUnits = (val: number) =>
  Number(val || 0).toLocaleString('es-CL', { maximumFractionDigits: 3 });

const InventoryCounts: React.FC = () => {
  const { lineaNegocio } = useAuth();
  const { adjustments, loading, fetchAdjustments } = useInventoryData('CONTEOS', 100, lineaNegocio);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('TODOS');
  const [selectedTipoStock, setSelectedTipoStock] = useState<string>('TODOS');
  const [selectedAjuste, setSelectedAjuste] = useState<{ header: AdjustmentHeader; detalle: AdjustmentDetail } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const isInt = lineaNegocio === 'INT';

  // Aplanar únicamente líneas de conteo cíclico (711, 712, 717, 718)
  const allCountRows = useMemo(() => {
    return adjustments.flatMap((header) =>
      (header.detalles || [])
        .filter((det) => COUNT_MOVEMENTS.has(String(det.Tipo_Movimiento || '').trim()))
        .map((det, idx) => {
          const movMeta = getCountMovementMeta(det.Tipo_Movimiento, det.Cantidad);
          const stockMeta = getStockTypeMeta(det);
          const sapMeta = getSapStatusMeta(header.Estado_SAP);
          const absQty = Math.abs(Number(det.Cantidad || 0));
          const signedQty = movMeta.isShortage ? -absQty : absQty;
          const almacen = (det.Almacen_Origen || det.Almacen_Destino || '').trim();
          const almacenInfo = getWarehouseInfo(almacen);

          return {
            key: `${header.ID}-${det.ID ?? idx}`,
            header,
            det,
            movMeta,
            stockMeta,
            sapMeta,
            absQty,
            signedQty,
            almacen,
            almacenNombre: almacenInfo?.name || ''
          };
        })
    );
  }, [adjustments]);

  // Métricas globales del módulo
  const stats = useMemo(() => {
    let faltantesUn = 0;
    let faltantesCount = 0;
    let sobrantesUn = 0;
    let sobrantesCount = 0;
    let syncedCount = 0;

    for (const row of allCountRows) {
      if (row.movMeta.isShortage) {
        faltantesUn += row.absQty;
        faltantesCount++;
      } else {
        sobrantesUn += row.absQty;
        sobrantesCount++;
      }
      if (row.sapMeta.synced) syncedCount++;
    }

    const totalRows = allCountRows.length;
    const netDiff = sobrantesUn - faltantesUn;
    const pendingOrError = totalRows - syncedCount;

    return {
      faltantesUn,
      faltantesCount,
      sobrantesUn,
      sobrantesCount,
      netDiff,
      totalRows,
      syncedCount,
      pendingOrError
    };
  }, [allCountRows]);

  // Filtrado
  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return allCountRows.filter((row) => {
      if (directionFilter === 'FALTANTES' && !row.movMeta.isShortage) return false;
      if (directionFilter === 'SOBRANTES' && row.movMeta.isShortage) return false;
      if (selectedTipoStock !== 'TODOS' && row.stockMeta.key !== selectedTipoStock) return false;

      if (term) {
        const haystack = [
          row.header.Nro_Ajuste,
          row.header.Usuario_OL,
          row.header.Documento_SAP_Ref,
          row.det.Codigo_Material,
          row.det.Lote_SAP,
          row.det.Motivo,
          row.almacen,
          row.almacenNombre
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [allCountRows, directionFilter, selectedTipoStock, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, directionFilter, selectedTipoStock, lineaNegocio]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage));
  const pagedRows = useMemo(
    () => filteredRows.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredRows, currentPage]
  );

  const hasActiveFilters =
    searchTerm.trim().length > 0 || directionFilter !== 'TODOS' || selectedTipoStock !== 'TODOS';

  const handleResetFilters = () => {
    setSearchTerm('');
    setDirectionFilter('TODOS');
    setSelectedTipoStock('TODOS');
    setCurrentPage(1);
  };

  const rangeStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min(currentPage * itemsPerPage, filteredRows.length);

  return (
    <>
      <Header showSearch={false} />

      <main className="page-content font-sans [&_*]:font-sans space-y-5 bg-slate-50/70 min-h-[calc(100vh-64px)]">
        {/* Encabezado limpio y alineado al resto del sistema */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 tracking-[-0.02em] leading-tight">
                Conteo cíclico
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isInt
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {isInt ? <Truck size={11} aria-hidden="true" /> : <Building2 size={11} aria-hidden="true" />}
                {isInt ? 'Intermediación' : 'Farmacias Privadas'}
              </span>
            </div>
            <p className="text-[13px] text-slate-500 mt-1">
              Diferencias de inventario físico en bodega (faltantes 711/717 y sobrantes 712/718 contabilizados en SAP).
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchAdjustments(false)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs font-semibold text-slate-700 shadow-sm transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-blue-600' : 'text-slate-500'} aria-hidden="true" />
            <span>Refrescar</span>
          </button>
        </div>

        {/* KPI Cards operativas (4 métricas de valor real, interactivas para filtrar) */}
        <section aria-label="Resumen de conteo cíclico" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* 1. Faltantes */}
          <button
            type="button"
            onClick={() => setDirectionFilter((prev) => (prev === 'FALTANTES' ? 'TODOS' : 'FALTANTES'))}
            aria-pressed={directionFilter === 'FALTANTES'}
            className={`text-left rounded-xl bg-white p-4 border transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              directionFilter === 'FALTANTES'
                ? 'border-rose-300 ring-2 ring-rose-500/15 shadow-sm'
                : 'border-slate-200/90 hover:border-slate-300 shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Faltantes (711 / 717)
                </div>
                <div className="mt-1.5 text-2xl font-bold text-rose-600 tabular-nums leading-tight">
                  {stats.faltantesUn > 0 ? `−${formatUnits(stats.faltantesUn)}` : '0'}{' '}
                  <span className="text-xs font-semibold text-rose-400">UN</span>
                </div>
              </div>
              <span className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 inline-flex items-center justify-center shrink-0">
                <TrendingDown size={17} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2.5 text-[11.5px] text-slate-500 flex items-center justify-between">
              <span>
                {stats.faltantesCount} {stats.faltantesCount === 1 ? 'movimiento' : 'movimientos'}
              </span>
              {directionFilter === 'FALTANTES' && (
                <span className="text-[11px] font-semibold text-rose-600">Filtro activo</span>
              )}
            </div>
          </button>

          {/* 2. Sobrantes */}
          <button
            type="button"
            onClick={() => setDirectionFilter((prev) => (prev === 'SOBRANTES' ? 'TODOS' : 'SOBRANTES'))}
            aria-pressed={directionFilter === 'SOBRANTES'}
            className={`text-left rounded-xl bg-white p-4 border transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              directionFilter === 'SOBRANTES'
                ? 'border-emerald-300 ring-2 ring-emerald-500/15 shadow-sm'
                : 'border-slate-200/90 hover:border-slate-300 shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Sobrantes (712 / 718)
                </div>
                <div className="mt-1.5 text-2xl font-bold text-emerald-600 tabular-nums leading-tight">
                  {stats.sobrantesUn > 0 ? `+${formatUnits(stats.sobrantesUn)}` : '0'}{' '}
                  <span className="text-xs font-semibold text-emerald-500/80">UN</span>
                </div>
              </div>
              <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 inline-flex items-center justify-center shrink-0">
                <TrendingUp size={17} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2.5 text-[11.5px] text-slate-500 flex items-center justify-between">
              <span>
                {stats.sobrantesCount} {stats.sobrantesCount === 1 ? 'hallazgo' : 'hallazgos'}
              </span>
              {directionFilter === 'SOBRANTES' && (
                <span className="text-[11px] font-semibold text-emerald-600">Filtro activo</span>
              )}
            </div>
          </button>

          {/* 3. Diferencia neta */}
          <div className="rounded-xl bg-white p-4 border border-slate-200/90 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Diferencia neta
                </div>
                <div
                  className={`mt-1.5 text-2xl font-bold tabular-nums leading-tight ${
                    stats.netDiff < 0
                      ? 'text-rose-600'
                      : stats.netDiff > 0
                      ? 'text-emerald-600'
                      : 'text-slate-900'
                  }`}
                >
                  {stats.netDiff > 0 ? `+${formatUnits(stats.netDiff)}` : formatUnits(stats.netDiff)}{' '}
                  <span className="text-xs font-semibold text-slate-400">UN</span>
                </div>
              </div>
              <span
                className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center shrink-0 ${
                  isInt
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                    : 'bg-blue-50 text-blue-700 border-blue-100'
                }`}
              >
                <Scale size={17} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2.5 text-[11.5px] text-slate-500">
              {stats.netDiff > 0
                ? 'Saldo neto a favor en inventario'
                : stats.netDiff < 0
                ? 'Pérdida neta por conteo físico'
                : 'Sin desbalance neto registrado'}
            </div>
          </div>

          {/* 4. Estado SAP */}
          <div className="rounded-xl bg-white p-4 border border-slate-200/90 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Contabilizados SAP
                </div>
                <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                  {stats.syncedCount}
                  <span className="text-sm font-medium text-slate-400"> / {stats.totalRows}</span>
                </div>
              </div>
              <span
                className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center shrink-0 ${
                  stats.pendingOrError > 0
                    ? 'bg-amber-50 text-amber-600 border-amber-100'
                    : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                }`}
              >
                {stats.pendingOrError > 0 ? (
                  <AlertCircle size={17} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={17} aria-hidden="true" />
                )}
              </span>
            </div>
            <div className="mt-2.5 text-[11.5px] text-slate-500">
              {stats.pendingOrError > 0 ? (
                <span className="text-amber-700 font-medium">
                  {stats.pendingOrError} pendiente(s) o con error
                </span>
              ) : (
                <span>100% sincronizados en SAP</span>
              )}
            </div>
          </div>
        </section>

        {/* Barra de filtros limpia */}
        <section className="rounded-xl bg-white border border-slate-200/90 shadow-sm p-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Buscador */}
            <div className="relative flex-1 min-w-[230px]">
              <Search
                size={15}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar folio, material, lote, almacén o doc. SAP..."
                aria-label="Buscar conteo cíclico"
                className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Segmentador dirección */}
            <div
              role="group"
              aria-label="Filtrar por tipo de diferencia"
              className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 h-9"
            >
              {(
                [
                  { key: 'TODOS', label: 'Todos', count: stats.totalRows },
                  { key: 'FALTANTES', label: 'Faltantes', count: stats.faltantesCount },
                  { key: 'SOBRANTES', label: 'Sobrantes', count: stats.sobrantesCount }
                ] as const
              ).map((opt) => {
                const active = directionFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDirectionFilter(opt.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/70 text-slate-500'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selector tipo stock */}
            <select
              value={selectedTipoStock}
              onChange={(e) => setSelectedTipoStock(e.target.value)}
              aria-label="Filtrar por tipo de stock"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-xs font-medium text-slate-700 cursor-pointer outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            >
              <option value="TODOS">Todos los tipos de stock</option>
              <option value="LIBRE">Libre utilización</option>
              <option value="BLOQUEADO">Bloqueado</option>
              <option value="CALIDAD">Control de calidad</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
        </section>

        {/* Tabla de conteos cíclicos (columnas limpias, sin redundancia Origen -> Destino) */}
        <section className="rounded-xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 text-left whitespace-nowrap">Fecha</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Movimiento</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Almacén</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Material</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Lote SAP</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Tipo stock</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Diferencia</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Doc. SAP</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Detalle</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      {Array.from({ length: 10 }).map((__, colIdx) => (
                        <td key={colIdx} className="py-3.5 px-3.5">
                          <div className="h-4 bg-slate-100 rounded w-full max-w-[100px]" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-14 px-6 text-center">
                      <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                        <ClipboardCheck size={20} aria-hidden="true" />
                      </div>
                      <div className="text-sm font-semibold text-slate-800">
                        {hasActiveFilters
                          ? 'No hay conteos que coincidan con los filtros'
                          : 'Sin registros de conteo cíclico'}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                        {hasActiveFilters
                          ? 'Prueba limpiando los filtros o cambiando el criterio de búsqueda.'
                          : 'Cuando el operador logístico reporte diferencias de inventario físico (SAP 711/712/717/718), aparecerán aquí.'}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-3 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          Limpiar filtros
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row) => {
                    const fechaFmt = formatDbDate(row.header.Fecha_Creacion);
                    const horaFmt = formatDbTime(row.header.Fecha_Creacion);

                    return (
                      <tr
                        key={row.key}
                        onClick={() => setSelectedAjuste({ header: row.header, detalle: row.det })}
                        className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                      >
                        {/* Fecha */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="!font-mono text-xs font-semibold text-slate-800">{fechaFmt}</div>
                          <div className="!font-mono text-[11px] text-slate-400 mt-0.5">{horaFmt}</div>
                        </td>

                        {/* Movimiento */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${row.movMeta.pillClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${row.movMeta.dotClass}`} aria-hidden="true" />
                            <span>{row.movMeta.label}</span>
                            <span className="!font-mono opacity-80">· {row.movMeta.code}</span>
                          </span>
                        </td>

                        {/* Almacén único (sin redundancia Origen -> Destino) */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="!font-mono text-xs font-semibold text-slate-900">
                            {row.almacen || '—'}
                          </div>
                          {row.almacenNombre && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[135px]" title={row.almacenNombre}>
                              {row.almacenNombre}
                            </div>
                          )}
                        </td>

                        {/* Material */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="!font-mono text-[13px] font-semibold text-slate-900">
                            {row.det.Codigo_Material}
                          </span>
                        </td>

                        {/* Lote SAP */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="!font-mono text-xs font-medium text-slate-700 bg-slate-100/90 border border-slate-200/80 px-2 py-0.5 rounded-md uppercase">
                            {row.det.Lote_SAP || 'Sin lote'}
                          </span>
                        </td>

                        {/* Tipo stock */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${row.stockMeta.pillClass}`}
                          >
                            {row.stockMeta.label}
                          </span>
                        </td>

                        {/* Diferencia */}
                        <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums">
                          <span
                            className={`!font-mono text-[13px] font-bold ${
                              row.signedQty < 0 ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            {row.signedQty > 0 ? `+${formatUnits(row.signedQty)}` : `−${formatUnits(Math.abs(row.signedQty))}`}
                          </span>
                          <span className="ml-1 text-[11px] font-medium text-slate-400">UN</span>
                        </td>

                        {/* Doc SAP */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.header.Documento_SAP_Ref ? (
                            <span className="!font-mono text-xs font-semibold text-blue-700 bg-blue-50/90 border border-blue-200/80 px-2 py-0.5 rounded-md">
                              {row.header.Documento_SAP_Ref}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Pendiente</span>
                          )}
                        </td>

                        {/* Estado SAP */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${row.sapMeta.pillClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${row.sapMeta.dotClass}`} aria-hidden="true" />
                            {row.sapMeta.label}
                          </span>
                        </td>

                        {/* Acción */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAjuste({ header: row.header, detalle: row.det });
                            }}
                            aria-label={`Ver detalle del conteo ${row.header.Nro_Ajuste}`}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs font-semibold text-slate-700 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Ver</span>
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
          {filteredRows.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-200/90 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="tabular-nums">
                Mostrando <strong className="text-slate-900">{rangeStart}–{rangeEnd}</strong> de{' '}
                <strong className="text-slate-900">{filteredRows.length}</strong>{' '}
                {filteredRows.length === 1 ? 'conteo' : 'conteos'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Anterior</span>
                </button>
                <span className="px-2 text-xs font-medium text-slate-600 tabular-nums">
                  Página <strong className="text-slate-900">{currentPage}</strong> de{' '}
                  <strong className="text-slate-900">{totalPages}</strong>
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Siguiente</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {selectedAjuste && (
        <MovementDetailModal
          header={selectedAjuste.header}
          detalle={selectedAjuste.detalle}
          onClose={() => setSelectedAjuste(null)}
        />
      )}
    </>
  );
};

export default InventoryCounts;

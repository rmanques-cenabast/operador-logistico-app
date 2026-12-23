import React from 'react';
import { ChevronLeft, ChevronRight, ArrowRight, Eye, Boxes, RotateCcw } from 'lucide-react';
import { AdjustmentHeader, AdjustmentDetail } from '../../hooks/useInventoryData';
import { MovementDetailModal } from './MovementDetailModal';
import { getWarehouseInfo, getWarehouseLinea } from '../../constants/warehouses';
import { formatDbDate, formatDbTime } from '../../utils/dateFormat';

export const getMovimientoTypeBadge = (mov: string, origen?: string, destino?: string) => {
  if (mov === '311' || (origen && destino && origen !== destino)) {
    return {
      label: '(311)',
      title: 'Traspaso entre almacenes (311)',
      cls: 'bg-sky-50 text-sky-700 border-sky-200'
    };
  }
  if (mov === '321') {
    return {
      label: '(321)',
      title: 'Liberación de control de calidad a libre utilización (321)',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (mov === '344') {
    return {
      label: '(344)',
      title: 'Bloqueo de stock desde libre utilización (344)',
      cls: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  if (mov === '343') {
    return {
      label: '(343)',
      title: 'Desbloqueo de stock a libre utilización (343)',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (mov === '309') {
    return {
      label: '(309)',
      title: 'Conversión de material (309)',
      cls: 'bg-violet-50 text-violet-700 border-violet-200'
    };
  }
  if (mov === '555' || mov === '556') {
    return {
      label: '(555)',
      title: 'Merma / Desguace (555)',
      cls: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  if (mov === '711' || mov === '717') {
    return {
      label: '(711)',
      title: 'Faltante de conteo cíclico (711/717)',
      cls: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  if (mov === '712' || mov === '718') {
    return {
      label: '(712)',
      title: 'Sobrante de conteo cíclico (712/718)',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (mov === '331' || mov === '333') {
    return {
      label: '(331)',
      title: 'Muestreo ISP / Control de calidad (331)',
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200'
    };
  }
  if (mov === '511') {
    return {
      label: '(511)',
      title: 'Entrada especial sin OC (511)',
      cls: 'bg-teal-50 text-teal-700 border-teal-200'
    };
  }
  return {
    label: `MOV ${mov}`,
    title: `Movimiento SAP ${mov}`,
    cls: 'bg-slate-100 text-slate-700 border-slate-200'
  };
};

export const renderStockBadge = (tipoStockRaw: string) => {
  const tipoStock = String(tipoStockRaw || '').trim().toUpperCase();
  if (!tipoStock || tipoStock === 'UNDEFINED' || tipoStock === 'NULL') {
    return <span className="text-slate-300 text-xs">—</span>;
  }

  if (tipoStock === 'BLOQUEADO') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 whitespace-nowrap">
        BLOQUEADO
      </span>
    );
  }
  if (tipoStock === 'CALIDAD') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 whitespace-nowrap">
        C.CALIDAD
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
      L.UTILIZACION
    </span>
  );
};

const getSapStatusBadge = (estadoRaw?: string) => {
  const estadoUpper = String(estadoRaw || '').trim().toUpperCase();
  if (estadoUpper === 'PROCESADO' || estadoUpper === 'PROCESADO_SAP' || estadoUpper === 'EXITOSO' || estadoUpper === 'COMPLETADO' || estadoUpper === 'SINCRONIZADO') {
    return {
      label: 'Sincronizado',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500'
    };
  }
  if (estadoUpper === 'RECHAZADO') {
    return {
      label: 'Supervisión',
      pillClass: 'bg-orange-50 text-orange-700 border-orange-200',
      dotClass: 'bg-orange-500'
    };
  }
  if (estadoUpper.includes('ERROR') || estadoUpper.includes('FALLO')) {
    return {
      label: 'Fallo SAP',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500'
    };
  }
  return {
    label: 'Pendiente',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500'
  };
};

interface InventoryTableProps {
  loading: boolean;
  filteredAdjustments: AdjustmentHeader[];
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  itemsPerPage: number;
  selectedAjuste: { header: AdjustmentHeader; detalle: AdjustmentDetail } | null;
  setSelectedAjuste: React.Dispatch<React.SetStateAction<{ header: AdjustmentHeader; detalle: AdjustmentDetail } | null>>;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export const InventoryTable: React.FC<InventoryTableProps> = ({
  loading,
  filteredAdjustments,
  currentPage,
  setCurrentPage,
  itemsPerPage,
  selectedAjuste,
  setSelectedAjuste,
  hasActiveFilters = false,
  onClearFilters
}) => {
  const flattenedRows = React.useMemo(() => {
    return filteredAdjustments.flatMap((header) =>
      header.detalles.map((det, index) => ({ header, det, index }))
    );
  }, [filteredAdjustments]);

  const totalPages = Math.max(1, Math.ceil(flattenedRows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const visibleRows = React.useMemo(
    () => flattenedRows.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage),
    [flattenedRows, safePage, itemsPerPage]
  );

  const rangeStart = flattenedRows.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min(safePage * itemsPerPage, flattenedRows.length);

  return (
    <>
      <section
        aria-label="Tabla de ajustes y movimientos de inventario"
        className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col w-full"
      >
        <div className="overflow-x-auto">
          <table className="inv-table text-[13px]">
            <thead>
              <tr>
                <th className="py-3 px-3.5 text-left">Fecha</th>
                <th className="py-3 px-2.5 text-center">Línea</th>
                <th className="py-3 px-2.5 text-center">Operación SAP</th>
                <th className="py-3 px-2.5 text-center">Estado SAP</th>
                <th className="py-3 px-2.5 text-center">Ref. SAP</th>
                <th className="py-3 px-3 text-left">C. Material</th>
                <th className="py-3 px-3 text-left">Lote SAP</th>
                <th className="py-3 px-2.5 text-center">Origen</th>
                <th className="py-3 px-2.5 text-center">Destino</th>
                <th className="py-3 px-2.5 text-center">Stock origen</th>
                <th className="py-3 px-2.5 text-center">Stock destino</th>
                <th className="py-3 px-3 text-right">Cantidad</th>
                <th className="py-3 px-3 text-center">Acción</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, rIdx) => (
                  <tr key={rIdx} aria-hidden="true">
                    {Array.from({ length: 13 }).map((__, cIdx) => (
                      <td key={cIdx} className="py-3.5 px-2.5">
                        <div
                          className={`inv-skeleton h-3.5 ${
                            cIdx === 0 || cIdx === 5 || cIdx === 6
                              ? 'w-24'
                              : cIdx === 3 || cIdx === 9 || cIdx === 10
                              ? 'w-20 mx-auto'
                              : cIdx === 11
                              ? 'w-14 ml-auto'
                              : 'w-12 mx-auto'
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              ) : flattenedRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-14 px-6 text-center whitespace-normal">
                    <div className="max-w-sm mx-auto">
                      <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3">
                        <Boxes size={20} aria-hidden="true" />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        No se encontraron movimientos en esta vista
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {hasActiveFilters
                          ? 'Prueba ajustando el buscador o limpiando los filtros seleccionados.'
                          : 'Cuando el Operador Logístico registre ajustes o traspasos, aparecerán aquí.'}
                      </p>
                      {hasActiveFilters && onClearFilters && (
                        <button
                          type="button"
                          onClick={onClearFilters}
                          className="inv-focus mt-3.5 inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          Limpiar filtros
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ header, det, index: j }) => {
                  const rowKey = `${header.ID}-${det.ID ?? j}`;
                  const estadoSapBadge = getSapStatusBadge(header.Estado_SAP);
                  const movBadge = getMovimientoTypeBadge(det.Tipo_Movimiento, det.Almacen_Origen, det.Almacen_Destino);

                  const fechaFmt = formatDbDate(header.Fecha_Creacion);
                  const horaFmt = formatDbTime(header.Fecha_Creacion);

                  const esEgreso = ['711', '717', '551', '553', '555', '331', '333'].includes(det.Tipo_Movimiento);
                  const cantidadReal = esEgreso ? -Math.abs(det.Cantidad) : det.Cantidad;

                  const lineaOrigen = getWarehouseLinea(det.Almacen_Origen);
                  const lineaDestino = getWarehouseLinea(det.Almacen_Destino);
                  const lineaNegocioRow =
                    lineaOrigen ||
                    lineaDestino ||
                    (header.Linea_Negocio === 'FP' || header.Linea_Negocio === 'INT' ? header.Linea_Negocio : null);

                  const infoOrigen = getWarehouseInfo(det.Almacen_Origen);
                  const infoDestino = getWarehouseInfo(det.Almacen_Destino);

                  const stockOrigenVal = (det as any).StockOrigen || (det as any).stockorigen || null;
                  const stockDestinoVal =
                    (det as any).StockDestino ||
                    (det as any).stockdestino ||
                    (det.Tipo_Movimiento === '311' ? 'LIBRE' : null);

                  return (
                    <tr
                      key={rowKey}
                      onClick={() => setSelectedAjuste({ header, detalle: det })}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                    >
                      {/* 1. FECHA */}
                      <td className="py-3 px-3.5 text-left">
                        <div className="inv-mono text-xs font-semibold text-slate-800 leading-tight">
                          {fechaFmt}
                        </div>
                        {horaFmt && (
                          <div className="inv-mono text-[11px] text-slate-400 mt-0.5 leading-tight">
                            {horaFmt}
                          </div>
                        )}
                      </td>

                      {/* 2. LÍNEA */}
                      <td className="py-3 px-2.5 text-center">
                        {lineaNegocioRow === 'INT' ? (
                          <span
                            className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase inv-mono bg-emerald-50 text-emerald-700 border border-emerald-200"
                            title="Intermediación (Línea 22 - Almacenes 6001 a 6015)"
                          >
                            INT
                          </span>
                        ) : lineaNegocioRow === 'FP' ? (
                          <span
                            className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase inv-mono bg-blue-50 text-blue-700 border border-blue-200"
                            title="Farmacias Privadas (Línea 54 - Almacenes 6101 a 6115)"
                          >
                            FP
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300 inv-mono">—</span>
                        )}
                      </td>

                      {/* 3. OPERACIÓN SAP */}
                      <td className="py-3 px-2.5 text-center">
                        <span
                          title={movBadge.title}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold inv-mono border ${movBadge.cls}`}
                        >
                          {movBadge.label}
                        </span>
                      </td>

                      {/* 4. ESTADO SAP */}
                      <td className="py-3 px-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${estadoSapBadge.pillClass}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${estadoSapBadge.dotClass}`}
                            aria-hidden="true"
                          />
                          {estadoSapBadge.label}
                        </span>
                      </td>

                      {/* 5. REF. SAP */}
                      <td className="py-3 px-2.5 text-center">
                        {header.Documento_SAP_Ref ? (
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 inv-mono font-semibold text-[11px]">
                            {header.Documento_SAP_Ref}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Pendiente</span>
                        )}
                      </td>

                      {/* 6. C. MATERIAL */}
                      <td className="py-3 px-3 text-left inv-mono font-semibold text-slate-900 text-xs">
                        {det.Codigo_Material}
                      </td>

                      {/* 7. LOTE SAP */}
                      <td className="py-3 px-3 text-left">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 inv-mono font-medium text-slate-700 text-xs uppercase">
                          {det.Lote_SAP || 'N/A'}
                        </span>
                      </td>

                      {/* 8. ORIGEN */}
                      <td className="py-3 px-2.5 text-center relative">
                        {det.Almacen_Origen ? (
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md border inv-mono text-[11px] font-semibold ${
                              infoOrigen?.linea === 'INT'
                                ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200'
                                : infoOrigen?.linea === 'FP'
                                ? 'bg-sky-50/80 text-sky-800 border-sky-200'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                            title={infoOrigen?.description || `Almacén ${det.Almacen_Origen}`}
                          >
                            {det.Almacen_Origen}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                        {det.Almacen_Origen && det.Almacen_Destino && (
                          <ArrowRight
                            size={12}
                            aria-hidden="true"
                            className="text-slate-400 pointer-events-none"
                            style={{
                              position: 'absolute',
                              right: '-6px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              zIndex: 5
                            }}
                          />
                        )}
                      </td>

                      {/* 9. DESTINO */}
                      <td className="py-3 px-2.5 text-center">
                        {det.Almacen_Destino ? (
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md border inv-mono text-[11px] font-semibold ${
                              infoDestino?.linea === 'INT'
                                ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200'
                                : infoDestino?.linea === 'FP'
                                ? 'bg-sky-50/80 text-sky-800 border-sky-200'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                            title={infoDestino?.description || `Almacén ${det.Almacen_Destino}`}
                          >
                            {det.Almacen_Destino}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>

                      {/* 10. STOCK ORIGEN */}
                      <td className="py-3 px-2.5 text-center relative">
                        {renderStockBadge(stockOrigenVal)}
                        {stockOrigenVal && stockDestinoVal && (
                          <ArrowRight
                            size={12}
                            aria-hidden="true"
                            className="text-slate-400 pointer-events-none"
                            style={{
                              position: 'absolute',
                              right: '-6px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              zIndex: 5
                            }}
                          />
                        )}
                      </td>

                      {/* 11. STOCK DESTINO */}
                      <td className="py-3 px-2.5 text-center">
                        {renderStockBadge(stockDestinoVal)}
                      </td>

                      {/* 12. CANTIDAD */}
                      <td className="py-3 px-3 text-right inv-num">
                        <span
                          className={`inv-mono text-xs font-bold ${
                            cantidadReal < 0 ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {cantidadReal < 0
                            ? `−${Math.abs(cantidadReal).toLocaleString('es-CL')}`
                            : Number(cantidadReal).toLocaleString('es-CL')}
                        </span>
                        <span className="ml-1 text-[11px] font-medium text-slate-400">UN</span>
                      </td>

                      {/* 13. ACCIÓN */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAjuste({ header, detalle: det });
                          }}
                          aria-label={`Ver detalle del movimiento ${header.Nro_Ajuste}`}
                          title="Ver detalle de movimiento"
                          className="inv-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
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

        {/* Paginación limpia alineada con Salidas y Conteo Cíclico */}
        <div className="flex flex-col sm:flex-row justify-between items-center px-4 py-3 border-t border-slate-200 bg-slate-50/70 gap-3 text-xs text-slate-600">
          <div className="inv-num">
            Mostrando <strong className="text-slate-900">{rangeStart}–{rangeEnd}</strong> de{' '}
            <strong className="text-slate-900">{flattenedRows.length.toLocaleString('es-CL')}</strong>{' '}
            {flattenedRows.length === 1 ? 'movimiento' : 'movimientos'}
          </div>
          <div className="flex items-center gap-2 inv-num">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1 || loading}
              aria-label="Página anterior"
              className="inv-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              Anterior
            </button>
            <span className="px-2 text-slate-600">
              Página <strong className="text-slate-900">{safePage}</strong> de{' '}
              <strong className="text-slate-900">{totalPages}</strong>
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages || loading}
              aria-label="Página siguiente"
              className="inv-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Siguiente
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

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

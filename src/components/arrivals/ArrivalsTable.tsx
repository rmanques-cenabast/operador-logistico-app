import React from 'react';
import { Eye, RefreshCw, ChevronLeft, ChevronRight, PackageCheck, RotateCcw } from 'lucide-react';
import { ArrivalOrder } from './ArrivalDetailModal';

interface ArrivalsTableProps {
  orders: ArrivalOrder[];
  isLoading?: boolean;
  onOpenDetail: (rowId: string) => void;
  onReprocesar?: (idRecepcion: number) => Promise<{ success: boolean; message: string }>;
  reprocessingId?: number | null;
  currentPage: number;
  onPageChange: (page: number) => void;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

const getReceptionStatusBadge = (status: string) => {
  if (status === 'COMPLETA') {
    return {
      pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      label: 'Completa'
    };
  }
  if (status === 'PARCIAL') {
    return {
      pill: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
      label: 'Parcial'
    };
  }
  return {
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
    label: status
  };
};

const getSapStatusBadge = (sapStatus?: string) => {
  if (sapStatus === 'SINCRONIZADO') {
    return {
      pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      label: 'Sincronizado'
    };
  }
  if (sapStatus === 'SINC. FALLIDA') {
    return {
      pill: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      label: 'Sinc. Fallida'
    };
  }
  if (sapStatus === 'ESP. LIBERACIÓN') {
    return {
      pill: 'bg-blue-50 text-blue-700 border-blue-200',
      dot: 'bg-blue-500',
      label: 'Esp. Liberación'
    };
  }
  return {
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    label: sapStatus === 'SINC. PENDIENTE' ? 'Sinc. Pendiente' : sapStatus || 'Pendiente'
  };
};

export const ArrivalsTable: React.FC<ArrivalsTableProps> = ({
  orders,
  isLoading = false,
  onOpenDetail,
  onReprocesar,
  reprocessingId = null,
  currentPage,
  onPageChange,
  totalPages = 1,
  totalItems,
  pageSize = 25,
  hasActiveFilters = false,
  onClearFilters
}) => {
  const currentOrders = orders;
  const totalCount = totalItems ?? orders.length;
  const safeTotalPages = Math.max(1, totalPages);
  const rangeStart = currentOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = currentOrders.length === 0 ? 0 : rangeStart + currentOrders.length - 1;

  return (
    <section
      aria-label="Tabla de recepciones de mercancía"
      className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col w-full"
    >
      <div className="overflow-x-auto">
        <table className="inb-table text-[13px]">
          <thead>
            <tr>
              <th className="py-3 px-4 text-left">N° Recepción</th>
              <th className="py-3 px-3 text-left">RUT Prov.</th>
              <th className="py-3 px-3 text-left">P. Compra</th>
              <th className="py-3 px-3 text-center">N° Factura</th>
              <th className="py-3 px-3 text-center">Anexo SAP</th>
              <th className="py-3 px-3 text-left">Material</th>
              <th className="py-3 px-3 text-left">Lote Recibido</th>
              <th className="py-3 px-3 text-right">Cant. Recibida</th>
              <th className="py-3 px-3 text-center">Doc. Material SAP</th>
              <th className="py-3 px-3 text-center">Estado Recepción</th>
              <th className="py-3 px-3 text-center">Sinc. SAP</th>
              <th className="py-3 px-4 text-center">Acción</th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, rIdx) => (
                <tr key={rIdx} aria-hidden="true">
                  {Array.from({ length: 12 }).map((__, cIdx) => (
                    <td key={cIdx} className="py-3.5 px-3">
                      <div
                        className={`inb-skeleton h-3.5 ${
                          cIdx === 4
                            ? 'w-12 mx-auto'
                            : cIdx === 7
                            ? 'w-14 ml-auto'
                            : cIdx === 3 || cIdx === 8 || cIdx === 9 || cIdx === 10 || cIdx === 11
                            ? 'w-20 mx-auto'
                            : 'w-24'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : currentOrders.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-14 px-6 text-center whitespace-normal">
                  <div className="max-w-sm mx-auto">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3">
                      <PackageCheck size={20} aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      No se encontraron recepciones confirmadas
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {hasActiveFilters
                        ? 'Prueba ajustando el buscador o limpiando los filtros seleccionados.'
                        : 'Las recepciones informadas por el operador aparecerán aquí automáticamente.'}
                    </p>
                    {hasActiveFilters && onClearFilters && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="inb-focus mt-3.5 inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentOrders.map((order, idx) => {
                const recCode = order.idRecepcion
                  ? `REC-${order.idRecepcion}`
                  : order.id
                  ? order.id.replace('PRE-', 'REC-')
                  : 'REC';
                const statusBadge = getReceptionStatusBadge(order.status);
                const sapBadge = getSapStatusBadge(order.sapStatus);
                const hasAnexoSap = order.estadoFacturaSAP === 'PROCESADO_SAP';
                const canReprocesar =
                  Boolean(onReprocesar) &&
                  Boolean(order.idRecepcion) &&
                  !order.documentoSAP &&
                  (order.sapStatus === 'SINC. FALLIDA' || order.sapStatus === 'SINC. PENDIENTE');

                return (
                  <tr
                    key={`${order.rowId}-${idx}`}
                    onClick={() => onOpenDetail(order.rowId)}
                    className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                  >
                    {/* 1. N° Recepción */}
                    <td className="py-3 px-4 inb-mono font-semibold text-slate-900 text-xs">
                      {recCode}
                    </td>

                    {/* 2. RUT Prov. */}
                    <td
                      className="py-3 px-3 inb-mono text-slate-600 text-xs truncate max-w-[140px]"
                      title={order.provider}
                    >
                      {order.provider}
                    </td>

                    {/* 3. P. Compra */}
                    <td className="py-3 px-3">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 inb-mono font-semibold text-[11px]">
                        {order.poNumber}
                      </span>
                    </td>

                    {/* 4. N° Factura */}
                    <td className="py-3 px-3 text-center">
                      {order.numeroFactura && order.numeroFactura !== '-' ? (
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/80 inb-mono font-semibold text-[11px]">
                          {order.numeroFactura}
                        </span>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* 5. Anexo SAP */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          hasAnexoSap
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            hasAnexoSap ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {hasAnexoSap ? 'Sí' : 'No'}
                      </span>
                    </td>

                    {/* 6. Material */}
                    <td className="py-3 px-3 inb-mono font-semibold text-slate-900 text-xs">
                      {order.productCode}
                    </td>

                    {/* 7. Lote Recibido */}
                    <td className="py-3 px-3">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 inb-mono font-medium text-slate-700 text-xs uppercase">
                        {order.batch || '—'}
                      </span>
                    </td>

                    {/* 8. Cant. Recibida */}
                    <td className="py-3 px-3 text-right inb-mono font-semibold text-slate-900 text-xs">
                      {order.receivedQty.toLocaleString('es-CL')}
                    </td>

                    {/* 9. Doc. Material SAP */}
                    <td className="py-3 px-3 text-center">
                      {order.documentoSAP ? (
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 inb-mono font-semibold text-[11px]">
                          {order.documentoSAP}
                        </span>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* 10. Estado Recepción */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge.pill}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusBadge.dot}`}
                          aria-hidden="true"
                        />
                        {statusBadge.label}
                      </span>
                    </td>

                    {/* 11. Sinc. SAP */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${sapBadge.pill}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${sapBadge.dot}`}
                          aria-hidden="true"
                        />
                        {sapBadge.label}
                      </span>
                    </td>

                    {/* 12. Acción */}
                    <td className="py-3 px-4 text-center">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetail(order.rowId);
                          }}
                          aria-label={`Ver detalle y documentos de ${recCode}`}
                          title="Ver detalle y documentos"
                          className="inb-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Ver</span>
                        </button>
                        {canReprocesar && onReprocesar && order.idRecepcion && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onReprocesar(order.idRecepcion!);
                            }}
                            disabled={reprocessingId !== null}
                            aria-label={
                              order.sapStatus === 'SINC. FALLIDA'
                                ? `Reprocesar envío a SAP de ${recCode}`
                                : `Ejecutar envío a SAP de ${recCode}`
                            }
                            title={
                              order.sapStatus === 'SINC. FALLIDA'
                                ? 'Reprocesar envío a SAP'
                                : 'Ejecutar envío a SAP ahora'
                            }
                            className="inb-focus inline-flex items-center justify-center w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <RefreshCw
                              size={13}
                              aria-hidden="true"
                              className={reprocessingId === order.idRecepcion ? 'animate-spin' : ''}
                            />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación limpia */}
      <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/70 gap-3 text-xs text-slate-600">
        <div className="inb-num">
          Mostrando <strong className="text-slate-900">{rangeStart}–{rangeEnd}</strong> de{' '}
          <strong className="text-slate-900">{totalCount.toLocaleString('es-CL')}</strong>{' '}
          {totalCount === 1 ? 'registro' : 'registros'}
        </div>
        <div className="flex items-center gap-2 inb-num">
          <button
            type="button"
            disabled={currentPage <= 1 || isLoading}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Página anterior"
            className="inb-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            Anterior
          </button>
          <span className="px-2 text-slate-600">
            Página <strong className="text-slate-900">{currentPage}</strong> de{' '}
            <strong className="text-slate-900">{safeTotalPages}</strong>
          </span>
          <button
            type="button"
            disabled={currentPage >= safeTotalPages || isLoading}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Página siguiente"
            className="inb-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Siguiente
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};

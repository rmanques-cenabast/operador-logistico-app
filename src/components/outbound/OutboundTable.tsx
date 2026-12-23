import React from 'react';
import {
  Eye,
  Truck,
  Clock,
  CheckCircle2,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { OutboundDelivery } from '../../services/outbound.service';

interface OutboundTableProps {
  deliveries: OutboundDelivery[];
  loading: boolean;
  isDispatchedView?: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onSelectDelivery: (delivery: OutboundDelivery) => void;
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  itemsPerPage?: number;
  onPageChange?: (page: number) => void;
  onItemsPerPageChange?: (limit: number) => void;
}

export const OutboundTable: React.FC<OutboundTableProps> = ({
  deliveries,
  loading,
  isDispatchedView = false,
  hasActiveFilters = false,
  onClearFilters,
  onSelectDelivery,
  currentPage = 1,
  totalPages = 1,
  totalItems = deliveries.length,
  itemsPerPage = 15,
  onPageChange,
  onItemsPerPageChange
}) => {
  const todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();

  const parseDateIso = (dateStr: string | null): string | null => {
    if (!dateStr) return null;
    const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : null;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
    const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    const parts = cleanDate.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      return `${day}-${month}-${year}`;
    }
    const d = new Date(dateStr);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}-${month}-${year}`;
  };

  const formatDateTimeParts = (dateStr: string | null): { date: string; time: string | null } | null => {
    if (!dateStr) return null;
    const normalized = dateStr.trim().replace('T', ' ');
    const [datePart, timePart] = normalized.split(' ');
    const date = formatDate(datePart);
    if (!date || date === '—') return null;
    const timeMatch = timePart?.match(/^(\d{2}:\d{2})/);
    return { date, time: timeMatch ? timeMatch[1] : null };
  };

  const renderStatusBadge = (estado: string) => {
    switch (estado) {
      case 'PENDIENTE_PICKING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            <Clock size={11} aria-hidden="true" className="shrink-0" />
            Pendiente picking
          </span>
        );
      case 'EN_PICKING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200 whitespace-nowrap">
            <PackageCheck size={11} aria-hidden="true" className="shrink-0" />
            En picking
          </span>
        );
      case 'PICKING_CONFIRMADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200 whitespace-nowrap">
            <CheckCircle2 size={11} aria-hidden="true" className="shrink-0" />
            Picking confirmado
          </span>
        );
      case 'DESPACHADO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
            <Truck size={11} aria-hidden="true" className="shrink-0" />
            Despachado
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
            {estado}
          </span>
        );
    }
  };

  return (
    <section className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="out-table text-[13px]">
          <thead>
            <tr>
              <th className="py-3 px-3 text-left">Entrega SAP</th>
              <th className="py-3 px-2.5 text-center">Fecha picking</th>
              <th className="py-3 px-2.5 text-left">Doc</th>
              <th className="py-3 px-2.5 text-left">Solicitante</th>
              <th className="py-3 px-2.5 text-left">Destinatario</th>
              <th className="py-3 px-3 text-left">Razón social</th>
              <th className="py-3 px-3 text-left">Dirección destino</th>
              <th className="py-3 px-2.5 text-center">Compromiso</th>
              <th className="py-3 px-2 text-center">Líneas</th>
              <th className="py-3 px-2.5 text-center">Picking</th>
              <th className="py-3 px-2.5 text-left">Estado</th>
              <th className="py-3 px-2 text-center">SM</th>
              <th className="py-3 px-2.5 text-center">Doc SAP</th>
              <th className="py-3 px-3 text-center">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, rIdx) => (
                <tr key={rIdx} aria-hidden="true">
                  {Array.from({ length: 14 }).map((__, cIdx) => (
                    <td key={cIdx} className="py-3.5 px-2.5">
                      <div
                        className={`out-skeleton h-3.5 ${
                          cIdx === 5 || cIdx === 6 ? 'w-32' : cIdx === 10 ? 'w-24' : 'w-14 mx-auto'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : deliveries.length === 0 ? (
              <tr>
                <td colSpan={14} className="py-12 px-6 text-center">
                  <div className="max-w-sm mx-auto">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3">
                      <Truck size={18} aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {isDispatchedView
                        ? 'No se encontraron despachos realizados'
                        : 'No se encontraron entregas activas'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {hasActiveFilters
                        ? 'Prueba ajustando el buscador o los filtros seleccionados.'
                        : 'Sincroniza desde SAP o revisa más tarde cuando existan nuevas entregas.'}
                    </p>
                    {hasActiveFilters && onClearFilters && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="out-focus mt-3 inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              deliveries.map((delivery) => {
                const totalReq = delivery.TotalCantidadSolicitada || 1;
                const totalPick = delivery.TotalCantidadPickeada || 0;
                const percent = Math.min(100, Math.round((totalPick / totalReq) * 100));
                const entregaNum =
                  delivery.Numero_Entrega_SAP ||
                  (delivery as any).entregaSalidaSap ||
                  (delivery as any).entregaSap;
                const docNum =
                  delivery.Doc_Modelo && !delivery.Doc_Modelo.startsWith('PED-')
                    ? delivery.Doc_Modelo
                    : delivery.Pedido_Venta_SAP && !delivery.Pedido_Venta_SAP.startsWith('PED-')
                    ? delivery.Pedido_Venta_SAP
                    : '—';
                const compromisoIso = parseDateIso(delivery.Fecha_Compromiso);
                const isOverdue =
                  !isDispatchedView &&
                  delivery.Estado !== 'DESPACHADO' &&
                  Boolean(compromisoIso && compromisoIso < todayIso);
                const fullAddress = delivery.Direccion_Destino
                  ? `${delivery.Direccion_Destino}${delivery.Comuna ? `, ${delivery.Comuna}` : ''}`
                  : '—';
                const smCode =
                  delivery.SM ||
                  (delivery.Estado === 'DESPACHADO'
                    ? 'C'
                    : delivery.Estado === 'EN_PICKING' || delivery.Estado === 'PICKING_CONFIRMADO'
                    ? 'B'
                    : 'A');

                return (
                  <tr
                    key={delivery.IdEntrega || (delivery as any).idEntrega || entregaNum}
                    onClick={() => onSelectDelivery(delivery)}
                    className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                  >
                    {/* Entrega SAP */}
                    <td className="py-3 px-3 out-mono font-semibold text-blue-700 text-xs whitespace-nowrap">
                      {entregaNum}
                    </td>

                    {/* Fecha picking */}
                    <td
                      className="py-3 px-2.5 text-center whitespace-nowrap"
                      title={delivery.Fecha_Picking ? `Picking registrado: ${delivery.Fecha_Picking}` : 'Sin picking registrado'}
                    >
                      {(() => {
                        const pickingDt = formatDateTimeParts(delivery.Fecha_Picking);
                        if (!pickingDt) {
                          return <span className="text-slate-300 text-xs">—</span>;
                        }
                        return (
                          <div className="inline-flex flex-col items-center leading-tight">
                            <span className="out-mono text-xs font-semibold text-slate-800">
                              {pickingDt.date}
                            </span>
                            {pickingDt.time && (
                              <span className="out-mono text-[11px] text-slate-400 mt-0.5">
                                {pickingDt.time}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* Doc */}
                    <td className="py-3 px-2.5 out-mono text-slate-600 text-xs whitespace-nowrap">
                      {docNum}
                    </td>

                    {/* Solicitante (limpio sin recuadro extra) */}
                    <td
                      className="py-3 px-2.5 out-mono text-slate-700 text-xs whitespace-nowrap"
                      title={delivery.Solicitante ? `Solicitante SAP (KUNAG): ${delivery.Solicitante}` : undefined}
                    >
                      {delivery.Solicitante || <span className="text-slate-300">—</span>}
                    </td>

                    {/* Destinatario (código KUNNR limpio) */}
                    <td
                      className="py-3 px-2.5 out-mono font-medium text-sky-700 text-xs whitespace-nowrap"
                      title={
                        delivery.Codigo_Destinatario
                          ? `Código destinatario (KUNNR): ${delivery.Codigo_Destinatario}`
                          : undefined
                      }
                    >
                      {delivery.Codigo_Destinatario || <span className="text-slate-300">—</span>}
                    </td>

                    {/* Razón social */}
                    <td className="py-3 px-3 max-w-[220px]">
                      <div
                        className="font-semibold text-slate-900 truncate text-xs"
                        title={delivery.Destinatario}
                      >
                        {delivery.Destinatario}
                      </div>
                    </td>

                    {/* Dirección destino */}
                    <td className="py-3 px-3 max-w-[240px]">
                      <div className="text-xs text-slate-500 truncate" title={fullAddress}>
                        {fullAddress}
                      </div>
                    </td>

                    {/* Fecha compromiso (alerta visual si vencida) */}
                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      <span
                        className={`out-num text-xs ${
                          isOverdue ? 'text-rose-700 font-semibold' : 'text-slate-600'
                        }`}
                        title={isOverdue ? 'Fecha de compromiso vencida' : undefined}
                      >
                        {formatDate(delivery.Fecha_Compromiso)}
                      </span>
                    </td>

                    {/* Líneas */}
                    <td className="py-3 px-2 text-center out-num font-semibold text-slate-700 text-xs whitespace-nowrap">
                      {delivery.TotalItems}
                    </td>

                    {/* Picking con barra de progreso */}
                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center gap-1 min-w-[78px]">
                        <span
                          className={`out-num text-[11px] font-semibold ${
                            percent === 100
                              ? 'text-emerald-700'
                              : percent > 0
                              ? 'text-sky-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {totalPick}/{totalReq}{' '}
                          <span className="font-normal opacity-75">({percent}%)</span>
                        </span>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              percent === 100
                                ? 'bg-emerald-500'
                                : percent > 0
                                ? 'bg-sky-500'
                                : 'bg-slate-200'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Estado operativo */}
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      {renderStatusBadge(delivery.Estado)}
                    </td>

                    {/* SM SAP */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md out-mono font-bold text-[11px] border ${
                          smCode === 'C'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : smCode === 'B'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                        title={`Estatus Salida de Mercancías SAP (WBSTK): ${
                          smCode === 'C'
                            ? 'C - Salida contabilizada (PGI 601)'
                            : smCode === 'B'
                            ? 'B - Tratado parcialmente'
                            : 'A - Pendiente picking'
                        }`}
                      >
                        {smCode}
                      </span>
                    </td>

                    {/* Doc SAP */}
                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      {delivery.Documento_SAP_PGI ? (
                        <span
                          className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] out-mono font-semibold"
                          title={`Documento de Material SAP (PGI 601): ${delivery.Documento_SAP_PGI}`}
                        >
                          {delivery.Documento_SAP_PGI}
                        </span>
                      ) : delivery.Estado_SAP === 'ERROR' ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold cursor-help"
                          title={delivery.Observaciones || 'Error al contabilizar en SAP'}
                        >
                          <AlertCircle size={11} aria-hidden="true" />
                          Error SAP
                        </span>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Acción */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDelivery(delivery);
                        }}
                        aria-label={`Ver detalle de entrega ${entregaNum}`}
                        className="out-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                        title="Ver detalle y guía"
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

      {/* Paginación limpia */}
      <div className="flex flex-col sm:flex-row justify-between items-center px-4 py-3 border-t border-slate-200 bg-slate-50/70 gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3 out-num">
          <span>
            Mostrando{' '}
            <strong className="text-slate-900">
              {totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, totalItems)}
            </strong>{' '}
            de <strong className="text-slate-900">{totalItems.toLocaleString('es-CL')}</strong> entregas
          </span>

          <div className="flex items-center gap-1.5">
            <label htmlFor="outbound-page-size" className="text-slate-500">
              Por página
            </label>
            <select
              id="outbound-page-size"
              value={itemsPerPage}
              onChange={(e) => {
                const newLimit = Number(e.target.value);
                if (onItemsPerPageChange) onItemsPerPageChange(newLimit);
                if (onPageChange) onPageChange(1);
              }}
              className="h-7 bg-white border border-slate-200 rounded-md px-2 text-xs font-semibold text-slate-800 outline-none cursor-pointer focus:border-blue-600"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 out-num">
          <button
            type="button"
            onClick={() => onPageChange && onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1 || loading}
            aria-label="Página anterior"
            className="out-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            Anterior
          </button>

          <span className="px-2 text-slate-600">
            Página <strong className="text-slate-900">{currentPage}</strong> de{' '}
            <strong className="text-slate-900">{Math.max(1, totalPages)}</strong>
          </span>

          <button
            type="button"
            onClick={() => onPageChange && onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages || loading}
            aria-label="Página siguiente"
            className="out-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Siguiente
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};

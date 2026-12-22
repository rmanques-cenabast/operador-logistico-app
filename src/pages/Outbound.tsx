import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Truck, Clock, CheckCircle2, AlertTriangle, Boxes, CheckCircle, X } from 'lucide-react';
import { OutboundService, OutboundDelivery, OutboundMetrics } from '../services/outbound.service';
import { OutboundFilters } from '../components/outbound/OutboundFilters';
import { OutboundTable } from '../components/outbound/OutboundTable';
import { PickingDetailModal } from '../components/outbound/PickingDetailModal';
import { useAuth } from '../contexts/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import '../components/outbound/outbound.css';

export type OutboundView = 'en_curso' | 'despachados';

interface OutboundProps {
  activeView?: OutboundView;
}

const Outbound: React.FC<OutboundProps> = ({ activeView = 'en_curso' }) => {
  const navigate = useNavigate();
  const isDispatchedView = activeView === 'despachados';
  const { lineaNegocio, lineaNegocioLabel } = useAuth();
  const [deliveries, setDeliveries] = useState<OutboundDelivery[]>([]);
  const [metrics, setMetrics] = useState<OutboundMetrics>({
    PendientesPicking: 0,
    EnPicking: 0,
    PickingConfirmado: 0,
    DespachadosTotal: 0,
    Urgentes: 0
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncBanner, setSyncBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const debouncedSearch = useDebounce(searchTerm, 400);
  const [statusFilter, setStatusFilter] = useState<string>('TODOS');
  const [tipoDestinatarioFilter, setTipoDestinatarioFilter] = useState<string>('TODOS');
  const getDefaultDates = () => {
    const hoy = new Date();
    const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 4, hoy.getDate());
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { desde: fmt(desde), hasta: fmt(hoy) };
  };
  const defaultDates = getDefaultDates();
  const [fechaDesde, setFechaDesde] = useState<string>(defaultDates.desde);
  const [fechaHasta, setFechaHasta] = useState<string>(defaultDates.hasta);
  const [selectedDelivery, setSelectedDelivery] = useState<OutboundDelivery | null>(null);

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(15);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  useEffect(() => {
    setStatusFilter('TODOS');
    setCurrentPage(1);
    setSyncBanner(null);
  }, [activeView]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const effectiveStatus = isDispatchedView
        ? 'DESPACHADOS'
        : statusFilter === 'TODOS'
        ? 'EN_CURSO'
        : statusFilter;

      const [deliveriesRes, metricsRes] = await Promise.all([
        OutboundService.getDeliveries({
          status: effectiveStatus,
          search: debouncedSearch,
          canal: lineaNegocio,
          tipoDestinatario: tipoDestinatarioFilter,
          page: currentPage,
          limit: itemsPerPage
        }),
        OutboundService.getMetrics(lineaNegocio)
      ]);

      if (deliveriesRes.status === 'success' && Array.isArray(deliveriesRes.data)) {
        setDeliveries(deliveriesRes.data);
        const count =
          deliveriesRes.totalItems ?? (deliveriesRes.data[0]?.TotalRegistros ?? deliveriesRes.data.length);
        setTotalItems(count);
        setTotalPages(deliveriesRes.totalPages ?? Math.max(1, Math.ceil(count / itemsPerPage)));
      }
      if (metricsRes) {
        setMetrics(metricsRes);
      }
    } catch (err: any) {
      console.error('Error fetching outbound data:', err);
      setSyncBanner({
        type: 'error',
        message: err?.message || 'Error al cargar el listado de entregas de salida.'
      });
    } finally {
      setLoading(false);
    }
  }, [isDispatchedView, statusFilter, debouncedSearch, lineaNegocio, tipoDestinatarioFilter, currentPage, itemsPerPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSyncSap = async () => {
    setSyncing(true);
    setSyncBanner(null);
    try {
      const res = await OutboundService.syncFromSap(fechaDesde, fechaHasta, lineaNegocio);
      setSyncBanner({
        type: 'success',
        message: `Sincronización SAP (${lineaNegocioLabel}) exitosa: ${res.nuevas} entregas nuevas incorporadas y ${res.existentes} verificadas/actualizadas (período: ${res.fechaDesde} al ${res.fechaHasta}).`
      });
      await fetchData();
    } catch (err: any) {
      setSyncBanner({
        type: 'error',
        message: err.message || 'Error al conectar con la API de SAP para sincronizar entregas.'
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSelectStatusCard = (targetStatus: string) => {
    if (isDispatchedView) {
      navigate('/salida');
      return;
    }
    setStatusFilter((prev) => (prev === targetStatus ? 'TODOS' : targetStatus));
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setStatusFilter('TODOS');
    setTipoDestinatarioFilter('TODOS');
    setFechaDesde(defaultDates.desde);
    setFechaHasta(defaultDates.hasta);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    (!isDispatchedView && statusFilter !== 'TODOS') ||
    tipoDestinatarioFilter !== 'TODOS';

  return (
    <>
      <Header showSearch={false} />
      <div
        className="outbound-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-5">
          {/* Cabecera limpia directa sobre el fondo gris */}
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                {isDispatchedView ? 'Despachos realizados' : 'Salidas y pickeo en bodega'}
              </h1>
              <p className="text-[13px] text-slate-500 mt-1 leading-snug">
                {isDispatchedView
                  ? 'Historial de entregas despachadas, documentos SAP de salida de mercancía y guías DTE 52.'
                  : 'Gestión de entregas de salida SAP, preparación de picking físico y emisión de guías de despacho DTE 52.'}
              </p>
            </div>
          </header>

          {/* Banner de sincronización SAP */}
          {syncBanner && (
            <div
              role={syncBanner.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-xs font-medium border ${
                syncBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {syncBanner.type === 'success' ? (
                  <CheckCircle size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />
                )}
                <span className="leading-relaxed">{syncBanner.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncBanner(null)}
                aria-label="Cerrar notificación"
                className="p-1 rounded-md text-slate-500 hover:bg-black/5 hover:text-slate-800 transition-colors cursor-pointer out-focus shrink-0"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* KPIs interactivos (en Salidas y pickeo solo los 3 estados en curso) */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              isDispatchedView ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
            }`}
          >
            {/* Pendientes de picking */}
            <button
              type="button"
              onClick={() => handleSelectStatusCard('PENDIENTE_PICKING')}
              aria-pressed={!isDispatchedView && statusFilter === 'PENDIENTE_PICKING'}
              className={`out-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                !isDispatchedView && statusFilter === 'PENDIENTE_PICKING'
                  ? 'border-amber-500 ring-2 ring-amber-500/15 bg-amber-50/20'
                  : 'border-slate-200/90 hover:border-amber-300'
              }`}
            >
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Pendientes de picking
                </span>
                <div className="text-2xl font-bold text-slate-900 out-num mt-1 leading-tight">
                  {metrics.PendientesPicking.toLocaleString('es-CL')}
                </div>
                <span className="text-xs text-amber-700 font-medium mt-1 block">
                  Por iniciar preparación
                </span>
              </div>
              <div className="w-10 h-10 bg-amber-50 text-amber-600 border border-amber-100 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                <Clock size={20} />
              </div>
            </button>

            {/* En picking */}
            <button
              type="button"
              onClick={() => handleSelectStatusCard('EN_PICKING')}
              aria-pressed={!isDispatchedView && statusFilter === 'EN_PICKING'}
              className={`out-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                !isDispatchedView && statusFilter === 'EN_PICKING'
                  ? 'border-sky-500 ring-2 ring-sky-500/15 bg-sky-50/20'
                  : 'border-slate-200/90 hover:border-sky-300'
              }`}
            >
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  En picking
                </span>
                <div className="text-2xl font-bold text-slate-900 out-num mt-1 leading-tight">
                  {metrics.EnPicking.toLocaleString('es-CL')}
                </div>
                <span className="text-xs text-sky-700 font-medium mt-1 block">
                  Preparación en estantería
                </span>
              </div>
              <div className="w-10 h-10 bg-sky-50 text-sky-600 border border-sky-100 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                <Boxes size={20} />
              </div>
            </button>

            {/* Picking confirmado */}
            <button
              type="button"
              onClick={() => handleSelectStatusCard('PICKING_CONFIRMADO')}
              aria-pressed={!isDispatchedView && statusFilter === 'PICKING_CONFIRMADO'}
              className={`out-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer ${
                !isDispatchedView && statusFilter === 'PICKING_CONFIRMADO'
                  ? 'border-purple-500 ring-2 ring-purple-500/15 bg-purple-50/20'
                  : 'border-slate-200/90 hover:border-purple-300'
              }`}
            >
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Picking confirmado
                </span>
                <div className="text-2xl font-bold text-slate-900 out-num mt-1 leading-tight">
                  {metrics.PickingConfirmado.toLocaleString('es-CL')}
                </div>
                <span className="text-xs text-purple-700 font-medium mt-1 block">
                  Listo para emisión DTE 52
                </span>
              </div>
              <div className="w-10 h-10 bg-purple-50 text-purple-600 border border-purple-100 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                <CheckCircle2 size={20} />
              </div>
            </button>

            {/* Despachados (solo en la vista Despachos realizados) */}
            {isDispatchedView && (
              <button
                type="button"
                onClick={() => navigate('/salida')}
                aria-pressed={isDispatchedView}
                className="out-focus bg-white px-5 py-4 rounded-xl border shadow-sm flex items-center justify-between text-left transition-all cursor-pointer border-emerald-500 ring-2 ring-emerald-500/15 bg-emerald-50/20"
                title="Volver a Salidas en curso"
              >
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                    Despachados (PGI 601)
                  </span>
                  <div className="text-2xl font-bold text-slate-900 out-num mt-1 leading-tight">
                    {metrics.DespachadosTotal.toLocaleString('es-CL')}
                  </div>
                  <span className="text-xs text-emerald-700 font-medium mt-1 block">
                    Vista activa
                  </span>
                </div>
                <div className="w-10 h-10 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                  <Truck size={20} />
                </div>
              </button>
            )}
          </div>

          {/* Barra de filtros */}
          <OutboundFilters
            searchTerm={searchTerm}
            setSearchTerm={(val) => {
              setSearchTerm(val);
              setCurrentPage(1);
            }}
            statusFilter={statusFilter}
            setStatusFilter={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
            tipoDestinatarioFilter={tipoDestinatarioFilter}
            setTipoDestinatarioFilter={(val) => {
              setTipoDestinatarioFilter(val);
              setCurrentPage(1);
            }}
            fechaDesde={fechaDesde}
            setFechaDesde={setFechaDesde}
            fechaHasta={fechaHasta}
            setFechaHasta={setFechaHasta}
            onRefresh={fetchData}
            loading={loading}
            onSyncSap={isDispatchedView ? undefined : handleSyncSap}
            syncing={syncing}
            showStatusFilter={!isDispatchedView}
            showDateSyncControls={!isDispatchedView}
          />

          {/* Tabla principal de entregas */}
          <OutboundTable
            deliveries={deliveries}
            loading={loading}
            isDispatchedView={isDispatchedView}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            onSelectDelivery={(delivery) => setSelectedDelivery(delivery)}
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
          />
        </main>

        {/* Modal de detalle y pickeo (fuera de <main> para evitar margin-top de space-y-5) */}
        {selectedDelivery && (
          <PickingDetailModal
            deliveryId={selectedDelivery.IdEntrega || selectedDelivery.Numero_Entrega_SAP}
            onClose={() => setSelectedDelivery(null)}
            onDispatched={() => fetchData()}
          />
        )}
      </div>
    </>
  );
};

export default Outbound;

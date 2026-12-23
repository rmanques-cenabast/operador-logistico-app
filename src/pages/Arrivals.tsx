import React, { useState, useMemo, useEffect } from 'react';
import { Building2, Truck, RefreshCw } from 'lucide-react';
import Header from '../components/Header';
import { useAuth } from '../contexts/AuthContext';
import { ArrivalOrder, ArrivalDetailModal } from '../components/arrivals/ArrivalDetailModal';
import { ArrivalsFilters } from '../components/arrivals/ArrivalsFilters';
import { ArrivalsTable } from '../components/arrivals/ArrivalsTable';
import { ArrivalsService, PaginatedReceivedOrders } from '../services/arrivals.service';
import { usePolling } from '../hooks/usePolling';
import { useDebounce } from '../hooks/useDebounce';
import '../components/inbound/inboundWorkspace.css';

const Arrivals: React.FC = () => {
  const [filterStatus, setFilterStatus] = useState('TODOS');
  const [filterProvider, setFilterProvider] = useState('TODOS');
  const [filterFacturaStatus, setFilterFacturaStatus] = useState('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 350);
  
  const { lineaNegocio, lineaNegocioLabel } = useAuth();
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [documentsMap, setDocumentsMap] = useState<Record<string, any[]>>({});
  const [dbProviders, setDbProviders] = useState<string[]>([]);
  const [reprocessingId, setReprocessingId] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Cargar lista de proveedores desde la base de datos
  useEffect(() => {
    ArrivalsService.getProviders(lineaNegocio).then(list => {
      setDbProviders(list);
    });
  }, [lineaNegocio]);

  // Resetear a página 1 cuando cambian filtros o búsqueda
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, filterProvider, filterStatus, filterFacturaStatus]);

  // Usar usePolling con paginación y búsqueda en servidor
  const { data: responseData, isLoading, setData } = usePolling<PaginatedReceivedOrders>({
    fetcher: () => ArrivalsService.getReceivedOrders({
      lineaNegocio,
      page: currentPage,
      limit: 25,
      search: debouncedSearchTerm,
      provider: filterProvider,
      status: filterStatus,
      facturaStatus: filterFacturaStatus
    }),
    initialData: null,
    intervalMs: 20000,
    dependencies: [lineaNegocio, currentPage, debouncedSearchTerm, filterProvider, filterStatus, filterFacturaStatus]
  });

  const orders: ArrivalOrder[] = responseData?.orders || [];
  const pagination = responseData?.pagination || { page: 1, limit: 25, totalItems: 0, totalPages: 1 };

  const uniqueProviders = useMemo(() => {
    if (dbProviders.length > 0) return dbProviders;
    return Array.from(new Set(orders.map(o => o.provider)));
  }, [dbProviders, orders]);

  // Cargar documentos al abrir modal sin depender de orders para no disparar llamadas en cada polling
  useEffect(() => {
    if (isPanelOpen && selectedRowId) {
      const target = orders.find(o => o.id === selectedRowId || o.rowId === selectedRowId);
      if (target) {
        const relevantOrders = target.idRecepcion 
          ? orders.filter(o => o.idRecepcion === target.idRecepcion)
          : [target];
        
        const distinctKeys = new Set<string>();
        relevantOrders.forEach(o => {
          if (o.poNumber && o.id) {
            distinctKeys.add(`${o.poNumber}|${o.id}`);
          }
        });

        distinctKeys.forEach(combined => {
          const [po, preAviso] = combined.split('|');
          ArrivalsService.getDocuments(po, preAviso).then(docs => {
            const key = `${po}-${preAviso}`;
            setDocumentsMap(prev => ({ ...prev, [key]: docs }));
          });
        });
      }
    }
  }, [isPanelOpen, selectedRowId]);



  const handleOpenDetail = (rowId: string) => {
    setSelectedRowId(rowId);
    setIsPanelOpen(true);
  };

  const refreshOrders = async () => {
    const fresh = await ArrivalsService.getReceivedOrders({
      lineaNegocio,
      page: currentPage,
      limit: 25,
      search: debouncedSearchTerm,
      provider: filterProvider,
      status: filterStatus,
      facturaStatus: filterFacturaStatus
    });
    setData(fresh);
  };

  const handleLiberar = async (numeroPreAviso?: string): Promise<{ success: boolean; message: string }> => {
    if (!numeroPreAviso) return { success: false, message: 'Número de preaviso no especificado' };
    try {
      const data = await ArrivalsService.liberarSAP(numeroPreAviso);
      if (data.status === 'error') {
        return { success: false, message: data.message || 'Error al procesar la liberación' };
      }
      // Refrescar las órdenes para reflejar el nuevo estado
      await refreshOrders();
      return { 
        success: true, 
        message: data.message || `Se ha autorizado la liberación a SAP para el preaviso ${numeroPreAviso}.` 
      };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Error de conexión al liberar' };
    }
  };

  const handleReprocesar = async (idRecepcion: number): Promise<{ success: boolean; message: string }> => {
    setReprocessingId(idRecepcion);
    try {
      const data = await ArrivalsService.reprocesarSAP(idRecepcion);
      if (data.status !== 'success') {
        return { success: false, message: data.message || 'Error al reprocesar recepción en SAP.' };
      }
      await refreshOrders();
      setTimeout(() => {
        refreshOrders().catch(() => {});
      }, 4000);
      return {
        success: true,
        message: data.message || `Recepción REC-${idRecepcion} enviada a reproceso hacia SAP.`
      };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Error de conexión al reprocesar.' };
    } finally {
      setReprocessingId(null);
    }
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    filterProvider !== 'TODOS' ||
    filterStatus !== 'TODOS' ||
    filterFacturaStatus !== 'TODOS';

  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterProvider('TODOS');
    setFilterStatus('TODOS');
    setFilterFacturaStatus('TODOS');
    setCurrentPage(1);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshOrders();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <>
      <Header showSearch={false} />
      <div
        className="inb-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-5">
          {/* Header de Página */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
                  Recepción de mercancía
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    lineaNegocio === 'FP'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {lineaNegocio === 'FP' ? (
                    <Building2 size={11} aria-hidden="true" />
                  ) : (
                    <Truck size={11} aria-hidden="true" />
                  )}
                  {lineaNegocioLabel}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-0.5">
                Seguimiento de recepciones confirmadas, anexos de factura y sincronización con SAP.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing || isLoading}
                className="inb-focus inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                title="Actualizar recepciones"
              >
                <RefreshCw
                  size={14}
                  aria-hidden="true"
                  className={isRefreshing || isLoading ? 'animate-spin' : ''}
                />
                <span>Refrescar</span>
              </button>
            </div>
          </header>

          {/* Filtros */}
          <ArrivalsFilters
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            filterProvider={filterProvider}
            onProviderChange={setFilterProvider}
            filterStatus={filterStatus}
            onStatusChange={setFilterStatus}
            filterFacturaStatus={filterFacturaStatus}
            onFacturaStatusChange={setFilterFacturaStatus}
            providers={uniqueProviders}
            onResetFilters={handleResetFilters}
          />

          {/* Tabla */}
          <ArrivalsTable
            orders={orders}
            isLoading={isLoading && orders.length === 0}
            onOpenDetail={handleOpenDetail}
            onReprocesar={handleReprocesar}
            reprocessingId={reprocessingId}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.limit}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleResetFilters}
          />
        </main>

        {/* Modal de Detalle */}
        <ArrivalDetailModal 
          isOpen={isPanelOpen}
          onClose={() => setIsPanelOpen(false)}
          selectedRowId={selectedRowId}
          orders={orders}
          documentsMap={documentsMap}
          onLiberar={handleLiberar}
          onReprocesar={handleReprocesar}
          reprocessingId={reprocessingId}
          lineaNegocioLabel={lineaNegocioLabel}
        />
      </div>
    </>
  );
};

export default Arrivals;

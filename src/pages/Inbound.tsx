import React, { useState, useMemo, useEffect } from 'react';
import Header from '../components/Header';
import { UploadCloud, X, Building2, Truck } from 'lucide-react';
import UploadPreaviso from './UploadPreaviso';
import { useAuth } from '../contexts/AuthContext';
import { PreAvisoLine, PreavisoDetailModal } from '../components/inbound/PreavisoDetailModal';
import { PreavisoFilters } from '../components/inbound/PreavisoFilters';
import { PreavisoTable } from '../components/inbound/PreavisoTable';
import { InboundService } from '../services/inbound.service';
import { usePolling } from '../hooks/usePolling';
import '../components/inbound/inboundWorkspace.css';

const Inbound: React.FC = () => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedPA, setSelectedPA] = useState<string | null>(null);

  // Filtros
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterProvider, setFilterProvider] = useState('');
  const [filterPoNumber, setFilterPoNumber] = useState('');
  const [filterStatus, setFilterStatus] = useState('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const { lineaNegocio, lineaNegocioLabel } = useAuth();
  const isInt = lineaNegocio === 'INT';

  // Usar hook usePolling con caché en memoria SWR
  const { data: preAvisoLines, isLoading } = usePolling<PreAvisoLine[]>({
    fetcher: () => InboundService.getPreavisos(lineaNegocio),
    initialData: InboundService.getCachedPreavisos(lineaNegocio),
    intervalMs: 20000,
    dependencies: [lineaNegocio]
  });

  const lines: PreAvisoLine[] = preAvisoLines || [];

  // Resetear a página 1 al cambiar filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [filterProvider, filterPoNumber, filterStatus, filterStartDate, filterEndDate, searchTerm, lineaNegocio]);

  // Cerrar modal de carga con Escape
  useEffect(() => {
    if (!isUploadOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUploadOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isUploadOpen]);

  const uniqueProviders = useMemo(() => {
    return Array.from(new Set(lines.map((l) => l.provider))).filter(Boolean);
  }, [lines]);

  // Filtrado de registros
  const filteredLines = useMemo(() => {
    return lines.filter((line) => {
      if (filterProvider.trim()) {
        const provTerm = filterProvider.toLowerCase().trim();
        if (!line.provider.toLowerCase().includes(provTerm)) return false;
      }

      if (filterPoNumber.trim()) {
        const poTerm = filterPoNumber.toLowerCase().trim();
        if (!line.poNumber.toLowerCase().includes(poTerm)) return false;
      }

      if (filterStatus !== 'TODOS') {
        const isCompleta = line.status === 'APROBADO OL' || line.qty <= 0;
        if (filterStatus === 'PENDIENTE' && isCompleta) return false;
        if (filterStatus === 'APROBADO OL' && !isCompleta) return false;
      }

      if (filterStartDate || filterEndDate) {
        const dateStr = line.rawReceptionDate ? line.rawReceptionDate.substring(0, 10) : '';
        if (dateStr) {
          if (filterStartDate && dateStr < filterStartDate) return false;
          if (filterEndDate && dateStr > filterEndDate) return false;
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        if (!line.preAvisoId.toLowerCase().includes(term)) return false;
      }

      return true;
    });
  }, [lines, filterProvider, filterPoNumber, filterStatus, filterStartDate, filterEndDate, searchTerm]);

  const handleOpenDetail = (preAvisoId: string) => {
    setSelectedPA(preAvisoId);
    setIsPanelOpen(true);
  };

  const hasActiveFilters =
    filterProvider.trim() !== '' ||
    filterPoNumber.trim() !== '' ||
    filterStatus !== 'TODOS' ||
    filterStartDate !== '' ||
    filterEndDate !== '' ||
    searchTerm.trim() !== '';

  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterProvider('');
    setFilterPoNumber('');
    setFilterStatus('TODOS');
    setFilterStartDate('');
    setFilterEndDate('');
    setCurrentPage(1);
  };

  return (
    <>
      <Header showSearch={false} />
      <div
        className="inb-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-5">
          {/* Cabecera limpia alineada con Salidas, Reportes e Inventario */}
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                  Pre-aviso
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
              <p className="text-[13px] text-slate-500 mt-1 leading-snug">
                Programación de llegadas y seguimiento de preavisos de recepción en bodega.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="inb-btn-primary inb-focus inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap"
              >
                <UploadCloud size={15} aria-hidden="true" />
                Subir Pre-Aviso
              </button>
            </div>
          </header>

          {/* Filtros */}
          <PreavisoFilters
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            filterProvider={filterProvider}
            onProviderChange={setFilterProvider}
            filterPoNumber={filterPoNumber}
            onPoNumberChange={setFilterPoNumber}
            filterStatus={filterStatus}
            onStatusChange={setFilterStatus}
            filterStartDate={filterStartDate}
            onStartDateChange={setFilterStartDate}
            filterEndDate={filterEndDate}
            onEndDateChange={setFilterEndDate}
            providers={uniqueProviders}
            onResetFilters={() => setCurrentPage(1)}
          />

          {/* Tabla */}
          <PreavisoTable
            lines={filteredLines}
            isLoading={isLoading && lines.length === 0}
            onViewDetail={handleOpenDetail}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleResetFilters}
          />
        </main>

        {/* Modal de Detalle */}
        <PreavisoDetailModal
          isOpen={isPanelOpen}
          onClose={() => setIsPanelOpen(false)}
          selectedPreAvisoId={selectedPA}
          lines={lines}
          lineaNegocioLabel={lineaNegocioLabel}
        />

        {/* Modal de Carga de Archivo */}
        {isUploadOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
            onClick={() => setIsUploadOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="upload-preaviso-title"
              className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-[800px] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
                <h2 id="upload-preaviso-title" className="text-base font-bold text-slate-900 tracking-tight">
                  Subir Nuevo Pre-Aviso
                </h2>
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  aria-label="Cerrar modal de subida"
                  title="Cerrar (Esc)"
                  className="inb-focus p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="p-6">
                <UploadPreaviso
                  onSuccess={() => {
                    setIsUploadOpen(false);
                    InboundService.getPreavisos(lineaNegocio);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Inbound;

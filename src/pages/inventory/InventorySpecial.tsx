import React, { useState, useMemo, useEffect } from 'react';
import { PackagePlus, Tag } from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../contexts/AuthContext';
import { useInventoryData, AdjustmentHeader, AdjustmentDetail } from '../../hooks/useInventoryData';
import { InventoryFilters } from '../../components/inventory/InventoryFilters';
import { InventoryTable } from '../../components/inventory/InventoryTable';
import '../../components/inventory/inventoryAdjustments.css';

const InventorySpecial: React.FC = () => {
  const { lineaNegocio } = useAuth();
  const { adjustments, loading, fetchAdjustments } = useInventoryData('ESPECIAL', 50, lineaNegocio);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedTipoMov, setSelectedTipoMov] = useState<string>('TODOS');
  const [selectedTipoStock, setSelectedTipoStock] = useState<string>('TODOS');
  const [selectedAjuste, setSelectedAjuste] = useState<{ header: AdjustmentHeader; detalle: AdjustmentDetail } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTipoMov, selectedTipoStock, lineaNegocio]);

  const filteredAdjustments = useMemo(() => {
    return adjustments.filter((header) => {
      const tieneEspecial = header.detalles.some((d) => d.Tipo_Movimiento === '511');
      if (!tieneEspecial) return false;

      if (selectedTipoStock !== 'TODOS') {
        const matchStock = header.detalles.some((d) => {
          const dAny = d as any;
          const tipoStock = String(
            dAny.StockDestino || dAny.stockdestino || dAny.TipoStockDestino || dAny.tipo_stock_destino || dAny.tipostockdestino || ''
          ).toUpperCase();
          let stockLabel = 'L.UTILIZACION';
          if (tipoStock === 'BLOQUEADO') stockLabel = 'BLOQUEADO';
          else if (tipoStock === 'CALIDAD') stockLabel = 'C.CALIDAD';
          return stockLabel === selectedTipoStock;
        });
        if (!matchStock) return false;
      }

      if (selectedTipoMov !== 'TODOS') {
        const matchMov = header.detalles.some((d) => d.Tipo_Movimiento === selectedTipoMov);
        if (!matchMov) return false;
      }

      if (searchTerm.trim() !== '') {
        const term = searchTerm.toLowerCase();
        const matchHeader =
          (header.Nro_Ajuste && header.Nro_Ajuste.toLowerCase().includes(term)) ||
          (header.Usuario_OL && header.Usuario_OL.toLowerCase().includes(term)) ||
          (header.Documento_SAP_Ref && header.Documento_SAP_Ref.toLowerCase().includes(term));
        const matchDetail = header.detalles.some(
          (d) =>
            (d.Codigo_Material && d.Codigo_Material.toLowerCase().includes(term)) ||
            (d.Lote_SAP && d.Lote_SAP.toLowerCase().includes(term))
        );
        return matchHeader || matchDetail;
      }
      return true;
    });
  }, [adjustments, selectedTipoStock, selectedTipoMov, searchTerm]);

  const entradasStock = filteredAdjustments.reduce(
    (acc, header) => acc + header.detalles.filter((d) => d.Cantidad > 0).reduce((sum, d) => sum + d.Cantidad, 0),
    0
  );

  const hasActiveFilters = searchTerm.trim() !== '' || selectedTipoStock !== 'TODOS';
  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedTipoMov('TODOS');
    setSelectedTipoStock('TODOS');
    setCurrentPage(1);
  };

  return (
    <>
      <Header showSearch={false} />
      <div
        className="inv-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-5">
          <header>
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
              Entradas especiales sin OC
            </h1>
            <p className="text-[13px] text-slate-500 mt-1 leading-snug">
              Ingresos extraordinarios a título gratuito, donaciones o regularizaciones administrativas (SAP 511).
            </p>
          </header>

          <section aria-label="Resumen de entradas especiales" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Ingresos a título gratuito
                </span>
                <div className="text-2xl font-bold text-emerald-700 inv-num mt-1 leading-tight">
                  +{entradasStock.toLocaleString('es-CL')}{' '}
                  <span className="text-xs font-semibold text-emerald-600/80">UN</span>
                </div>
              </div>
              <div className="w-10 h-10 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                <PackagePlus size={20} />
              </div>
            </div>

            <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/90 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em] block">
                  Clase SAP
                </span>
                <div className="text-2xl font-bold text-slate-900 inv-mono mt-1 leading-tight">
                  511 <span className="text-sm font-medium text-slate-500">(Entrada sin OC)</span>
                </div>
              </div>
              <div className="w-10 h-10 bg-slate-100 text-slate-600 border border-slate-200 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
                <Tag size={20} />
              </div>
            </div>
          </section>

          <InventoryFilters
            activeTab="entradas-especiales"
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedTipoMov={selectedTipoMov}
            setSelectedTipoMov={setSelectedTipoMov}
            selectedTipoStock={selectedTipoStock}
            setSelectedTipoStock={setSelectedTipoStock}
            lineaNegocio={lineaNegocio}
            inputFechaDesde=""
            setInputFechaDesde={() => {}}
            inputFechaHasta=""
            setInputFechaHasta={() => {}}
            mermasFechaDesde=""
            setMermasFechaDesde={() => {}}
            mermasFechaHasta=""
            setMermasFechaHasta={() => {}}
            fetchAdjustments={fetchAdjustments}
            loading={loading}
          />

          <InventoryTable
            loading={loading}
            filteredAdjustments={filteredAdjustments}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
            itemsPerPage={itemsPerPage}
            selectedAjuste={selectedAjuste}
            setSelectedAjuste={setSelectedAjuste}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
          />
        </main>
      </div>
    </>
  );
};

export default InventorySpecial;

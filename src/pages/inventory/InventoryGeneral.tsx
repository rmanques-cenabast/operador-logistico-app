import React, { useState, useMemo, useEffect } from 'react';
import { Building2, Truck } from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../contexts/AuthContext';
import { useInventoryData, AdjustmentHeader, AdjustmentDetail } from '../../hooks/useInventoryData';
import { InventoryFilters } from '../../components/inventory/InventoryFilters';
import { InventoryTable } from '../../components/inventory/InventoryTable';
import '../../components/inventory/inventoryAdjustments.css';

const InventoryGeneral: React.FC = () => {
  const { lineaNegocio } = useAuth();
  const [selectedAlmacen, setSelectedAlmacen] = useState<string>('TODOS');
  const { adjustments, loading, fetchAdjustments } = useInventoryData(undefined, 50, lineaNegocio);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedTipoMov, setSelectedTipoMov] = useState<string>('TODOS');
  const [selectedTipoStock, setSelectedTipoStock] = useState<string>('TODOS');
  const [selectedAjuste, setSelectedAjuste] = useState<{ header: AdjustmentHeader; detalle: AdjustmentDetail } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setSelectedAlmacen('TODOS');
  }, [lineaNegocio]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTipoMov, selectedTipoStock, selectedAlmacen, lineaNegocio]);

  const filteredAdjustments = useMemo(() => {
    return adjustments.filter((header) => {
      const matchLinea = header.detalles.some((d) => {
        const origen = d.Almacen_Origen ? parseInt(d.Almacen_Origen, 10) : 0;
        const destino = d.Almacen_Destino ? parseInt(d.Almacen_Destino, 10) : 0;
        if (lineaNegocio === 'INT') {
          return (origen >= 6001 && origen <= 6015) || (destino >= 6001 && destino <= 6015);
        }
        return (origen >= 6101 && origen <= 6115) || (destino >= 6101 && destino <= 6115);
      });
      if (!matchLinea) return false;

      if (selectedAlmacen !== 'TODOS') {
        const matchAlmacen = header.detalles.some(
          (d) => d.Almacen_Origen === selectedAlmacen || d.Almacen_Destino === selectedAlmacen
        );
        if (!matchAlmacen) return false;
      }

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
          (header.Centro && header.Centro.toLowerCase().includes(term)) ||
          (header.Linea_Negocio && header.Linea_Negocio.toLowerCase().includes(term)) ||
          (header.Documento_SAP_Ref && header.Documento_SAP_Ref.toLowerCase().includes(term)) ||
          (header.Estado_SAP && header.Estado_SAP.toLowerCase().includes(term));

        const matchDetail = header.detalles.some(
          (d) =>
            (d.Codigo_Material && d.Codigo_Material.toLowerCase().includes(term)) ||
            (d.Lote_SAP && d.Lote_SAP.toLowerCase().includes(term)) ||
            (d.Numero_OC && d.Numero_OC.toLowerCase().includes(term)) ||
            (d.Motivo && d.Motivo.toLowerCase().includes(term)) ||
            (d.Almacen_Origen && d.Almacen_Origen.toLowerCase().includes(term)) ||
            (d.Almacen_Destino && d.Almacen_Destino.toLowerCase().includes(term))
        );
        return matchHeader || matchDetail;
      }
      return true;
    });
  }, [adjustments, selectedTipoStock, selectedTipoMov, searchTerm, lineaNegocio, selectedAlmacen]);

  const isInt = lineaNegocio === 'INT';
  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedAlmacen !== 'TODOS' ||
    selectedTipoMov !== 'TODOS' ||
    selectedTipoStock !== 'TODOS';

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedAlmacen('TODOS');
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
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                  Ajuste de inventarios
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isInt
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                >
                  {isInt ? <Truck size={11} aria-hidden="true" /> : <Building2 size={11} aria-hidden="true" />}
                  {isInt ? 'Intermediación (6001 - 6015)' : 'Farmacias Privadas (6101 - 6115)'}
                </span>
              </div>
              <p className="text-[13px] text-slate-500 mt-1 leading-snug">
                Visualización y control segregado por línea de negocio de movimientos SAP.
              </p>
            </div>
          </header>

          <InventoryFilters
            activeTab="generales"
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedTipoMov={selectedTipoMov}
            setSelectedTipoMov={setSelectedTipoMov}
            selectedTipoStock={selectedTipoStock}
            setSelectedTipoStock={setSelectedTipoStock}
            lineaNegocio={lineaNegocio}
            selectedAlmacen={selectedAlmacen}
            setSelectedAlmacen={setSelectedAlmacen}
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

export default InventoryGeneral;

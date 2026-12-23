import React from 'react';
import { Eye, ChevronLeft, ChevronRight, PackagePlus, RotateCcw } from 'lucide-react';
import { PreAvisoLine } from './PreavisoDetailModal';

interface PreavisoTableProps {
  lines: PreAvisoLine[];
  isLoading?: boolean;
  onViewDetail: (preAvisoId: string) => void;
  currentPage: number;
  onPageChange: (page: number) => void;
  itemsPerPage?: number;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export const PreavisoTable: React.FC<PreavisoTableProps> = ({
  lines,
  isLoading = false,
  onViewDetail,
  currentPage,
  onPageChange,
  itemsPerPage = 10,
  hasActiveFilters = false,
  onClearFilters
}) => {
  const totalPages = Math.max(1, Math.ceil(lines.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentLines = lines.slice(startIndex, startIndex + itemsPerPage);
  const rangeStart = lines.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + itemsPerPage, lines.length);

  return (
    <section
      aria-label="Tabla de preavisos"
      className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col w-full"
    >
      <div className="overflow-x-auto">
        <table className="inb-table text-[13px]">
          <thead>
            <tr>
              <th className="py-3 px-4 text-left">Pre Aviso</th>
              <th className="py-3 px-3 text-center">Fecha Creación</th>
              <th className="py-3 px-3 text-left">RUT Prov.</th>
              <th className="py-3 px-3 text-center">Posición</th>
              <th className="py-3 px-3 text-left">P. Compra</th>
              <th className="py-3 px-3 text-left">Lote</th>
              <th className="py-3 px-3 text-left">Material</th>
              <th className="py-3 px-3 text-center">Fecha Recep.</th>
              <th className="py-3 px-3 text-center">Recepción</th>
              <th className="py-3 px-4 text-center">Acción</th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, rIdx) => (
                <tr key={rIdx} aria-hidden="true">
                  {Array.from({ length: 10 }).map((__, cIdx) => (
                    <td key={cIdx} className="py-3.5 px-3">
                      <div
                        className={`inb-skeleton h-3.5 ${
                          cIdx === 0 || cIdx === 2 || cIdx === 4 || cIdx === 5 || cIdx === 6
                            ? 'w-24'
                            : cIdx === 3
                            ? 'w-10 mx-auto'
                            : 'w-20 mx-auto'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : currentLines.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-14 px-6 text-center whitespace-normal">
                  <div className="max-w-sm mx-auto">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-3">
                      <PackagePlus size={20} aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      No se encontraron preavisos
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {hasActiveFilters
                        ? 'Prueba ajustando el buscador o limpiando los filtros seleccionados.'
                        : 'Sube un archivo Excel con "Subir Pre-Aviso" para registrar nuevas llegadas.'}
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
              currentLines.map((line, idx) => {
                const isCompleta = line.status === 'APROBADO OL' || line.qty <= 0;
                return (
                  <tr
                    key={`${line.preAvisoId}-${idx}`}
                    onClick={() => onViewDetail(line.preAvisoId)}
                    className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                  >
                    {/* 1. Pre Aviso */}
                    <td className="py-3 px-4 inb-mono font-semibold text-slate-900 text-xs">
                      {line.preAvisoId}
                    </td>

                    {/* 2. Fecha Creación */}
                    <td
                      className="py-3 px-3 text-center"
                      title={line.rawCreatedAt || undefined}
                    >
                      {line.createdDate && line.createdDate !== 'N/A' ? (
                        <div className="inline-flex flex-col items-center leading-tight">
                          <span className="inb-mono text-xs font-semibold text-slate-800">
                            {line.createdDate}
                          </span>
                          {line.createdTime && (
                            <span className="inb-mono text-[11px] text-slate-400 mt-0.5">
                              {line.createdTime}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* 3. RUT Prov. */}
                    <td className="py-3 px-3 inb-mono text-slate-600 text-xs">
                      {line.provider}
                    </td>

                    {/* 4. Posición */}
                    <td className="py-3 px-3 text-center inb-mono text-slate-600 font-semibold text-xs">
                      {line.lineNo !== undefined && line.lineNo !== null
                        ? String(line.lineNo).padStart(3, '0')
                        : '—'}
                    </td>

                    {/* 5. P. Compra */}
                    <td className="py-3 px-3">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 inb-mono font-semibold text-[11px]">
                        {line.poNumber}
                      </span>
                    </td>

                    {/* 6. Lote */}
                    <td className="py-3 px-3">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100/90 border border-slate-200/80 inb-mono font-medium text-slate-700 text-xs uppercase">
                        {line.batch || '—'}
                      </span>
                    </td>

                    {/* 7. Material */}
                    <td className="py-3 px-3 inb-mono font-semibold text-slate-900 text-xs">
                      {line.productCode}
                    </td>

                    {/* 8. Fecha Recep. */}
                    <td className="py-3 px-3 text-center inb-mono text-slate-600 text-xs">
                      {line.receptionDate || '—'}
                    </td>

                    {/* 9. Recepción */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isCompleta
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isCompleta ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          aria-hidden="true"
                        />
                        {isCompleta ? 'Completa' : 'Pendiente'}
                      </span>
                    </td>

                    {/* 10. Acción */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewDetail(line.preAvisoId);
                        }}
                        aria-label={`Ver detalle del preaviso ${line.preAvisoId}`}
                        title="Ver detalle de preaviso"
                        className="inb-focus inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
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
        <div className="inb-num">
          Mostrando <strong className="text-slate-900">{rangeStart}–{rangeEnd}</strong> de{' '}
          <strong className="text-slate-900">{lines.length.toLocaleString('es-CL')}</strong>{' '}
          {lines.length === 1 ? 'registro' : 'registros'}
        </div>
        <div className="flex items-center gap-2 inb-num">
          <button
            type="button"
            disabled={safePage <= 1 || isLoading}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Página anterior"
            className="inb-focus inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
            disabled={safePage >= totalPages || isLoading}
            onClick={() => onPageChange(safePage + 1)}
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

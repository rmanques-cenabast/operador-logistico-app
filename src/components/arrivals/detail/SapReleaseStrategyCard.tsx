import React from 'react';
import { ShieldCheck, Check, Clock, Loader2 } from 'lucide-react';

interface SapReleaseStrategyCardProps {
  poNumber?: string;
  checkingPo: boolean;
  poReleaseInfo: any | null;
  isEsperandoLiberacion: boolean;
  isLiberando: boolean;
  onLiberarClick: () => void;
}

export const SapReleaseStrategyCard: React.FC<SapReleaseStrategyCardProps> = ({
  checkingPo,
  poReleaseInfo,
  isEsperandoLiberacion,
  isLiberando,
  onLiberarClick
}) => {
  const niveles: Array<{ codigo: string; descripcion: string; aprobado: boolean }> =
    Array.isArray(poReleaseInfo?.nivelesLiberacion) ? poReleaseInfo.nivelesLiberacion : [];

  const totalFirmas = niveles.length;
  const aprobadas = niveles.filter((n) => n.aprobado).length;
  const isLiberado = Boolean(poReleaseInfo?.estaLiberado);
  const pendientes = niveles.filter((n) => !n.aprobado);
  const nombresPendientes = pendientes.map((n) => n.descripcion).join(', ');

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Cabecera de bloque */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
            1
          </span>
          <h3 className="text-[13px] font-semibold text-slate-900 truncate">
            Liberación del pedido en SAP{totalFirmas > 0 ? ` (${totalFirmas} firmas)` : ''}
          </h3>
        </div>

        {checkingPo ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
            <Loader2 size={12} className="animate-spin text-slate-400" />
            Consultando SAP...
          </span>
        ) : poReleaseInfo ? (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold shrink-0 border ${
              isLiberado
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isLiberado ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {isLiberado
              ? `Liberado · ${aprobadas}/${totalFirmas || 4} firmas`
              : `Pendiente · ${aprobadas}/${totalFirmas || 4} firmas`}
          </span>
        ) : (
          <span className="text-[11.5px] text-slate-400 font-medium">Sin información SAP</span>
        )}
      </div>

      {/* Cuerpo */}
      <div className="p-4">
        {checkingPo ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-[64px] rounded-lg border border-slate-200 bg-slate-50 animate-pulse p-3"
              >
                <div className="flex justify-between items-center mb-2">
                  <div className="h-4 w-8 bg-slate-200 rounded" />
                  <div className="h-3.5 w-14 bg-slate-200 rounded" />
                </div>
                <div className="h-3.5 w-24 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : niveles.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {niveles.map((nivel) => (
              <div
                key={nivel.codigo}
                className={`rounded-lg px-3 py-2.5 border transition-colors ${
                  nivel.aprobado
                    ? 'bg-emerald-50/50 border-emerald-200/80'
                    : 'bg-amber-50/60 border-amber-200/90'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                  <span
                    className={`!font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white border ${
                      nivel.aprobado
                        ? 'border-emerald-200 text-emerald-700'
                        : 'border-amber-200 text-amber-800'
                    }`}
                  >
                    {nivel.codigo}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      nivel.aprobado ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {nivel.aprobado ? (
                      <>
                        <Check size={12} className="stroke-[2.5]" />
                        Aprobado
                      </>
                    ) : (
                      <>
                        <Clock size={11} />
                        Pendiente
                      </>
                    )}
                  </span>
                </div>
                <div
                  className="text-[12.5px] font-semibold text-slate-900 truncate"
                  title={nivel.descripcion}
                >
                  {nivel.descripcion}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            {poReleaseInfo?.mensaje || 'No se encontraron niveles de firma adicionales para este pedido de compra.'}
          </p>
        )}

        {/* Acción integrada: Liberar a SAP cuando espera liberación */}
        {isEsperandoLiberacion && (
          <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-blue-900 leading-relaxed">
              <strong className="font-semibold">Esperando liberación:</strong>{' '}
              {!isLiberado && nombresPendientes
                ? `faltan firmas en SAP de ${nombresPendientes} antes de contabilizar el ingreso.`
                : 'la recepción física fue confirmada en bodega y está lista para autorizar su contabilización en SAP.'}
            </p>
            <button
              type="button"
              onClick={onLiberarClick}
              disabled={isLiberando}
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors shadow-xs ${
                isLiberando
                  ? 'bg-blue-400 cursor-wait opacity-85'
                  : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 cursor-pointer'
              }`}
            >
              {isLiberando ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Liberando...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={14} />
                  <span>Liberar a SAP</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};


import React, { useState, useEffect } from 'react';
import { X, RefreshCw, Copy, Check } from 'lucide-react';
import { ArrivalsService } from '../../services/arrivals.service';
import { SapReleaseStrategyCard } from './detail/SapReleaseStrategyCard';
import { ArrivalProductsSummary } from './detail/ArrivalProductsSummary';
import { ArrivalDocumentsSection } from './detail/ArrivalDocumentsSection';
import { SapReleaseWarningModal } from './detail/SapReleaseWarningModal';
import { ReleaseStatusModal, ReleaseStatusModalData } from './detail/ReleaseStatusModal';

export interface ArrivalOrder {
  rowId: string;
  id: string; // NumeroEntrega (PRE-X)
  idRecepcion?: number;
  provider: string; // RutProveedor
  rut: string;
  lineNo: number;
  productCode: string;
  poNumber: string;
  batch: string;
  expDate: string;
  receptionDate?: string;
  expectedQty: number;
  receivedQty: number;
  uom: string;
  status: string;
  badge: string;
  almacenSAP?: string;
  sapStatus?: string;
  sapBadge?: string;
  documentoSAP?: string;
  loteEsperado?: string;
  fechaExpEsperada?: string;
  loteRecibido?: string;
  fechaExpRecibida?: string;
  numeroEntregas?: number;
  numeroLotes?: number;
  historialEntregas?: any[];
  numeroFactura?: string;
  estadoFacturaSAP?: 'PROCESADO_SAP' | 'PENDIENTE_SAP' | 'FALTA_FACTURA' | string;
}

interface ArrivalDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRowId: string | null;
  orders: ArrivalOrder[];
  documentsMap: Record<string, any[]>;
  onLiberar: (numeroPreAviso?: string) => Promise<any>;
  onReprocesar?: (idRecepcion: number) => Promise<{ success: boolean; message: string }>;
  reprocessingId?: number | null;
  lineaNegocioLabel?: string;
}

const formatLabelCase = (value?: string) => {
  if (!value) return 'Pendiente';
  const clean = value.trim().toLowerCase();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

const getBadgeTone = (badge?: string) => {
  if (badge === 'success') {
    return { pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
  }
  if (badge === 'danger') {
    return { pill: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' };
  }
  if (badge === 'info') {
    return { pill: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' };
  }
  return { pill: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' };
};

export const ArrivalDetailModal: React.FC<ArrivalDetailModalProps> = ({
  isOpen,
  onClose,
  selectedRowId,
  orders,
  documentsMap,
  onLiberar,
  onReprocesar,
  reprocessingId = null,
  lineaNegocioLabel
}) => {
  const [poReleaseInfo, setPoReleaseInfo] = useState<any | null>(null);
  const [checkingPo, setCheckingPo] = useState<boolean>(false);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false);
  const [isLiberando, setIsLiberando] = useState<boolean>(false);
  const [attachingDocKey, setAttachingDocKey] = useState<string | null>(null);
  const [attachedDocSAPs, setAttachedDocSAPs] = useState<Set<string>>(new Set());
  const [releaseStatusModal, setReleaseStatusModal] = useState<ReleaseStatusModalData | null>(null);
  const [copiedPo, setCopiedPo] = useState<boolean>(false);

  const targetOrder = orders.find((o) => o.rowId === selectedRowId);
  // Filtrar estrictamente por la recepción seleccionada (idRecepcion) para mantener el flujo 1 a 1
  const selectedLines = targetOrder?.idRecepcion
    ? orders.filter((o) => o.idRecepcion === targetOrder.idRecepcion)
    : targetOrder
    ? [targetOrder]
    : [];
  const headerInfo = targetOrder || selectedLines[0];

  const isEsperandoLiberacion = selectedLines.some((l) => l.sapStatus === 'ESP. LIBERACIÓN');
  const canReprocess = Boolean(
    headerInfo?.idRecepcion &&
      !headerInfo?.documentoSAP &&
      (headerInfo?.sapStatus === 'SINC. FALLIDA' || headerInfo?.sapStatus === 'SINC. PENDIENTE')
  );
  const isThisReprocessing = Boolean(
    headerInfo?.idRecepcion && reprocessingId === headerInfo.idRecepcion
  );

  // Cerrar con tecla Escape si no hay modales hijos abiertos
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showWarningModal && !releaseStatusModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, showWarningModal, releaseStatusModal]);

  const handleCopyPo = () => {
    if (!headerInfo?.poNumber) return;
    navigator.clipboard?.writeText(headerInfo.poNumber).catch(() => {});
    setCopiedPo(true);
    setTimeout(() => setCopiedPo(false), 1600);
  };

  const handleReprocesarClick = async () => {
    if (!headerInfo?.idRecepcion || !onReprocesar) return;
    try {
      const res = await onReprocesar(headerInfo.idRecepcion);
      if (res && res.success === false) {
        setReleaseStatusModal({
          type: 'error',
          actionType: 'reprocess',
          title: 'No se pudo reprocesar hacia SAP',
          message:
            res.message || 'Ocurrió un inconveniente al intentar reenviar la recepción a SAP.'
        });
      } else {
        setReleaseStatusModal({
          type: 'success',
          actionType: 'reprocess',
          title: '¡Reproceso Iniciado!',
          message:
            res?.message ||
            `La recepción REC-${headerInfo.idRecepcion} fue enviada a reproceso hacia SAP.`
        });
      }
    } catch (err: any) {
      setReleaseStatusModal({
        type: 'error',
        actionType: 'reprocess',
        title: 'Error de Comunicación',
        message: err?.message || 'No fue posible comunicarse con el servidor.'
      });
    }
  };

  const handleLiberarClick = async () => {
    if (poReleaseInfo && !poReleaseInfo.estaLiberado) {
      setShowWarningModal(true);
      return;
    }

    setIsLiberando(true);
    try {
      const res: any = await onLiberar(headerInfo?.id);
      if (res && res.success === false) {
        setReleaseStatusModal({
          type: 'error',
          actionType: 'release',
          title: 'No se pudo liberar a SAP',
          message:
            res.message || 'Ocurrió un inconveniente al intentar autorizar la liberación en SAP.'
        });
      } else {
        setReleaseStatusModal({
          type: 'success',
          actionType: 'release',
          title: '¡Liberación Autorizada con Éxito!',
          message:
            res?.message ||
            `Se ha autorizado la liberación a SAP para el preaviso ${headerInfo?.id}.`
        });
      }
    } catch (err: any) {
      setReleaseStatusModal({
        type: 'error',
        actionType: 'release',
        title: 'Error de Comunicación',
        message: err?.message || 'No fue posible comunicarse con el servidor.'
      });
    } finally {
      setIsLiberando(false);
    }
  };

  const handleAdjuntarDocASap = async (doc: any, customDocSAP?: string) => {
    const docSAPTarget = customDocSAP || headerInfo?.documentoSAP;
    if (!docSAPTarget) {
      setReleaseStatusModal({
        type: 'error',
        actionType: 'attachment',
        title: 'MIGO No Disponible',
        message:
          'Para adjuntar a SAP, primero debe existir un Documento de Material (MIGO) generado.'
      });
      return;
    }

    const key = `${doc.id}-${docSAPTarget}`;
    setAttachingDocKey(key);
    try {
      const res: any = await ArrivalsService.adjuntarDocumentoASap(doc.id, customDocSAP);
      if (res && res.status === 'success') {
        if (customDocSAP) {
          setAttachedDocSAPs((prev) => new Set(prev).add(customDocSAP));
        } else if (res.data?.documentosMaterialSAP) {
          setAttachedDocSAPs((prev) => {
            const next = new Set(prev);
            res.data.documentosMaterialSAP.forEach((d: string) => next.add(d));
            return next;
          });
        }
        doc.estadoSAP = 'PROCESADO';
        doc.documentoMaterialSAP = docSAPTarget;
        setReleaseStatusModal({
          type: 'success',
          actionType: 'attachment',
          title: '¡Anexo Vinculado con Éxito en SAP!',
          message:
            res.message ||
            `El archivo '${doc.nombreArchivo}' fue vinculado al Documento de Material ${docSAPTarget} en SAP.`
        });
      } else {
        setReleaseStatusModal({
          type: 'error',
          actionType: 'attachment',
          title: 'Error al Adjuntar en SAP',
          message:
            res?.message || 'SAP rechazó la vinculación del archivo al documento de material.'
        });
      }
    } catch (err: any) {
      setReleaseStatusModal({
        type: 'error',
        actionType: 'attachment',
        title: 'Error de Comunicación con SAP',
        message: err?.message || 'No fue posible conectarse con el servicio de anexos de SAP.'
      });
    } finally {
      setAttachingDocKey(null);
    }
  };

  const checkSapReleaseStatus = async (poNumber?: string) => {
    if (!poNumber) return;
    setCheckingPo(true);
    try {
      const res = await ArrivalsService.getPoReleaseStatus(poNumber);
      if (res.status === 'success') {
        setPoReleaseInfo(res.data);
      }
    } catch (e) {
      console.error('Error al consultar liberación de Pedido de Compra en SAP:', e);
    } finally {
      setCheckingPo(false);
    }
  };

  useEffect(() => {
    if (isOpen && headerInfo?.poNumber) {
      checkSapReleaseStatus(headerInfo.poNumber);
    } else {
      setPoReleaseInfo(null);
    }
  }, [isOpen, headerInfo?.poNumber]);

  if (!isOpen || !selectedRowId || !headerInfo) return null;

  const recCode = headerInfo.idRecepcion
    ? `REC-${headerInfo.idRecepcion}`
    : headerInfo.id
    ? `REC-${headerInfo.id.replace('PRE-', '')}`
    : 'REC';

  const physicalTone = getBadgeTone(headerInfo.badge);
  const sapTone = getBadgeTone(headerInfo.sapBadge);

  return (
    <div
      className="fixed inset-0 z-50 m-0 flex justify-end bg-slate-900/40 backdrop-blur-[2px] font-sans [&_*]:font-sans animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="arrival-drawer-title"
    >
      {/* Panel deslizable derecho */}
      <div
        className="w-full max-w-[880px] h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Tira de 4 referencias */}
        <header className="px-6 pt-5 pb-4 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Recepción de mercancía
                {lineaNegocioLabel ? ` · ${lineaNegocioLabel}` : ''}
              </p>
              <div className="flex items-center flex-wrap gap-2">
                <h2
                  id="arrival-drawer-title"
                  className="!font-mono text-xl font-bold text-slate-900 tracking-tight"
                >
                  {recCode}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${physicalTone.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${physicalTone.dot}`} />
                  {formatLabelCase(headerInfo.status)}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${sapTone.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${sapTone.dot}`} />
                  {formatLabelCase(headerInfo.sapStatus || 'PENDIENTE')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Cerrar panel de recepción"
            >
              <X size={18} />
            </button>
          </div>

          {/* Tira limpia de 4 referencias */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Preaviso (PA)</span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {headerInfo.id || '-'}
              </span>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Pedido de compra (PC)
              </span>
              {headerInfo.poNumber ? (
                <button
                  type="button"
                  onClick={handleCopyPo}
                  className="inline-flex items-center gap-1.5 !font-mono text-[13px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                  title="Copiar Pedido de Compra"
                >
                  {headerInfo.poNumber}
                  {copiedPo ? (
                    <Check size={12} className="text-emerald-600" />
                  ) : (
                    <Copy size={12} className="text-blue-400" />
                  )}
                </button>
              ) : (
                <span className="!font-mono text-[13px] font-semibold text-slate-400">-</span>
              )}
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Factura informada
              </span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {headerInfo.numeroFactura && headerInfo.numeroFactura !== '-'
                  ? headerInfo.numeroFactura
                  : 'Sin factura'}
              </span>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Proveedor (RUT)
              </span>
              <span className="!font-mono text-[13px] font-semibold text-slate-900">
                {headerInfo.provider || headerInfo.rut || '-'}
              </span>
            </div>
          </div>
        </header>

        {/* Cuerpo deslizable con los 3 bloques lógicos */}
        <div className="flex-1 overflow-y-auto bg-slate-50/80 px-6 py-5 space-y-4">
          {/* Bloque 1: 4 Firmas SAP */}
          <SapReleaseStrategyCard
            poNumber={headerInfo.poNumber}
            checkingPo={checkingPo}
            poReleaseInfo={poReleaseInfo}
            isEsperandoLiberacion={isEsperandoLiberacion}
            isLiberando={isLiberando}
            onLiberarClick={handleLiberarClick}
          />

          {/* Bloque 2: Declarado vs Recibido + Contabilización SAP / Entregas */}
          <ArrivalProductsSummary
            lines={selectedLines}
            documentsMap={documentsMap}
            attachingDocKey={attachingDocKey}
            attachedDocSAPs={attachedDocSAPs}
            onAdjuntarDocASap={handleAdjuntarDocASap}
          />

          {/* Bloque 3: Documentos adjuntos y visor inline */}
          <ArrivalDocumentsSection lines={selectedLines} documentsMap={documentsMap} />
        </div>

        {/* Footer fijo */}
        <footer className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div>
            {canReprocess && onReprocesar ? (
              <button
                type="button"
                onClick={handleReprocesarClick}
                disabled={reprocessingId !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer"
              >
                <RefreshCw size={14} className={isThisReprocessing ? 'animate-spin' : ''} />
                {isThisReprocessing
                  ? 'Reprocesando...'
                  : headerInfo.sapStatus === 'SINC. FALLIDA'
                  ? 'Reprocesar a SAP'
                  : 'Sincronizar ahora a SAP'}
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                {recCode} · Preaviso <span className="!font-mono">{headerInfo.id}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </footer>
      </div>

      {/* Modal de Advertencia de Firmas Pendientes en SAP */}
      <SapReleaseWarningModal
        isOpen={showWarningModal}
        onClose={() => setShowWarningModal(false)}
        poNumber={headerInfo.poNumber}
        nivelesLiberacion={poReleaseInfo?.nivelesLiberacion}
      />

      {/* Modal de Resultado de Liberación / Reproceso / Anexo */}
      <ReleaseStatusModal
        modalData={releaseStatusModal}
        onClose={() => setReleaseStatusModal(null)}
        headerInfo={headerInfo}
        onSuccessClose={onClose}
      />
    </div>
  );
};

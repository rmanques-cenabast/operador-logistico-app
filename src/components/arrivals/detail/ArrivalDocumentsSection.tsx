import React, { useState, useEffect, useMemo, useRef } from 'react';
import { FileText, Loader2, Eye, X, Download, FileX, RefreshCw } from 'lucide-react';
import { getDocumentFileCandidates } from '../../../config/api';
import { ArrivalOrder } from '../ArrivalDetailModal';
import { formatDbDate, formatDbTime } from '../../../utils/dateFormat';

interface ArrivalDocumentsSectionProps {
  lines: ArrivalOrder[];
  documentsMap: Record<string, any[]>;
}

const InlineDocumentViewer: React.FC<{ doc: any }> = ({ doc }) => {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [resolvedSource, setResolvedSource] = useState<string | null>(null);
  const [resolvedDownloadUrl, setResolvedDownloadUrl] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const loadDocument = async () => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedSource(null);
    setResolvedDownloadUrl(null);

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
      setBlobUrl(null);
    }

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('cenabast_token') || sessionStorage.getItem('cenabast_token')
        : '';

    const candidates = getDocumentFileCandidates(doc.id, token);
    let lastErrorMessage = 'No se ha encontrado el archivo físico en el servidor para esta recepción.';

    try {
      for (const candidate of candidates) {
        try {
          const headers: Record<string, string> = {};
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }

          const response = await fetch(candidate.fileUrl, { headers });
          const contentType = response.headers.get('content-type') || '';

          if (!response.ok || contentType.includes('application/json')) {
            if (!candidate.isFallback && contentType.includes('application/json')) {
              try {
                const json = await response.json();
                if (json.message) lastErrorMessage = json.message;
              } catch {
                // Ignorar error de parsing json
              }
            }
            continue;
          }

          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          blobUrlRef.current = objectUrl;
          setBlobUrl(objectUrl);

          const proxySourceHeader = response.headers.get('x-document-source');
          if (candidate.isFallback) {
            setResolvedSource(candidate.label);
          } else if (proxySourceHeader) {
            setResolvedSource(proxySourceHeader);
          }
          setResolvedDownloadUrl(candidate.downloadUrl);
          return;
        } catch {
          // Intentar siguiente URL de respaldo (Dev / QA)
          continue;
        }
      }

      setErrorMsg(lastErrorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocument();
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [doc.id]);

  const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(
    (doc.extensionArchivo || '').toLowerCase()
  );

  return (
    <div className="mt-3 border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
      {/* Barra superior de vista previa */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs font-semibold text-slate-900 inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Eye size={14} className="text-blue-600" />
            Vista previa del documento
          </span>
          {resolvedSource && !loading && !errorMsg && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
              Origen: {resolvedSource}
            </span>
          )}
        </div>
        {!errorMsg && !loading && (blobUrl || resolvedDownloadUrl) && (
          <a
            href={blobUrl || resolvedDownloadUrl || '#'}
            download={doc.nombreArchivo || `documento-${doc.id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors no-underline"
          >
            <Download size={13} />
            Descargar
          </a>
        )}
      </div>

      {/* Contenedor central */}
      <div className="flex justify-center items-center min-h-[380px] bg-slate-100/80 p-4">
        {loading ? (
          <div className="flex flex-col items-center gap-2.5 text-slate-500">
            <Loader2 size={28} className="animate-spin text-blue-600" />
            <span className="text-xs font-medium">Cargando documento digital...</span>
          </div>
        ) : errorMsg ? (
          <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full text-center shadow-xs">
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center mx-auto mb-3">
              <FileX size={24} />
            </div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">Archivo no disponible</h4>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">{errorMsg}</p>
            <div className="flex flex-wrap justify-center gap-1.5 mb-4">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-50 border border-slate-200 text-slate-700">
                <FileText size={12} className="text-slate-400" />
                {doc.nombreArchivo}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-50 border border-slate-200 text-slate-700">
                {doc.tipoDocumento || 'FACTURA'}
                {doc.numeroFactura && ` · #${doc.numeroFactura}`}
              </span>
            </div>
            <button
              type="button"
              onClick={loadDocument}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RefreshCw size={13} className="text-slate-500" />
              Reintentar lectura
            </button>
          </div>
        ) : blobUrl ? (
          isImage ? (
            <img
              src={blobUrl}
              alt={`Documento ${doc.nombreArchivo}`}
              className="max-w-full max-h-[540px] object-contain mx-auto rounded-lg shadow-sm"
            />
          ) : (
            <iframe
              src={blobUrl}
              className="w-full h-[540px] border-0 bg-white rounded-lg"
              title={`Documento ${doc.nombreArchivo}`}
            />
          )
        ) : null}
      </div>
    </div>
  );
};

export const ArrivalDocumentsSection: React.FC<ArrivalDocumentsSectionProps> = ({
  lines,
  documentsMap
}) => {
  const [viewingDocId, setViewingDocId] = useState<number | null>(null);

  const uniquePoLines = useMemo(() => {
    const map = new Map<string, ArrivalOrder>();
    for (const line of lines) {
      const k = `${line.poNumber}-${line.id}`;
      if (!map.has(k)) {
        map.set(k, line);
      }
    }
    return Array.from(map.values());
  }, [lines]);

  const totalDocs = useMemo(() => {
    const ids = new Set<number>();
    uniquePoLines.forEach((line) => {
      const rawDocs = documentsMap[`${line.poNumber}-${line.id}`] || [];
      rawDocs.forEach((d: any) => ids.add(d.id));
    });
    return ids.size;
  }, [uniquePoLines, documentsMap]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Cabecera de bloque */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
            3
          </span>
          <h3 className="text-[13px] font-semibold text-slate-900 truncate">
            Documentos adjuntos
          </h3>
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
          {totalDocs === 0 ? 'Sin PDF' : totalDocs === 1 ? '1 archivo' : `${totalDocs} archivos`}
        </span>
      </div>

      {/* Lista de documentos */}
      <div className="p-4 space-y-2.5">
        {uniquePoLines.flatMap((line) => {
          const key = `${line.poNumber}-${line.id}`;
          const rawDocs = documentsMap[key] || [];
          const docs = Array.from(new Map(rawDocs.map((d: any) => [d.id, d])).values());

          if (docs.length === 0) {
            const hasFactura = Boolean(line.numeroFactura && line.numeroFactura !== '-');
            return (
              <div
                key={`no-doc-${line.poNumber}-${line.id}`}
                className={`px-4 py-3.5 rounded-xl border border-dashed flex items-center justify-between gap-3 ${
                  hasFactura
                    ? 'bg-amber-50/70 border-amber-300'
                    : 'bg-slate-50 border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 bg-white ${
                      hasFactura
                        ? 'border-amber-200 text-amber-600'
                        : 'border-slate-200 text-slate-400'
                    }`}
                  >
                    <FileText size={17} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold ${
                        hasFactura ? 'text-amber-900' : 'text-slate-700'
                      }`}
                    >
                      {hasFactura
                        ? `Factura informada #${line.numeroFactura} sin PDF adjunto`
                        : 'Sin documentos adjuntos'}
                    </div>
                    <div
                      className={`text-[11.5px] mt-0.5 ${
                        hasFactura ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      {hasFactura ? (
                        <>
                          Aún no se ha cargado el respaldo digital para el pedido{' '}
                          <span className="!font-mono font-semibold">#{line.poNumber}</span>.
                        </>
                      ) : (
                        <>
                          No hay facturas digitales cargadas para el pedido{' '}
                          <span className="!font-mono font-semibold">#{line.poNumber}</span>.
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {hasFactura && (
                  <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100/80 text-amber-800 border border-amber-200">
                    Pendiente PDF
                  </span>
                )}
              </div>
            );
          }

          return docs.map((doc: any) => {
            const isViewing = viewingDocId === doc.id;
            const fechaStr = doc.fechaSubida ? formatDbDate(doc.fechaSubida) : '-';
            const horaStr = doc.fechaSubida ? formatDbTime(doc.fechaSubida) : '';

            return (
              <div
                key={doc.id}
                className="border border-slate-200 rounded-xl p-3 bg-white"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                      <FileText size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-slate-900 truncate">
                        {doc.nombreArchivo}
                      </div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">
                        <span className="font-medium text-slate-700">
                          {doc.tipoDocumento || 'ADJUNTO'}
                        </span>
                        {doc.numeroFactura && (
                          <>
                            {' · '}Factura{' '}
                            <span className="!font-mono font-semibold text-slate-800">
                              {doc.numeroFactura}
                            </span>
                          </>
                        )}
                        {' · '}Subido el{' '}
                        <span className="!font-mono">
                          {horaStr ? `${fechaStr} · ${horaStr} hrs` : fechaStr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewingDocId(isViewing ? null : doc.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      isViewing
                        ? 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200/70'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {isViewing ? (
                      <>
                        <X size={14} />
                        Cerrar vista
                      </>
                    ) : (
                      <>
                        <Eye size={14} />
                        Ver documento
                      </>
                    )}
                  </button>
                </div>

                {isViewing && <InlineDocumentViewer doc={doc} />}
              </div>
            );
          });
        })}
      </div>
    </section>
  );
};

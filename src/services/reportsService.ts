import { VISOR_API_URL, getApiHeaders } from '../config/api';

export type LineaNegocio = 'FP' | 'INT';

export type ClasificacionConciliacion =
  | 'LINEA_BASE'
  | 'QUIEBRE'
  | 'DESFASE_PENDIENTE_SAP'
  | 'FALTANTE_NO_EXPLICADO'
  | 'SOBRANTE_NO_EXPLICADO'
  | 'AUMENTO_ATIPICO'
  | 'RIESGO_QUIEBRE'
  | 'VARIACION_EXPLICADA'
  | 'SIN_CAMBIOS';

export type EstadoGestionConciliacion = 'PENDIENTE' | 'JUSTIFICADO';

export type MotivoJustificacion =
  | 'MOVIMIENTO_DIRECTO_SAP'
  | 'REGULARIZACION_CALIDAD_ISP'
  | 'DESFASE_CORTE_HORARIO'
  | 'AJUSTE_CONTABLE_CENTRAL'
  | 'OTRO';

export const MOTIVOS_JUSTIFICACION: Array<{ value: MotivoJustificacion; label: string }> = [
  { value: 'MOVIMIENTO_DIRECTO_SAP', label: 'Movimiento directo en SAP' },
  { value: 'REGULARIZACION_CALIDAD_ISP', label: 'Regularización Calidad / ISP' },
  { value: 'DESFASE_CORTE_HORARIO', label: 'Desfase de corte horario' },
  { value: 'AJUSTE_CONTABLE_CENTRAL', label: 'Ajuste contable / central' },
  { value: 'OTRO', label: 'Otro motivo' }
];

export const MOTIVOS_JUSTIFICACION_MAP: Record<MotivoJustificacion, string> = {
  MOVIMIENTO_DIRECTO_SAP: 'Movimiento directo en SAP',
  REGULARIZACION_CALIDAD_ISP: 'Regularización Calidad / ISP',
  DESFASE_CORTE_HORARIO: 'Desfase de corte horario',
  AJUSTE_CONTABLE_CENTRAL: 'Ajuste contable / central',
  OTRO: 'Otro motivo'
};

export interface SnapshotHeader {
  idSnapshot: number;
  fechaCorte: string;
  lineaNegocio: LineaNegocio;
  centro: string;
  versionDia: number;
  esOficial: boolean;
  tipoEjecucion: 'AUTOMATICO' | 'MANUAL';
  estado: 'EN_PROCESO' | 'COMPLETADO' | 'PARCIAL' | 'FALLIDO';
  fechaInicio: string;
  fechaFin: string | null;
  almacenesEsperados: number;
  almacenesCapturados: number;
  almacenesFallidos: string[];
  totalLotes: number;
  totalMateriales: number;
  totalUnidadesLibre: number;
  totalUnidadesCalidad: number;
  totalUnidadesBloq: number;
  totalValorCLP: number;
  usuarioEjecucion: string;
  observaciones: string | null;
  duracionSegundos?: number;
  movimientos?: {
    entradas: number;
    salidas: number;
    ajustesNetos: number;
    ajustesBrutos: number;
    movimientosInternos: number;
    materialesConMovimiento: number;
  };
}

export interface AvailableDateOption {
  idSnapshot: number;
  fechaCorte: string;
  versionDia: number;
  estado: string;
  tipoEjecucion?: string;
  fechaFin: string | null;
  totalValorCLP: number;
}

export interface OverviewResponse {
  tablesReady: boolean;
  hasSnapshots: boolean;
  isCaptureRunning: boolean;
  lineaNegocio: LineaNegocio;
  snapshot: SnapshotHeader | null;
  availableDates: AvailableDateOption[];
  kpis: {
    valorizadoTotalCLP: number;
    variacionValorizadoCLP: number;
    valorLibreCLP: number;
    valorCalidadCLP: number;
    valorBloqueadoCLP: number;
    desfasesNoExplicadosCount: number;
    desfasesPendientesSapCount: number;
    desfasesUnidadesNetas: number;
    desfasesImpactoCLP: number;
    justificadosCount?: number;
    quiebresCount: number;
    riesgoQuiebreCount: number;
    aumentosAtipicosCount: number;
    saludSap: {
      totalPendientesOErrores: number;
      inboundPendientes: number;
      outboundPendientes: number;
      ajustesPendientes: number;
    };
  };
  trend: Array<{
    idSnapshot: number;
    fechaCorte: string;
    valorTotalCLP: number;
    valorLibreCLP: number;
    valorCalidadCLP: number;
    valorBloqueadoCLP: number;
    quiebres: number;
    desfases: number;
    riesgoQuiebre: number;
  }>;
  topAlertas: Array<{
    almacen: string;
    almacenNombre: string;
    codigoMaterial: string;
    stockAyerTotal: number;
    stockHoyTotal: number;
    stockHoyLibre: number;
    stockEsperadoTotal: number;
    desfaseUnidades: number;
    desfaseValorCLP: number;
    demandaPendienteOut: number;
    docsPendientesSap: number;
    clasificacion: ClasificacionConciliacion;
    motivoResumen: string;
  }>;
}

export interface ReconciliationRow {
  idConciliacion: number;
  idSnapshotActual: number;
  idSnapshotAnterior: number | null;
  fechaCorte: string;
  fechaCorteAnterior: string | null;
  lineaNegocio: string;
  almacen: string;
  almacenNombre: string;
  codigoMaterial: string;
  stockAyerLibre: number;
  stockAyerCalidad: number;
  stockAyerBloqueado: number;
  stockAyerTotal: number;
  valorAyerCLP: number;
  entradasInbound: number;
  salidasOutbound: number;
  ajustesNetos: number;
  movimientosInternos: number;
  stockEsperadoTotal: number;
  stockHoyLibre: number;
  stockHoyCalidad: number;
  stockHoyBloqueado: number;
  stockHoyTotal: number;
  valorHoyCLP: number;
  variacionBrutaTotal: number;
  variacionBrutaPorc: number | null;
  desfaseUnidades: number;
  desfaseValorCLP: number;
  demandaPendienteOut: number;
  docsPendientesSap: number;
  clasificacion: ClasificacionConciliacion;
  motivoResumen: string;
  estadoGestion?: 'JUSTIFICADO' | null;
  motivoGestion?: MotivoJustificacion | null;
  documentoSapRespaldo?: string | null;
  comentarioAuditor?: string | null;
  usuarioAuditor?: string | null;
  fechaGestion?: string | null;
}

export interface ReconciliationResponse {
  tablesReady: boolean;
  snapshot: SnapshotHeader | null;
  countsByClassification: Record<string, number>;
  countsByGestion?: {
    pendientesAlerta: number;
    justificados: number;
  };
  totals: {
    totalRegistros: number;
    totalStockAyer: number;
    totalInbound: number;
    totalOutbound: number;
    totalAjustes: number;
    totalAjustesBrutos?: number;
    totalMovimientosInternos?: number;
    materialesConMovimiento?: number;
    totalStockEsperado: number;
    totalStockHoy: number;
    totalDesfaseUnidades: number;
    totalDesfaseValorCLP: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
  data: ReconciliationRow[];
}

export interface TraceResponse {
  conciliacion: ReconciliationRow | null;
  ventana: {
    idSnapshotAnterior: number | null;
    idSnapshotActual: number;
    fechaCorteAnterior: string | null;
    fechaCorteActual: string | null;
    desde: string | null;
    hasta: string | null;
  };
  lotes: Array<{
    lote: string;
    umb: string;
    estadoLote: 'NUEVO' | 'AGOTADO' | 'MODIFICADO' | 'SIN_CAMBIOS';
    ayerLibre: number;
    ayerCalidad: number;
    ayerBloqueado: number;
    ayerTotal: number;
    ayerValorCLP: number;
    hoyLibre: number;
    hoyCalidad: number;
    hoyBloqueado: number;
    hoyTotal: number;
    hoyValorCLP: number;
    deltaTotal: number;
  }>;
  inbound: Array<{
    idRecepcion: number;
    numeroPreAviso: string;
    numeroFactura: string | null;
    numeroPedidoCompra: string;
    lote: string | null;
    cantidad: number;
    almacen: string;
    fechaRecepcion: string;
    fechaSyncSap: string | null;
    documentoSap: string | null;
    estadoSap: string;
    usuarioOl: string | null;
  }>;
  outbound: Array<{
    idEntrega: number;
    numeroEntregaSap: string;
    pedidoVentaSap: string;
    destinatario: string;
    posicion: number;
    lote: string | null;
    cantidadSolicitada: number;
    cantidadPickeada: number;
    fechaDespacho: string;
    documentoPgi: string | null;
    estadoSap: string;
    usuarioOl: string | null;
  }>;
  ajustes: Array<{
    idAjuste: number;
    nroAjuste: string;
    tipoMovimiento: string;
    almacenOrigen: string | null;
    almacenDestino: string | null;
    lote: string | null;
    cantidad: number;
    motivo: string | null;
    fechaCreacion: string;
    fechaSyncSap: string | null;
    documentoSap: string | null;
    usuarioOl: string | null;
  }>;
  pendientesSap: Array<{
    modulo: string;
    referenciaId: number;
    folio: string;
    estadoSap: string;
    cantidad: number;
    lote: string | null;
    fechaDocumento: string;
    fechaUltimoLog: string | null;
    respuestaSap: string | null;
  }>;
}

export interface OperationsResponse {
  lineaNegocio: LineaNegocio;
  rango: { startDate: string; endDate: string };
  inbound: {
    totalPreavisos: number;
    totalRecepciones: number;
    recepcionesProcesadas: number;
    recepcionesError: number;
    recepcionesPendientes: number;
    tasaSincronizacionPct: number;
    totalUnidadesRecibidas: number;
    totalUnidadesDanadas: number;
    topProveedores: Array<{ rutProveedor: string; recepciones: number; unidadesRecibidas: number }>;
  };
  outbound: {
    pendientesPicking: number;
    pickingConfirmado: number;
    despachadasRango: number;
    atrasadasCompromiso: number;
    urgentesPendientes: number;
    unidadesSolicitadasRango: number;
    unidadesPickeadasRango: number;
    unidadesDespachadasRango: number;
    cumplimientoPickingPct: number;
    topDestinatarios: Array<{ destinatario: string; entregas: number; unidadesDespachadas: number }>;
  };
  inventario: {
    totalUnidadesMovidas: number;
    categorias: Array<{ categoria: string; lineas: number; documentos: number; unidades: number }>;
    topRutas: Array<{
      almacenOrigen: string;
      almacenDestino: string;
      tipoMovimiento: string;
      movimientos: number;
      unidades: number;
      porcentaje: number;
    }>;
    flujoDiario: Array<{ fecha: string; unidades: number }>;
  };
  saludSap: {
    colaActual: {
      totalPendientesOErrores: number;
      inboundPendientes: number;
      outboundPendientes: number;
      ajustesPendientes: number;
    };
    logsPorModulo: Array<{
      modulo: string;
      exitosos: number;
      rechazados: number;
      errores: number;
      otros: number;
      total: number;
    }>;
  };
}

export interface SnapshotsHistoryResponse {
  tablesReady: boolean;
  isCaptureRunning: boolean;
  availableDates: AvailableDateOption[];
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
  data: SnapshotHeader[];
}

export interface CompareSnapshotsResponse {
  snapshotA: SnapshotHeader;
  snapshotB: SnapshotHeader;
  totals: {
    totalRegistros: number;
    totalUnidadesA: number;
    totalUnidadesB: number;
    totalValorA: number;
    totalValorB: number;
    deltaUnidades: number;
    deltaValorCLP: number;
  };
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
  data: Array<{
    almacen: string;
    almacenNombre: string;
    codigoMaterial: string;
    libreA: number;
    calidadA: number;
    bloqueadoA: number;
    totalA: number;
    valorA: number;
    libreB: number;
    calidadB: number;
    bloqueadoB: number;
    totalB: number;
    valorB: number;
    deltaUnidades: number;
    deltaValorCLP: number;
    deltaPorc: number | null;
  }>;
}

function getUserExtraHeaders(): Record<string, string> {
  try {
    const raw = localStorage.getItem('auth_session');
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const user = parsed?.user;
    if (!user) return {};
    const roleMap: Record<string, string> = {
      admin: 'ROL_ADMIN',
      intermediacion: 'ROL_INTERMEDIACION',
      farmacias: 'ROL_FARMACIA_PRIVADA'
    };
    return {
      'x-user-role': roleMap[user.role] || user.role || '',
      'x-user-name': user.username || ''
    };
  } catch {
    return {};
  }
}

async function apiJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...getApiHeaders(getUserExtraHeaders()),
      ...(options.headers || {})
    }
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.message || `Error HTTP ${res.status}`);
  }
  return payload.data as T;
}

const BASE = `${VISOR_API_URL}/reports`;

export const reportsService = {
  getOverview(params: { linea: LineaNegocio; fecha?: string; idSnapshot?: number; days?: number }): Promise<OverviewResponse> {
    const qs = new URLSearchParams({ linea: params.linea });
    if (params.fecha) qs.set('fecha', params.fecha);
    if (params.idSnapshot) qs.set('idSnapshot', String(params.idSnapshot));
    if (params.days) qs.set('days', String(params.days));
    return apiJson<OverviewResponse>(`${BASE}/overview?${qs.toString()}`);
  },

  getReconciliation(params: {
    linea: LineaNegocio;
    fecha?: string;
    idSnapshot?: number;
    almacen?: string;
    clasificacion?: string;
    estadoGestion?: 'TODOS' | 'PENDIENTE' | 'JUSTIFICADO';
    soloDesfases?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ReconciliationResponse> {
    const qs = new URLSearchParams({ linea: params.linea });
    if (params.fecha) qs.set('fecha', params.fecha);
    if (params.idSnapshot) qs.set('idSnapshot', String(params.idSnapshot));
    if (params.almacen && params.almacen !== 'TODOS') qs.set('almacen', params.almacen);
    if (params.clasificacion && params.clasificacion !== 'TODOS') qs.set('clasificacion', params.clasificacion);
    if (params.estadoGestion && params.estadoGestion !== 'TODOS') qs.set('estadoGestion', params.estadoGestion);
    if (params.soloDesfases) qs.set('soloDesfases', 'true');
    if (params.search && params.search.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiJson<ReconciliationResponse>(`${BASE}/reconciliation?${qs.toString()}`);
  },

  saveJustification(params: {
    idConciliacion: number;
    linea: LineaNegocio;
    estadoGestion: EstadoGestionConciliacion;
    motivoGestion?: MotivoJustificacion | null;
    documentoSapRespaldo?: string | null;
    comentarioAuditor?: string | null;
  }): Promise<ReconciliationRow> {
    return apiJson<ReconciliationRow>(
      `${BASE}/reconciliation/${params.idConciliacion}/justification?linea=${encodeURIComponent(params.linea)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          linea: params.linea,
          estadoGestion: params.estadoGestion,
          motivoGestion: params.motivoGestion ?? null,
          documentoSapRespaldo: params.documentoSapRespaldo ?? null,
          comentarioAuditor: params.comentarioAuditor ?? null
        })
      }
    );
  },

  getTrace(params: {
    linea: LineaNegocio;
    almacen: string;
    material: string;
    fecha?: string;
    idSnapshot?: number;
  }): Promise<TraceResponse> {
    const qs = new URLSearchParams({ linea: params.linea });
    if (params.fecha) qs.set('fecha', params.fecha);
    if (params.idSnapshot) qs.set('idSnapshot', String(params.idSnapshot));
    return apiJson<TraceResponse>(
      `${BASE}/reconciliation/${encodeURIComponent(params.almacen)}/${encodeURIComponent(params.material)}/trace?${qs.toString()}`
    );
  },

  getOperations(params: { linea: LineaNegocio; startDate: string; endDate: string }): Promise<OperationsResponse> {
    const qs = new URLSearchParams({
      linea: params.linea,
      startDate: params.startDate,
      endDate: params.endDate
    });
    return apiJson<OperationsResponse>(`${BASE}/operations?${qs.toString()}`);
  },

  getSnapshots(params: { linea: LineaNegocio; page?: number; limit?: number }): Promise<SnapshotsHistoryResponse> {
    const qs = new URLSearchParams({ linea: params.linea });
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiJson<SnapshotsHistoryResponse>(`${BASE}/snapshots?${qs.toString()}`);
  },

  compareSnapshots(params: {
    linea: LineaNegocio;
    fechaA: string;
    fechaB: string;
    almacen?: string;
    search?: string;
    soloConDiferencia?: boolean;
    page?: number;
    limit?: number;
  }): Promise<CompareSnapshotsResponse> {
    const qs = new URLSearchParams({
      linea: params.linea,
      fechaA: params.fechaA,
      fechaB: params.fechaB
    });
    if (params.almacen && params.almacen !== 'TODOS') qs.set('almacen', params.almacen);
    if (params.search && params.search.trim()) qs.set('search', params.search.trim());
    if (params.soloConDiferencia) qs.set('soloConDiferencia', 'true');
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiJson<CompareSnapshotsResponse>(`${BASE}/snapshots/compare?${qs.toString()}`);
  },

  runSnapshot(params: { linea: LineaNegocio | 'AMBAS'; observaciones?: string }): Promise<any> {
    return apiJson<any>(`${BASE}/snapshots/run`, {
      method: 'POST',
      body: JSON.stringify(params)
    });
  },

  async downloadDailyExcel(params: { linea: LineaNegocio; fecha?: string; idSnapshot?: number }): Promise<void> {
    const qs = new URLSearchParams({ linea: params.linea });
    if (params.fecha) qs.set('fecha', params.fecha);
    if (params.idSnapshot) qs.set('idSnapshot', String(params.idSnapshot));

    const res = await fetch(`${BASE}/daily-export?${qs.toString()}`, {
      headers: getApiHeaders(getUserExtraHeaders())
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.message || `Error al descargar Excel (HTTP ${res.status})`);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || `Informe_Diario_${params.linea}_${params.fecha || 'actual'}.xlsx`;

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }
};

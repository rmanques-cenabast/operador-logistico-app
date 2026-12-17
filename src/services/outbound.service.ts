import { VISOR_API_URL, getApiHeaders } from '../config/api';

const OUTBOUND_API_URL = `${VISOR_API_URL}/outbound`;

export interface OutboundDelivery {
  IdEntrega: number;
  Numero_Entrega_SAP: string;
  Pedido_Venta_SAP: string;
  Destinatario: string;
  Direccion_Destino: string;
  Comuna: string;
  Ciudad: string;
  Prioridad: 'URGENTE' | 'ALTA' | 'NORMAL';
  Fecha_Creacion: string;
  Fecha_Compromiso: string;
  Estado: 'PENDIENTE_PICKING' | 'EN_PICKING' | 'PICKING_CONFIRMADO' | 'DTE_EMITIDO' | 'DESPACHADO';
  Folio_DTE: string | null;
  Estado_SAP: 'PENDIENTE' | 'SINCRONIZADO' | 'ERROR';
  Documento_SAP_PGI: string | null;
  Usuario_OL: string | null;
  Observaciones: string | null;
  Fecha_Picking: string | null;
  Fecha_Despacho: string | null;
  Canal?: string;
  Organizacion_Venta?: string;
  Tipo_Destinatario?: string;
  Codigo_Destinatario?: string | null;
  Solicitante?: string | null;
  Doc_Modelo?: string | null;
  SM?: 'A' | 'B' | 'C';
  TotalItems: number;
  TotalCantidadSolicitada: number;
  TotalCantidadPickeada: number;
}

export interface OutboundItem {
  IdDetalle: number;
  IdEntrega: number;
  Posicion: number;
  Codigo_Material: string;
  Descripcion_Material: string;
  Cantidad_Solicitada: number;
  Cantidad_Pickeada: number;
  Unidad_Medida: string;
  Lote_SAP: string | null;
  Fecha_Vencimiento: string | null;
  Estado_Item: 'PENDIENTE' | 'PICKEADO';
}

export interface OutboundMetrics {
  PendientesPicking: number;
  EnPicking: number;
  PickingConfirmado: number;
  DespachadosTotal: number;
  Urgentes: number;
}

const parseJsonSafe = async (res: Response, fallbackMsg: string) => {
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Error HTTP ${res.status}: ${fallbackMsg}`);
  }
  if (!res.ok) {
    throw new Error(json?.message || `Error HTTP ${res.status}: ${fallbackMsg}`);
  }
  return json;
};

export const OutboundService = {
  getMetrics: async (canal?: string): Promise<OutboundMetrics> => {
    const query = new URLSearchParams();
    if (canal && canal !== 'TODOS') query.set('canal', canal);
    const url = query.toString() ? `${OUTBOUND_API_URL}/metrics?${query.toString()}` : `${OUTBOUND_API_URL}/metrics`;

    const res = await fetch(url, {
      headers: getApiHeaders()
    });
    const json = await parseJsonSafe(res, 'Error al cargar métricas de salidas');
    return json.data || {
      PendientesPicking: 0,
      EnPicking: 0,
      PickingConfirmado: 0,
      DespachadosTotal: 0,
      Urgentes: 0
    };
  },

  getDeliveries: async (params: {
    page?: number;
    limit?: number;
    status?: string;
    prioridad?: string;
    canal?: string;
    tipoDestinatario?: string;
    search?: string;
  } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status && params.status !== 'TODOS') query.set('status', params.status);
    if (params.prioridad && params.prioridad !== 'TODOS') query.set('prioridad', params.prioridad);
    if (params.canal && params.canal !== 'TODOS') query.set('canal', params.canal);
    if (params.tipoDestinatario && params.tipoDestinatario !== 'TODOS') query.set('tipoDestinatario', params.tipoDestinatario);
    if (params.search) query.set('search', params.search);

    const res = await fetch(`${OUTBOUND_API_URL}/deliveries?${query.toString()}`, {
      headers: getApiHeaders()
    });
    return await parseJsonSafe(res, 'Error al cargar entregas de salida');
  },

  getDeliveryById: async (id: number | string): Promise<OutboundDelivery & { lineas: OutboundItem[] }> => {
    const res = await fetch(`${OUTBOUND_API_URL}/deliveries/${id}`, {
      headers: getApiHeaders()
    });
    const json = await parseJsonSafe(res, 'Error al obtener detalle de entrega');
    if (json.status !== 'success') {
      throw new Error(json.message || 'Error al obtener detalle de entrega');
    }
    return json.data;
  },

  confirmPicking: async (id: number | string, items: Array<{
    idDetalle: number;
    cantidadPickeada: number;
    loteSap: string;
    fechaVencimiento?: string | null;
  }>, usuario: string = 'OPERADOR_BODEGA') => {
    const res = await fetch(`${OUTBOUND_API_URL}/deliveries/${id}/picking`, {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({ items, usuario })
    });
    const json = await res.json();
    if (json.status !== 'success') {
      throw new Error(json.message || 'Error al registrar pickeo');
    }
    return json;
  },

  syncFromSap: async (fechaDesde?: string, fechaHasta?: string, canal?: string) => {
    const params = new URLSearchParams();
    if (fechaDesde) params.set('fechaDesde', fechaDesde);
    if (fechaHasta) params.set('fechaHasta', fechaHasta);
    if (canal && canal !== 'TODOS') params.set('canal', canal);

    const res = await fetch(`${OUTBOUND_API_URL}/sync-sap?${params.toString()}`, {
      method: 'POST',
      headers: getApiHeaders()
    });
    const json = await res.json();
    if (json.status !== 'success') {
      throw new Error(json.message || 'Error al sincronizar con SAP');
    }
    return json;
  },

  retryDispatchToSap: async (id: number | string) => {
    const res = await fetch(`${OUTBOUND_API_URL}/deliveries/${id}/dispatch`, {
      method: 'POST',
      headers: getApiHeaders()
    });
    const text = await res.text();
    let json: any = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Error HTTP ${res.status} al reintentar envío a SAP`);
    }
    if (!res.ok || json.status !== 'success') {
      throw new Error(json.message || `Error HTTP ${res.status} al contabilizar en SAP`);
    }
    return json;
  }
};

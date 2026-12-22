import { ClasificacionConciliacion } from '../../services/reportsService';

export interface ClassificationMeta {
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  border: string;
  dot: string;
}

export const CLASSIFICATION_META: Record<ClasificacionConciliacion, ClassificationMeta> = {
  QUIEBRE: {
    label: 'Quiebre de stock',
    shortLabel: 'Quiebre',
    bg: '#fef2f2',
    text: '#991b1b',
    border: '#fecaca',
    dot: '#dc2626'
  },
  FALTANTE_NO_EXPLICADO: {
    label: 'Faltante no explicado',
    shortLabel: 'Faltante',
    bg: '#fff1f2',
    text: '#9f1239',
    border: '#fecdd3',
    dot: '#e11d48'
  },
  DESFASE_PENDIENTE_SAP: {
    label: 'Desfase pendiente SAP',
    shortLabel: 'Pend. SAP',
    bg: '#fffbeb',
    text: '#92400e',
    border: '#fde68a',
    dot: '#d97706'
  },
  SOBRANTE_NO_EXPLICADO: {
    label: 'Sobrante no explicado',
    shortLabel: 'Sobrante',
    bg: '#f5f3ff',
    text: '#6d28d9',
    border: '#ddd6fe',
    dot: '#7c3aed'
  },
  RIESGO_QUIEBRE: {
    label: 'Riesgo de quiebre',
    shortLabel: 'Riesgo quiebre',
    bg: '#fff7ed',
    text: '#9a3412',
    border: '#fed7aa',
    dot: '#ea580c'
  },
  AUMENTO_ATIPICO: {
    label: 'Aumento atípico',
    shortLabel: 'Aum. atípico',
    bg: '#eff6ff',
    text: '#1e40af',
    border: '#bfdbfe',
    dot: '#2563eb'
  },
  VARIACION_EXPLICADA: {
    label: 'Variación explicada',
    shortLabel: 'Cuadrado',
    bg: '#ecfdf5',
    text: '#065f46',
    border: '#a7f3d0',
    dot: '#059669'
  },
  LINEA_BASE: {
    label: 'Línea base',
    shortLabel: 'Línea base',
    bg: '#f1f5f9',
    text: '#334155',
    border: '#cbd5e1',
    dot: '#64748b'
  },
  SIN_CAMBIOS: {
    label: 'Sin cambios',
    shortLabel: 'Sin cambios',
    bg: '#f8fafc',
    text: '#475569',
    border: '#e2e8f0',
    dot: '#94a3b8'
  }
};

export function formatCLP(value: number | null | undefined): string {
  const num = Number(value || 0);
  const absFormatted = Math.round(Math.abs(num)).toLocaleString('es-CL');
  return num < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

export function formatSignedCLP(value: number | null | undefined): string {
  const num = Number(value || 0);
  if (num === 0) return '$0';
  const absFormatted = Math.round(Math.abs(num)).toLocaleString('es-CL');
  return num > 0 ? `+$${absFormatted}` : `-$${absFormatted}`;
}

export function formatQty(value: number | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString('es-CL', { maximumFractionDigits: 3 });
}

export function formatSignedQty(value: number | null | undefined): string {
  const num = Number(value || 0);
  if (Math.abs(num) < 0.0005) return '0';
  const formatted = Math.abs(num).toLocaleString('es-CL', { maximumFractionDigits: 3 });
  return num > 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

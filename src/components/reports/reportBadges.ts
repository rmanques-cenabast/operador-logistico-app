import { ClasificacionConciliacion } from '../../services/reportsService';

export interface ClassificationMeta {
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  border: string;
}

export const CLASSIFICATION_META: Record<ClasificacionConciliacion, ClassificationMeta> = {
  QUIEBRE: {
    label: 'Quiebre de Stock',
    shortLabel: 'Quiebre',
    bg: '#fef2f2',
    text: '#b91c1c',
    border: '#fecaca'
  },
  FALTANTE_NO_EXPLICADO: {
    label: 'Faltante No Explicado',
    shortLabel: 'Faltante',
    bg: '#fff1f2',
    text: '#be123c',
    border: '#fecdd3'
  },
  DESFASE_PENDIENTE_SAP: {
    label: 'Desfase Pendiente SAP',
    shortLabel: 'Pend. SAP',
    bg: '#fffbeb',
    text: '#b45309',
    border: '#fde68a'
  },
  SOBRANTE_NO_EXPLICADO: {
    label: 'Sobrante No Explicado',
    shortLabel: 'Sobrante',
    bg: '#faf5ff',
    text: '#7e22ce',
    border: '#e9d5ff'
  },
  RIESGO_QUIEBRE: {
    label: 'Riesgo de Quiebre',
    shortLabel: 'Riesgo Quiebre',
    bg: '#fff7ed',
    text: '#c2410c',
    border: '#fed7aa'
  },
  AUMENTO_ATIPICO: {
    label: 'Aumento Atípico',
    shortLabel: 'Aum. Atípico',
    bg: '#eff6ff',
    text: '#1d4ed8',
    border: '#bfdbfe'
  },
  VARIACION_EXPLICADA: {
    label: 'Variación Explicada',
    shortLabel: 'Cuadrado',
    bg: '#ecfdf5',
    text: '#047857',
    border: '#a7f3d0'
  },
  LINEA_BASE: {
    label: 'Línea Base',
    shortLabel: 'Línea Base',
    bg: '#f1f5f9',
    text: '#334155',
    border: '#cbd5e1'
  },
  SIN_CAMBIOS: {
    label: 'Sin Cambios',
    shortLabel: 'Sin Cambios',
    bg: '#f8fafc',
    text: '#64748b',
    border: '#e2e8f0'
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

/**
 * Configuración centralizada de endpoints de la API
 * Permite configurar VITE_API_BASE_URL y VITE_API_KEY en archivos .env para cambiar entre Local, Desarrollo y Producción
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:3000' : 'https://apiweb-dev.cenabast.cl/operador-logistico-api');
export const API_URL = `${API_BASE_URL}/api/v1`;
export const VISOR_API_URL = `${API_URL}/visor`;
export const API_KEY = import.meta.env.VITE_API_KEY || 'cenabast_admin_key_2024';

const normalizeBaseUrl = (url: string) => url.trim().replace(/\/+$/, '');

const isLocalApi = (url: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

const DEFAULT_LOCAL_DOCUMENT_FALLBACKS = [
  'https://apiweb-dev.cenabast.cl/operador-logistico-api',
  'https://apiweb-qa.cenabast.cl/operador-logistico-api'
];

/**
 * URLs alternativas (Dev / QA) para recuperar archivos físicos de facturas cuando no existen en disco local.
 * Configurable vía VITE_DOCUMENT_FALLBACK_URLS (separadas por coma).
 */
export const DOCUMENT_FALLBACK_BASE_URLS: string[] = (() => {
  const envRaw = String(import.meta.env.VITE_DOCUMENT_FALLBACK_URLS || '').trim();
  const rawList: string[] = envRaw
    ? envRaw.split(',').map((u: string) => normalizeBaseUrl(u)).filter(Boolean)
    : (import.meta.env.DEV || isLocalApi(API_BASE_URL) ? DEFAULT_LOCAL_DOCUMENT_FALLBACKS : []);

  const primaryNormalized = normalizeBaseUrl(API_BASE_URL);
  return Array.from(new Set<string>(rawList)).filter((u) => u !== primaryNormalized);
})();

export interface DocumentCandidateSource {
  label: string;
  isFallback: boolean;
  fileUrl: string;
  downloadUrl: string;
}

const getSourceLabel = (baseUrl: string): string => {
  if (isLocalApi(baseUrl)) return 'API Local';
  if (/apiweb-qa/i.test(baseUrl)) return 'API QA';
  if (/apiweb-dev/i.test(baseUrl)) return 'API Dev';
  return 'API Remota';
};

export const getDocumentFileCandidates = (
  documentId: number | string,
  token?: string | null
): DocumentCandidateSource[] => {
  const authQuery = token ? `token=${encodeURIComponent(token)}` : '';
  const allBases = [normalizeBaseUrl(API_BASE_URL), ...DOCUMENT_FALLBACK_BASE_URLS];

  return allBases.map((base, index) => {
    const endpoint = `${base}/api/v1/visor/inbound/documents/file/${encodeURIComponent(String(documentId))}`;
    return {
      label: getSourceLabel(base),
      isFallback: index > 0,
      fileUrl: `${endpoint}${authQuery ? `?${authQuery}` : ''}`,
      downloadUrl: `${endpoint}?download=true${authQuery ? `&${authQuery}` : ''}`
    };
  });
};

export const getApiHeaders = (extraHeaders: Record<string, string> = {}): HeadersInit => {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('cenabast_token') || sessionStorage.getItem('cenabast_token')) : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
    ...extraHeaders
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// Interceptor global para detectar respuestas 401 Unauthorized de IAM CENABAST
if (typeof window !== 'undefined' && !(window as any).__api_fetch_intercepted) {
  (window as any).__api_fetch_intercepted = true;
  const originalFetch = window.fetch;
  const primaryBase = normalizeBaseUrl(API_BASE_URL);
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    if (response.status === 401) {
      const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || '';
      const isPrimaryRequest = !url || url.startsWith(primaryBase) || url.startsWith('/');
      // Excluir endpoint de login y consultas a URLs de respaldo (Dev/QA) para no cerrar sesión indebidamente
      if (isPrimaryRequest && !url.includes('/auth/login')) {
        window.dispatchEvent(new CustomEvent('auth:expired'));
      }
    }
    return response;
  };
}


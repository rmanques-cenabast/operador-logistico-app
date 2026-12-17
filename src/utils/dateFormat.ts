export interface DbDateTimeParts {
  year: string;
  month: string;
  day: string;
  hours: string;
  minutes: string;
  seconds: string;
  hasTime: boolean;
}

const ISO_OR_SQL_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/**
 * Extrae fecha y hora literales desde un valor proveniente de SQL Server,
 * ignorando cualquier sufijo 'Z' o conversión de zona horaria del navegador.
 * SQL Server almacena con GETDATE() en hora oficial de Chile (verano UTC-3 / invierno UTC-4).
 */
export const extractDbDateTimeParts = (
  value?: string | Date | null
): DbDateTimeParts | null => {
  if (!value) return null;

  const raw =
    value instanceof Date ? value.toISOString() : String(value).trim();
  if (!raw) return null;

  const match = raw.match(ISO_OR_SQL_REGEX);
  if (match) {
    const [, year, month, day, hh, mm, ss] = match;
    return {
      year,
      month,
      day,
      hours: hh ?? '00',
      minutes: mm ?? '00',
      seconds: ss ?? '00',
      hasTime: Boolean(hh && mm),
    };
  }

  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return null;

  return {
    year: String(parsed.getFullYear()),
    month: String(parsed.getMonth() + 1).padStart(2, '0'),
    day: String(parsed.getDate()).padStart(2, '0'),
    hours: String(parsed.getHours()).padStart(2, '0'),
    minutes: String(parsed.getMinutes()).padStart(2, '0'),
    seconds: String(parsed.getSeconds()).padStart(2, '0'),
    hasTime: true,
  };
};

/**
 * Formatea una fecha de SQL Server como DD-MM-YYYY sin desfase de zona horaria.
 */
export const formatDbDate = (
  value?: string | Date | null,
  fallback = '-'
): string => {
  const parts = extractDbDateTimeParts(value);
  if (!parts) return fallback;
  return `${parts.day}-${parts.month}-${parts.year}`;
};

/**
 * Formatea la hora de SQL Server como HH:mm (o HH:mm:ss) sin desfase de zona horaria.
 */
export const formatDbTime = (
  value?: string | Date | null,
  includeSeconds = false
): string => {
  const parts = extractDbDateTimeParts(value);
  if (!parts || !parts.hasTime) return '';
  return includeSeconds
    ? `${parts.hours}:${parts.minutes}:${parts.seconds}`
    : `${parts.hours}:${parts.minutes}`;
};

/**
 * Convierte un timestamp de SQL Server (con o sin sufijo 'Z') en un objeto Date local
 * preservando la fecha y hora literales registradas en BD, para filtros y agrupaciones.
 */
export const parseDbDateLocal = (value?: string | Date | null): Date | null => {
  const parts = extractDbDateTimeParts(value);
  if (!parts) return null;
  const d = new Date(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hours),
    Number(parts.minutes),
    Number(parts.seconds)
  );
  return isNaN(d.getTime()) ? null : d;
};

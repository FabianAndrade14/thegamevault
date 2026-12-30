/** Search and duplicate comparison: accent, case and punctuation insensitive. */
export function normalizeGameText(value: string): string {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
}

export function hasSameGame(
  a: { name: string; platformName: string },
  b: { name: string; platformName: string }
): boolean {
  return normalizeGameText(a.name) === normalizeGameText(b.name)
    && normalizeGameText(a.platformName) === normalizeGameText(b.platformName);
}

export function isHttpUrl(value: string | null | undefined): boolean {
  if (!value || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

export function toDateInput(value: Date): string {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'),
    String(value.getDate()).padStart(2, '0')].join('-');
}

/** Parse a calendar date at local noon to avoid UTC date-input shifts. */
export function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T12:00:00');
  return Number.isFinite(date.getTime()) && toDateInput(date) === value ? date : null;
}

export function formatCop(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value)
    : 'Sin registrar';
}

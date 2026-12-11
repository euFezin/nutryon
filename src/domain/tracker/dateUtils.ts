import type { ISODateString } from '@/domain/types';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function toLocalISODate(date: Date = new Date()): ISODateString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const candidate = new Date(y, m - 1, d);
  return (
    candidate.getFullYear() === y &&
    candidate.getMonth() === m - 1 &&
    candidate.getDate() === d
  );
}

export function shiftISODate(dateStr: ISODateString, deltaDays: number): ISODateString {
  const [y, m, d] = dateStr.split('-').map(Number);
  const shifted = new Date(y, m - 1, d + deltaDays);
  return toLocalISODate(shifted);
}

/**
 * Calcula a diferença exata em dias de calendário (`laterDate - earlierDate`)
 * usando UTC puro para evitar distorções em transições de horário de verão (DST).
 */
export function diffISODays(earlierDate: ISODateString, laterDate: ISODateString): number {
  const [y1, m1, d1] = earlierDate.split('-').map(Number);
  const [y2, m2, d2] = laterDate.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000);
}

export function formatPtBrDisplayDate(dateStr: ISODateString): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

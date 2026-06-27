// Date utilities using native Intl — no moment.js timezone footguns

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function startOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1);
}

export function endOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}

export function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

export function isLongTerm(acquiredDate: Date, soldDate = new Date()): boolean {
  const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
  return soldDate.getTime() - acquiredDate.getTime() >= msPerYear;
}

export function formatDate(date: Date, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateISO(date: Date): string {
  return date.toISOString().split("T")[0] ?? "";
}

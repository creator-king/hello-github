import Decimal from "decimal.js";

// Configure Decimal for financial precision
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

// All monetary arithmetic must go through these helpers.
// Never use JS floats for money — 0.1 + 0.2 !== 0.3

export function add(a: string, b: string): string {
  return new Decimal(a).plus(b).toFixed(2);
}

export function subtract(a: string, b: string): string {
  return new Decimal(a).minus(b).toFixed(2);
}

export function multiply(a: string, b: string): string {
  return new Decimal(a).times(b).toFixed(2);
}

export function divide(a: string, b: string): string {
  return new Decimal(a).dividedBy(b).toFixed(2);
}

export function percentage(value: string, total: string): string {
  if (new Decimal(total).isZero()) return "0.00";
  return new Decimal(value).dividedBy(total).times(100).toFixed(2);
}

export function format(amount: string, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(parseFloat(amount));
}

export function isPositive(amount: string): boolean {
  return new Decimal(amount).greaterThan(0);
}

export function isNegative(amount: string): boolean {
  return new Decimal(amount).lessThan(0);
}

export function abs(amount: string): string {
  return new Decimal(amount).abs().toFixed(2);
}

export function sum(amounts: string[]): string {
  return amounts.reduce((acc, v) => new Decimal(acc).plus(v).toFixed(2), "0.00");
}

export function gainLossPercent(costBasis: string, currentValue: string): string {
  if (new Decimal(costBasis).isZero()) return "0.00";
  return new Decimal(currentValue)
    .minus(costBasis)
    .dividedBy(new Decimal(costBasis).abs())
    .times(100)
    .toFixed(2);
}

/**
 * Money helpers. Amounts are always integer minor units (fils, paise, cents).
 * Floats only appear when converting between currencies for an "≈ approx" total.
 */

export interface CurrencyInfo {
  code: string;
  name: string;
  /** Short country/region name used to label groups of accounts and pots, e.g. "UAE". */
  region: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'AED', name: 'UAE dirham', region: 'UAE' },
  { code: 'INR', name: 'Indian rupee', region: 'India' },
  { code: 'SAR', name: 'Saudi riyal', region: 'Saudi Arabia' },
  { code: 'QAR', name: 'Qatari riyal', region: 'Qatar' },
  { code: 'KWD', name: 'Kuwaiti dinar', region: 'Kuwait' },
  { code: 'OMR', name: 'Omani rial', region: 'Oman' },
  { code: 'BHD', name: 'Bahraini dinar', region: 'Bahrain' },
  { code: 'PKR', name: 'Pakistani rupee', region: 'Pakistan' },
  { code: 'BDT', name: 'Bangladeshi taka', region: 'Bangladesh' },
  { code: 'LKR', name: 'Sri Lankan rupee', region: 'Sri Lanka' },
  { code: 'NPR', name: 'Nepalese rupee', region: 'Nepal' },
  { code: 'PHP', name: 'Philippine peso', region: 'Philippines' },
  { code: 'EGP', name: 'Egyptian pound', region: 'Egypt' },
  { code: 'USD', name: 'US dollar', region: 'USA' },
  { code: 'EUR', name: 'Euro', region: 'Euro area' },
  { code: 'GBP', name: 'British pound', region: 'UK' },
];

/** "UAE", "India"… or the code itself for an unknown currency. */
export function currencyRegion(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.region ?? code;
}

/** Label for a group of accounts/pots in one currency: "UAE · AED". */
export function currencyGroupLabel(code: string): string {
  const region = currencyRegion(code);
  return region === code ? code : `${region} · ${code}`;
}

const digitsCache = new Map<string, number>();
const formatCache = new Map<string, Intl.NumberFormat>();

/** Number of minor-unit digits for a currency (AED 2, KWD 3, JPY 0). */
export function minorDigits(currency: string): number {
  const cached = digitsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits: number;
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  digitsCache.set(currency, digits);
  return digits;
}

function formatter(currency: string, digits: number): Intl.NumberFormat {
  const key = `${currency}:${digits}`;
  let f = formatCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'symbol',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatCache.set(key, f);
  }
  return f;
}

/** Converts minor units to a major-unit number for display/conversion only. */
export function toMajor(minor: number, currency: string): number {
  return minor / 10 ** minorDigits(currency);
}

export interface FormatOptions {
  /** Prefix positive amounts with "+". */
  signed?: boolean;
  /** Drop the fraction when it is zero (e.g. AED 1,200). */
  trimZeroFraction?: boolean;
}

export function formatMoney(minor: number, currency: string, opts: FormatOptions = {}): string {
  const digits = minorDigits(currency);
  const showDigits = opts.trimZeroFraction && minor % 10 ** digits === 0 ? 0 : digits;
  const text = formatter(currency, showDigits).format(minor / 10 ** digits);
  return opts.signed && minor > 0 ? `+${text}` : text;
}

/** Plain decimal string for editing inputs, e.g. 123450 AED → "1234.50". */
export function toInputString(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  const negative = minor < 0;
  const abs = Math.abs(Math.trunc(minor));
  const whole = Math.floor(abs / 10 ** digits);
  const frac = abs % 10 ** digits;
  const fracText = digits > 0 ? `.${String(frac).padStart(digits, '0')}` : '';
  return `${negative ? '-' : ''}${whole}${fracText}`;
}

/**
 * Parses user text into minor units without float math.
 * Accepts "1,234.5", "1234", ".5", "-20". Returns null when invalid.
 */
export function parseMoney(text: string, currency: string): number | null {
  const digits = minorDigits(currency);
  const cleaned = text.replace(/[\s,]/g, '');
  const match = /^(-)?(\d*)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return null;
  const [, sign, wholePart = '', fracPart = ''] = match;
  if (wholePart === '' && fracPart === '') return null;
  if (fracPart.length > digits) return null;
  const whole = wholePart === '' ? 0 : Number(wholePart);
  const frac = Number(fracPart.padEnd(digits, '0') || '0');
  const value = whole * 10 ** digits + frac;
  if (!Number.isSafeInteger(value)) return null;
  return sign ? -value : value;
}

/** Converts an amount using a major-unit rate (1 FROM = rate TO). Result is rounded minor units. */
export function convertMinor(minor: number, from: string, to: string, rate: number): number {
  if (from === to) return minor;
  return Math.round((minor / 10 ** minorDigits(from)) * rate * 10 ** minorDigits(to));
}

/** Effective major-unit rate given the amount sent and the amount received. */
export function effectiveRate(sentMinor: number, from: string, receivedMinor: number, to: string): number {
  if (sentMinor === 0) return 0;
  return toMajor(receivedMinor, to) / toMajor(sentMinor, from);
}

export function formatRate(rate: number): string {
  return rate.toLocaleString(undefined, { maximumFractionDigits: rate < 1 ? 6 : 4 });
}

export function sumMinor(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Keeps typed text a valid amount for the currency: digits and one decimal point,
 * at most the currency's decimal places. A comma is read as the decimal point.
 */
export function cleanAmount(raw: string, currency: string): string {
  const digits = minorDigits(currency);
  let text = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const dot = text.indexOf('.');
  if (dot !== -1) text = text.slice(0, dot + 1) + text.slice(dot + 1).replace(/\./g, '');
  let [whole = '', frac] = text.split('.');
  whole = whole.replace(/^0+(?=\d)/, '').slice(0, 9);
  if (digits === 0 || frac === undefined) return whole;
  frac = frac.slice(0, digits);
  return `${whole || '0'}.${frac}`;
}

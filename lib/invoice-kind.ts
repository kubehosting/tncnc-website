export const INVOICE_KINDS = ["QUOTATION", "TAX_INVOICE", "PROFORMA"] as const;
export type DocumentKind = (typeof INVOICE_KINDS)[number];

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

export function asInvoiceKind(value: unknown): DocumentKind | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const normalized = value.trim().toUpperCase();
  return (INVOICE_KINDS as readonly string[]).includes(normalized)
    ? (normalized as DocumentKind)
    : undefined;
}

export function documentPrefix(kind: DocumentKind) {
  if (kind === "QUOTATION") {
    return "QT";
  }
  if (kind === "PROFORMA") {
    return "PI";
  }
  return "INV";
}

export function documentTitle(kind: DocumentKind) {
  if (kind === "QUOTATION") {
    return "QUOTE";
  }
  if (kind === "PROFORMA") {
    return "PROFORMA INVOICE";
  }
  return "TAX INVOICE";
}

export function documentNoun(kind: DocumentKind) {
  if (kind === "QUOTATION") {
    return "quotation";
  }
  if (kind === "PROFORMA") {
    return "proforma invoice";
  }
  return "tax invoice";
}

export function defaultPaymentTerms(kind: DocumentKind) {
  if (kind === "TAX_INVOICE") {
    return "100% against delivery";
  }
  return "100% Advance";
}

export function defaultTaxRate(kind: DocumentKind) {
  return kind === "PROFORMA" ? 0 : 18;
}

export function kindDeductsStock(kind: DocumentKind) {
  return kind === "TAX_INVOICE";
}

/** Indian financial year label, e.g. Apr 2026–Mar 2027 → 26-2027 */
export function financialYearLabel(date: Date) {
  const year = date.getFullYear();
  const startYear = date.getMonth() >= 3 ? year : year - 1;
  return `${String(startYear).slice(-2)}-${startYear + 1}`;
}

export function documentNumberPrefix(kind: DocumentKind, issuedAt = new Date()) {
  return `${documentPrefix(kind)}-${financialYearLabel(issuedAt)}-`;
}

export function isIntraState(placeOfSupply: string, sellerGstin: string) {
  const sellerState = sellerGstin.replace(/\s/g, "").slice(0, 2);
  const place = placeOfSupply.trim();
  if (sellerState && new RegExp(`\\b${sellerState}\\b`).test(place)) {
    return true;
  }
  if (/tamil\s*nadu/i.test(place) && (sellerState === "33" || !sellerState)) {
    return true;
  }
  return sellerState === "33" && /\(33\)/.test(place);
}

export function gstSplit(taxRate: number, intra: boolean) {
  if (taxRate <= 0) {
    return { intra, cgst: 0, sgst: 0, igst: 0 };
  }
  if (intra) {
    const half = Math.round((taxRate / 2) * 100) / 100;
    return { intra: true, cgst: half, sgst: taxRate - half, igst: 0 };
  }
  return { intra: false, cgst: 0, sgst: 0, igst: taxRate };
}

export function formatInr(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDocDate(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

function twoDigits(n: number) {
  if (n < 20) {
    return ONES[n];
  }
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]}-${ONES[one]}` : TENS[ten];
}

function threeDigits(n: number) {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  if (hundred && rest) {
    return `${ONES[hundred]} Hundred ${twoDigits(rest)}`;
  }
  if (hundred) {
    return `${ONES[hundred]} Hundred`;
  }
  return twoDigits(rest);
}

function integerInWords(n: number) {
  if (n === 0) {
    return "Zero";
  }
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const hundred = n % 1000;
  const parts: string[] = [];
  if (crore) {
    parts.push(`${threeDigits(crore)} Crore`);
  }
  if (lakh) {
    parts.push(`${threeDigits(lakh)} Lakh`);
  }
  if (thousand) {
    parts.push(`${threeDigits(thousand)} Thousand`);
  }
  if (hundred) {
    parts.push(threeDigits(hundred));
  }
  return parts.join(" ");
}

export function amountInWords(value: number) {
  const safe = Math.round(Math.abs(value) * 100) / 100;
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const rupeeWords = integerInWords(rupees);
  if (paise) {
    return `Indian Rupee ${rupeeWords} and Paise ${twoDigits(paise)} Only`;
  }
  return `Indian Rupee ${rupeeWords} Only`;
}

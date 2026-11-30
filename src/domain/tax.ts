import { DOCUMENT_TYPE_OPTIONS, IGV_RATE } from './constants.ts';
import type { DocumentType, ExpenseInput } from './types.ts';

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatPEN(amount: number): string {
  const safe = Number.isFinite(amount) ? roundCurrency(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const withCommas = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}S/ ${withCommas}.${decPart ?? '00'}`;
}

export function shouldDefaultIgvIncluded(documentType: DocumentType): boolean {
  return DOCUMENT_TYPE_OPTIONS.find((d) => d.value === documentType)?.defaultIgv ?? false;
}

export function calculateTaxFromTotal(
  total: number,
  igvIncluded: boolean,
): { subtotal: number; igv: number; total: number; igvIncluded: boolean } {
  const cleanTotal = Math.max(0, roundCurrency(total));
  if (cleanTotal === 0) {
    return { subtotal: 0, igv: 0, total: 0, igvIncluded: false };
  }
  if (!igvIncluded) {
    return {
      subtotal: cleanTotal,
      igv: 0,
      total: cleanTotal,
      igvIncluded: false,
    };
  }
  const subtotal = roundCurrency(cleanTotal / (1 + IGV_RATE));
  const igv = roundCurrency(cleanTotal - subtotal);
  return {
    subtotal,
    igv,
    total: cleanTotal,
    igvIncluded: igv > 0,
  };
}

export function recalculateWithManualIgv(
  total: number,
  manualIgv: number,
): { subtotal: number; igv: number; total: number; igvIncluded: boolean } {
  const cleanTotal = Math.max(0, roundCurrency(total));
  const cleanIgv = Math.min(cleanTotal, Math.max(0, roundCurrency(manualIgv)));
  const subtotal = roundCurrency(cleanTotal - cleanIgv);
  return {
    subtotal,
    igv: cleanIgv,
    total: cleanTotal,
    igvIncluded: cleanIgv > 0,
  };
}

export function validateRuc(rucInput: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = rucInput.replace(/\s+/g, '').trim();
  if (!normalized) {
    return { valid: true, normalized: '' };
  }
  if (!/^(10|20)\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'El RUC debe tener 11 dígitos e iniciar con 10 o 20.',
    };
  }
  return { valid: true, normalized };
}

export interface ValidationErrors {
  date?: string;
  merchantName?: string;
  ruc?: string;
  categoryId?: string;
  total?: string;
  igv?: string;
}

export function validateExpenseInput(input: ExpenseInput): {
  valid: boolean;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = 'Ingresa una fecha válida (AAAA-MM-DD).';
  }

  if (!input.merchantName.trim() && !input.description.trim()) {
    errors.merchantName = 'Indica el comercio o una descripción del gasto.';
  }

  const rucCheck = validateRuc(input.ruc);
  if (!rucCheck.valid) {
    errors.ruc = rucCheck.error;
  }

  if (!input.categoryId.trim()) {
    errors.categoryId = 'Selecciona una categoría.';
  }

  if (!Number.isFinite(input.total) || input.total <= 0) {
    errors.total = 'El monto total debe ser mayor a S/ 0.00.';
  }

  if (!Number.isFinite(input.igv) || input.igv < 0 || input.igv > input.total) {
    errors.igv = 'El IGV debe estar entre S/ 0.00 y el monto total.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

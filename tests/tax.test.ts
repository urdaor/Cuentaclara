import { describe, expect, it } from 'vitest';
import {
  calculateTaxFromTotal,
  formatPEN,
  recalculateWithManualIgv,
  shouldDefaultIgvIncluded,
  validateExpenseInput,
  validateRuc,
} from '../src/domain/tax.ts';

describe('tax and Peruvian RUC engine', () => {
  it('calculates 18% IGV and subtotal from exact S/ 118.00 total', () => {
    const result = calculateTaxFromTotal(118, true);
    expect(result).toEqual({
      subtotal: 100,
      igv: 18,
      total: 118,
      igvIncluded: true,
    });
  });

  it('prevents 1-cent rounding drift so subtotal + igv === total', () => {
    const result = calculateTaxFromTotal(100, true);
    expect(result.subtotal).toBe(84.75);
    expect(result.igv).toBe(15.25);
    expect(Number((result.subtotal + result.igv).toFixed(2))).toBe(100);
  });

  it('handles exempt / Sin IGV amounts cleanly', () => {
    expect(calculateTaxFromTotal(64.5, false)).toEqual({
      subtotal: 64.5,
      igv: 0,
      total: 64.5,
      igvIncluded: false,
    });
  });

  it('supports manual IGV override for mixed taxed/exempt receipts', () => {
    const result = recalculateWithManualIgv(120, 9);
    expect(result).toEqual({
      subtotal: 111,
      igv: 9,
      total: 120,
      igvIncluded: true,
    });
  });

  it('defaults IGV inclusion by Peruvian document type', () => {
    expect(shouldDefaultIgvIncluded('boleta')).toBe(true);
    expect(shouldDefaultIgvIncluded('factura')).toBe(true);
    expect(shouldDefaultIgvIncluded('recibo')).toBe(false);
    expect(shouldDefaultIgvIncluded('sin_comprobante')).toBe(false);
  });

  it('validates 11-digit Peruvian RUC starting with 10 or 20', () => {
    expect(validateRuc('')).toEqual({ valid: true, normalized: '' });
    expect(validateRuc(' 20100070970 ')).toEqual({
      valid: true,
      normalized: '20100070970',
    });
    expect(validateRuc('10421890451').valid).toBe(true);
    expect(validateRuc('30100070970').valid).toBe(false);
    expect(validateRuc('2010007097').valid).toBe(false);
    expect(validateRuc('2010007097A').valid).toBe(false);
  });

  it('validates full expense payload and formats Soles deterministically', () => {
    expect(formatPEN(1234.5)).toBe('S/ 1,234.50');

    const bad = validateExpenseInput({
      date: '29-11-2026',
      description: '',
      merchantName: '',
      ruc: '123',
      documentType: 'boleta',
      seriesNumber: '',
      categoryId: '',
      paymentMethod: 'yape_plin',
      subtotal: 0,
      igv: 0,
      total: 0,
      igvIncluded: false,
      notes: '',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.date).toBeTruthy();
    expect(bad.errors.merchantName).toBeTruthy();
    expect(bad.errors.ruc).toBeTruthy();
    expect(bad.errors.categoryId).toBeTruthy();
    expect(bad.errors.total).toBeTruthy();

    const good = validateExpenseInput({
      date: '2026-11-29',
      description: 'Despensa',
      merchantName: 'Plaza Vea',
      ruc: '20100070970',
      documentType: 'boleta',
      seriesNumber: 'B045-0021849',
      categoryId: 'supermercado',
      paymentMethod: 'debito',
      subtotal: 100,
      igv: 18,
      total: 118,
      igvIncluded: true,
      notes: '',
    });
    expect(good.valid).toBe(true);
  });
});

import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildDefaultCategories } from '../src/domain/constants.ts';
import { generateCsvContent } from '../src/domain/export.ts';
import { generateXlsxBuffer } from '../src/domain/xlsxExport.ts';
import { applyExpenseFilters } from '../src/domain/filters.ts';
import type { Expense, FilterState } from '../src/domain/types.ts';

const categories = buildDefaultCategories('u1');

const sampleExpenses: Expense[] = [
  {
    id: 'e1',
    userId: 'u1',
    date: '2026-11-28',
    description: 'Recibo luz',
    merchantName: 'Luz del Sur S.A.A.',
    ruc: '20331898008',
    documentType: 'factura',
    seriesNumber: 'F002-0194820',
    categoryId: 'servicios',
    paymentMethod: 'transferencia',
    subtotal: 100,
    igv: 18,
    total: 118,
    igvIncluded: true,
    notes: 'Suministro 123',
    createdAt: '2026-11-28T10:00:00Z',
    updatedAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'e2',
    userId: 'u1',
    date: '2026-11-27',
    description: 'Frutas y verduras',
    merchantName: 'Mercado Central',
    ruc: '',
    documentType: 'sin_comprobante',
    seriesNumber: '',
    categoryId: 'alimentacion',
    paymentMethod: 'yape_plin',
    subtotal: 45,
    igv: 0,
    total: 45,
    igvIncluded: false,
    notes: 'Puesto 12',
    createdAt: '2026-11-27T10:00:00Z',
    updatedAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 'e3',
    userId: 'u1',
    date: '2026-10-15',
    description: 'Mes pasado',
    merchantName: 'Inkafarma',
    ruc: '20608430301',
    documentType: 'boleta',
    seriesNumber: 'B108-123',
    categoryId: 'salud',
    paymentMethod: 'debito',
    subtotal: 50,
    igv: 9,
    total: 59,
    igvIncluded: true,
    notes: '',
    createdAt: '2026-10-15T10:00:00Z',
    updatedAt: '2026-10-15T10:00:00Z',
  },
];

describe('cross-filters and Excel/CSV exports', () => {
  it('filters by period, search text, document type, category, and payment method', () => {
    const baseFilters: FilterState = {
      granularity: 'monthly',
      referenceDate: '2026-11-29',
      customStart: '2026-11-01',
      customEnd: '2026-11-30',
      search: '',
      categoryId: 'all',
      documentType: 'all',
      paymentMethod: 'all',
    };

    const novOnly = applyExpenseFilters(sampleExpenses, baseFilters);
    expect(novOnly.filteredExpenses.map((e) => e.id)).toEqual(['e1', 'e2']);

    const byRuc = applyExpenseFilters(sampleExpenses, {
      ...baseFilters,
      search: '20331898008',
    });
    expect(byRuc.filteredExpenses.map((e) => e.id)).toEqual(['e1']);

    const byYape = applyExpenseFilters(sampleExpenses, {
      ...baseFilters,
      paymentMethod: 'yape_plin',
      documentType: 'sin_comprobante',
    });
    expect(byYape.filteredExpenses.map((e) => e.id)).toEqual(['e2']);
  });

  it('generates UTF-8 BOM CSV with totals row', () => {
    const csv = generateCsvContent(sampleExpenses.slice(0, 2), categories);
    expect(csv.startsWith('\uFEFFFecha,Tipo de Comprobante')).toBe(true);
    expect(csv).toContain('Luz del Sur S.A.A.');
    expect(csv).toContain('TOTALES,,,,,,,,145.00,18.00,163.00');
  });

  it('generates a two-sheet .xlsx workbook readable by ExcelJS', async () => {
    const buffer = await generateXlsxBuffer(
      sampleExpenses.slice(0, 2),
      categories,
      'Noviembre 2026',
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    expect(wb.worksheets.map((ws) => ws.name)).toEqual([
      'Detalle de Movimientos',
      'Resumen por Categoría e IGV',
    ]);

    const detail = wb.getWorksheet('Detalle de Movimientos')!;
    expect(detail.getRow(2).getCell(5).value).toBe('Luz del Sur S.A.A.');
    expect(detail.getRow(4).getCell(1).value).toBe('TOTALES');
    expect(detail.getRow(4).getCell(11).value).toBe(163);
  });
});

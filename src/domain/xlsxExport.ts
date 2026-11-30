import ExcelJS from 'exceljs';
import { computePeriodKPIs } from './dates.ts';
import { buildExportRows } from './export.ts';
import { roundCurrency } from './tax.ts';
import type { Category, Expense } from './types.ts';

const CURRENCY_FORMAT = '"S/ "#,##0.00';

export async function generateXlsxBuffer(
  expenses: Expense[],
  categories: Category[],
  periodLabel: string,
): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CuentaClara';
  workbook.created = new Date();

  const detailSheet = workbook.addWorksheet('Detalle de Movimientos');
  detailSheet.columns = [
    { header: 'Fecha', key: 'fecha', width: 13 },
    { header: 'Tipo', key: 'tipo', width: 22 },
    { header: 'Serie-Número', key: 'serieNumero', width: 16 },
    { header: 'RUC', key: 'ruc', width: 14 },
    { header: 'Comercio', key: 'comercio', width: 30 },
    { header: 'Descripción', key: 'descripcion', width: 32 },
    { header: 'Categoría', key: 'categoria', width: 20 },
    { header: 'Medio de Pago', key: 'medioPago', width: 16 },
    { header: 'Subtotal', key: 'subtotal', width: 14 },
    { header: 'IGV', key: 'igv', width: 13 },
    { header: 'Total', key: 'total', width: 14 },
    { header: 'Notas', key: 'notas', width: 26 },
  ];

  const rows = buildExportRows(expenses, categories);
  rows.forEach((row) => detailSheet.addRow(row));

  const headerRow = detailSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' },
  };
  headerRow.height = 24;
  headerRow.alignment = { vertical: 'middle' };

  for (let r = 2; r <= rows.length + 1; r += 1) {
    const row = detailSheet.getRow(r);
    if (r % 2 === 1) {
      row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' },
      };
    }
    ['subtotal', 'igv', 'total'].forEach((colKey) => {
      const cell = row.getCell(colKey);
      cell.numFmt = CURRENCY_FORMAT;
      cell.alignment = { horizontal: 'right' };
    });
  }

  const totalSubtotal = roundCurrency(rows.reduce((s, r) => s + r.subtotal, 0));
  const totalIgv = roundCurrency(rows.reduce((s, r) => s + r.igv, 0));
  const totalAmount = roundCurrency(rows.reduce((s, r) => s + r.total, 0));

  const totalsRow = detailSheet.addRow({
    fecha: 'TOTALES',
    tipo: `${rows.length} movimientos`,
    serieNumero: '',
    ruc: '',
    comercio: '',
    descripcion: '',
    categoria: '',
    medioPago: '',
    subtotal: totalSubtotal,
    igv: totalIgv,
    total: totalAmount,
    notas: '',
  });
  totalsRow.font = { bold: true, color: { argb: 'FF0F172A' } };
  totalsRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  };
  ['subtotal', 'igv', 'total'].forEach((colKey) => {
    const cell = totalsRow.getCell(colKey);
    cell.numFmt = CURRENCY_FORMAT;
    cell.alignment = { horizontal: 'right' };
  });

  const summarySheet = workbook.addWorksheet('Resumen por Categoría e IGV');
  const kpis = computePeriodKPIs(expenses, categories, 1);

  summarySheet.addRow([`CuentaClara — Resumen (${periodLabel})`]).font = {
    bold: true,
    size: 13,
    color: { argb: 'FF0F766E' },
  };
  summarySheet.addRow([]);

  const catHeader = summarySheet.addRow([
    'Categoría',
    'Comprobantes',
    'IGV (S/)',
    'Total (S/)',
    '% del Total',
  ]);
  catHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  catHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' },
  };

  kpis.byCategory
    .filter((c) => c.count > 0)
    .forEach((c) => {
      const row = summarySheet.addRow([
        c.categoryName,
        c.count,
        c.igv,
        c.total,
        c.percentage / 100,
      ]);
      row.getCell(3).numFmt = CURRENCY_FORMAT;
      row.getCell(4).numFmt = CURRENCY_FORMAT;
      row.getCell(5).numFmt = '0.0%';
    });

  const catTotalRow = summarySheet.addRow([
    'TOTAL GENERAL',
    kpis.receiptCount,
    kpis.totalIgv,
    kpis.totalSpent,
    kpis.totalSpent > 0 ? 1 : 0,
  ]);
  catTotalRow.font = { bold: true };
  catTotalRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  };
  catTotalRow.getCell(3).numFmt = CURRENCY_FORMAT;
  catTotalRow.getCell(4).numFmt = CURRENCY_FORMAT;
  catTotalRow.getCell(5).numFmt = '0.0%';

  summarySheet.addRow([]);
  const docHeader = summarySheet.addRow([
    'Tipo de Comprobante',
    'Cantidad',
    'Subtotal (S/)',
    'IGV (S/)',
    'Total (S/)',
  ]);
  docHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  docHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };

  kpis.byDocumentType.forEach((docItem) => {
    const row = summarySheet.addRow([
      docItem.label,
      docItem.count,
      docItem.subtotal,
      docItem.igv,
      docItem.total,
    ]);
    row.getCell(3).numFmt = CURRENCY_FORMAT;
    row.getCell(4).numFmt = CURRENCY_FORMAT;
    row.getCell(5).numFmt = CURRENCY_FORMAT;
  });

  summarySheet.columns = [
    { width: 28 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}

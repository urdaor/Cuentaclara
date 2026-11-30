import {
  getDocumentTypeLabel,
  getPaymentMethodLabel,
} from './constants.ts';
import { roundCurrency } from './tax.ts';
import type { Category, Expense } from './types.ts';

export interface ExportRow {
  fecha: string;
  tipo: string;
  serieNumero: string;
  ruc: string;
  comercio: string;
  descripcion: string;
  categoria: string;
  medioPago: string;
  subtotal: number;
  igv: number;
  total: number;
  notas: string;
}

export function buildExportRows(
  expenses: Expense[],
  categories: Category[],
): ExportRow[] {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  return expenses.map((e) => ({
    fecha: e.date,
    tipo: getDocumentTypeLabel(e.documentType),
    serieNumero: e.seriesNumber || '-',
    ruc: e.ruc || '-',
    comercio: e.merchantName || e.description || '-',
    descripcion: e.description || '-',
    categoria: catMap.get(e.categoryId) ?? 'Otros',
    medioPago: getPaymentMethodLabel(e.paymentMethod),
    subtotal: roundCurrency(e.subtotal),
    igv: roundCurrency(e.igv),
    total: roundCurrency(e.total),
    notas: e.notes || '',
  }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCsvContent(
  expenses: Expense[],
  categories: Category[],
): string {
  const rows = buildExportRows(expenses, categories);
  const headers = [
    'Fecha',
    'Tipo de Comprobante',
    'Serie-Número',
    'RUC',
    'Comercio / Proveedor',
    'Descripción',
    'Categoría',
    'Medio de Pago',
    'Subtotal (S/)',
    'IGV (S/)',
    'Total (S/)',
    'Notas',
  ];

  const totalSubtotal = roundCurrency(rows.reduce((s, r) => s + r.subtotal, 0));
  const totalIgv = roundCurrency(rows.reduce((s, r) => s + r.igv, 0));
  const totalAmount = roundCurrency(rows.reduce((s, r) => s + r.total, 0));

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.fecha,
        r.tipo,
        r.serieNumero,
        r.ruc,
        r.comercio,
        r.descripcion,
        r.categoria,
        r.medioPago,
        r.subtotal.toFixed(2),
        r.igv.toFixed(2),
        r.total.toFixed(2),
        r.notas,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
    [
      'TOTALES',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalSubtotal.toFixed(2),
      totalIgv.toFixed(2),
      totalAmount.toFixed(2),
      '',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildExportFilename(
  periodLabel: string,
  extension: 'xlsx' | 'csv',
): string {
  const slug = periodLabel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `CuentaClara_${slug || 'Reporte'}.${extension}`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { buildDefaultCategories } from '../domain/constants.ts';
import { addDays, getTodayIso } from '../domain/dates.ts';
import { calculateTaxFromTotal } from '../domain/tax.ts';
import type { Category, Expense, MonthlyBudget } from '../domain/types.ts';

export const PREVIEW_USER_ID = 'preview-family-user';

export function buildPreviewSeedData(): {
  categories: Category[];
  expenses: Expense[];
  budgets: MonthlyBudget[];
} {
  const today = getTodayIso();
  const categories = buildDefaultCategories(PREVIEW_USER_ID);
  const currentMonth = today.slice(0, 7);

  const sampleSpecs: Array<{
    id: string;
    dayOffset: number;
    merchantName: string;
    description: string;
    ruc: string;
    documentType: Expense['documentType'];
    seriesNumber: string;
    categoryId: string;
    paymentMethod: Expense['paymentMethod'];
    total: number;
    igvIncluded: boolean;
    notes: string;
  }> = [
    {
      id: 'exp-1',
      dayOffset: 0,
      merchantName: 'Supermercados Peruanos S.A. (Plaza Vea)',
      description: 'Compras semanales de despensa y abarrotes',
      ruc: '20100070970',
      documentType: 'boleta',
      seriesNumber: 'B045-0021849',
      categoryId: 'supermercado',
      paymentMethod: 'debito',
      total: 248.5,
      igvIncluded: true,
      notes: 'Incluye limpieza y lácteos',
    },
    {
      id: 'exp-2',
      dayOffset: 0,
      merchantName: 'Mercado Central Magdalena',
      description: 'Frutas, verduras y pollo fresco',
      ruc: '',
      documentType: 'sin_comprobante',
      seriesNumber: '',
      categoryId: 'alimentacion',
      paymentMethod: 'yape_plin',
      total: 64.0,
      igvIncluded: false,
      notes: 'Pago por Yape puesto 14',
    },
    {
      id: 'exp-3',
      dayOffset: -1,
      merchantName: 'Luz del Sur S.A.A.',
      description: 'Recibo mensual de energía eléctrica',
      ruc: '20331898008',
      documentType: 'factura',
      seriesNumber: 'F002-0194820',
      categoryId: 'servicios',
      paymentMethod: 'transferencia',
      total: 184.6,
      igvIncluded: true,
      notes: 'Suministro del departamento',
    },
    {
      id: 'exp-4',
      dayOffset: -2,
      merchantName: 'Boticas IP S.A.C. (Inkafarma)',
      description: 'Vitaminas y analgésicos familiares',
      ruc: '20608430301',
      documentType: 'boleta',
      seriesNumber: 'B108-0058122',
      categoryId: 'salud',
      paymentMethod: 'yape_plin',
      total: 79.9,
      igvIncluded: true,
      notes: '',
    },
    {
      id: 'exp-5',
      dayOffset: -3,
      merchantName: 'Restaurante La Lucha Sanguchería',
      description: 'Almuerzo familiar de fin de semana',
      ruc: '20543918201',
      documentType: 'boleta',
      seriesNumber: 'B012-0009412',
      categoryId: 'restaurantes',
      paymentMethod: 'credito',
      total: 112.0,
      igvIncluded: true,
      notes: '',
    },
    {
      id: 'exp-6',
      dayOffset: -4,
      merchantName: 'Estación Metropolitano / Corredor',
      description: 'Recarga mensual de tarjeta de transporte',
      ruc: '',
      documentType: 'ticket',
      seriesNumber: 'TK-882104',
      categoryId: 'transporte',
      paymentMethod: 'efectivo',
      total: 45.0,
      igvIncluded: false,
      notes: 'Pasajes exonerados',
    },
    {
      id: 'exp-7',
      dayOffset: -6,
      merchantName: 'Dr. Carlos Mendoza (Asesoría)',
      description: 'Consulta médica pediátrica a domicilio',
      ruc: '10421890451',
      documentType: 'recibo',
      seriesNumber: 'E001-0000184',
      categoryId: 'salud',
      paymentMethod: 'transferencia',
      total: 150.0,
      igvIncluded: false,
      notes: 'Recibo por Honorarios Electrónico',
    },
    {
      id: 'exp-8',
      dayOffset: -9,
      merchantName: 'Librería Crisol S.A.C.',
      description: 'Útiles escolares y cuadernos',
      ruc: '20504419283',
      documentType: 'factura',
      seriesNumber: 'F004-0011293',
      categoryId: 'educacion',
      paymentMethod: 'debito',
      total: 136.0,
      igvIncluded: true,
      notes: '',
    },
  ];

  const expenses: Expense[] = sampleSpecs.map((spec) => {
    const date = addDays(today, spec.dayOffset);
    const taxes = calculateTaxFromTotal(spec.total, spec.igvIncluded);
    const ts = `${date}T12:00:00.000Z`;
    return {
      id: spec.id,
      userId: PREVIEW_USER_ID,
      date,
      description: spec.description,
      merchantName: spec.merchantName,
      ruc: spec.ruc,
      documentType: spec.documentType,
      seriesNumber: spec.seriesNumber,
      categoryId: spec.categoryId,
      paymentMethod: spec.paymentMethod,
      subtotal: taxes.subtotal,
      igv: taxes.igv,
      total: taxes.total,
      igvIncluded: spec.igvIncluded,
      notes: spec.notes,
      createdAt: ts,
      updatedAt: ts,
    };
  });

  const budgets: MonthlyBudget[] = [
    {
      id: currentMonth,
      userId: PREVIEW_USER_ID,
      month: currentMonth,
      totalBudget: 3200,
      updatedAt: new Date().toISOString(),
    },
  ];

  return { categories, expenses, budgets };
}

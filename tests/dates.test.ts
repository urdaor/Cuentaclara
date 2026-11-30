import { describe, expect, it } from 'vitest';
import { buildDefaultCategories } from '../src/domain/constants.ts';
import {
  computePeriodKPIs,
  getPeriodRange,
  getTrendBuckets,
  shiftPeriodReference,
} from '../src/domain/dates.ts';
import type { Expense } from '../src/domain/types.ts';

describe('temporal filtering and KPI engine', () => {
  it('computes Monday-to-Sunday weekly range regardless of day of week', () => {
    // 2026-11-25 is Wednesday, 2026-11-29 is Sunday
    const wednesdayWeek = getPeriodRange('weekly', '2026-11-25');
    expect(wednesdayWeek.start).toBe('2026-11-23');
    expect(wednesdayWeek.end).toBe('2026-11-29');
    expect(wednesdayWeek.days).toBe(7);

    const sundayWeek = getPeriodRange('weekly', '2026-11-29');
    expect(sundayWeek.start).toBe('2026-11-23');
    expect(sundayWeek.end).toBe('2026-11-29');
  });

  it('handles leap-year and standard-year monthly bounds', () => {
    const leapFeb = getPeriodRange('monthly', '2024-02-15');
    expect(leapFeb.start).toBe('2024-02-01');
    expect(leapFeb.end).toBe('2024-02-29');
    expect(leapFeb.days).toBe(29);

    const stdFeb = getPeriodRange('monthly', '2026-02-10');
    expect(stdFeb.start).toBe('2026-02-01');
    expect(stdFeb.end).toBe('2026-02-28');
  });

  it('normalizes swapped custom date ranges', () => {
    const custom = getPeriodRange('custom', '2026-11-15', '2026-11-20', '2026-11-05');
    expect(custom.start).toBe('2026-11-05');
    expect(custom.end).toBe('2026-11-20');
    expect(custom.days).toBe(16);
  });

  it('shifts month references safely clamping end-of-month days', () => {
    expect(shiftPeriodReference('monthly', '2026-01-31', 1)).toBe('2026-02-28');
    expect(shiftPeriodReference('weekly', '2026-11-29', -1)).toBe('2026-11-22');
    expect(shiftPeriodReference('yearly', '2024-02-29', 1)).toBe('2025-02-28');
  });

  it('aggregates KPIs, budget thresholds, and trend buckets', () => {
    const categories = buildDefaultCategories('u1');
    const expenses: Expense[] = [
      {
        id: '1',
        userId: 'u1',
        date: '2026-11-24',
        description: 'Compras',
        merchantName: 'Plaza Vea',
        ruc: '20100070970',
        documentType: 'boleta',
        seriesNumber: 'B001-1',
        categoryId: 'supermercado',
        paymentMethod: 'debito',
        subtotal: 700,
        igv: 126,
        total: 826,
        igvIncluded: true,
        notes: '',
        createdAt: '2026-11-24T10:00:00Z',
        updatedAt: '2026-11-24T10:00:00Z',
      },
      {
        id: '2',
        userId: 'u1',
        date: '2026-11-25',
        description: 'Taxi',
        merchantName: 'Colectivo',
        ruc: '',
        documentType: 'sin_comprobante',
        seriesNumber: '',
        categoryId: 'transporte',
        paymentMethod: 'efectivo',
        subtotal: 320,
        igv: 0,
        total: 320,
        igvIncluded: false,
        notes: '',
        createdAt: '2026-11-25T10:00:00Z',
        updatedAt: '2026-11-25T10:00:00Z',
      },
    ];

    const range = getPeriodRange('weekly', '2026-11-25');
    const kpis = computePeriodKPIs(expenses, categories, range.days);
    expect(kpis.totalSpent).toBe(1146);
    expect(kpis.totalIgv).toBe(126);
    expect(kpis.receiptCount).toBe(2);
    expect(kpis.formalDocumentCount).toBe(1);

    const superItem = kpis.byCategory.find((c) => c.categoryId === 'supermercado');
    const transItem = kpis.byCategory.find((c) => c.categoryId === 'transporte');
    // supermercado budget is 900 -> 826/900 = 91.7% -> warning
    expect(superItem?.budgetStatus).toBe('warning');
    // transporte budget is 300 -> 320/300 -> exceeded
    expect(transItem?.budgetStatus).toBe('exceeded');

    const buckets = getTrendBuckets(expenses, 'weekly', '2026-11-25', range);
    expect(buckets).toHaveLength(7);
    expect(buckets.find((b) => b.key === '2026-11-24')?.total).toBe(826);
    expect(buckets.find((b) => b.key === '2026-11-25')?.total).toBe(320);
  });
});

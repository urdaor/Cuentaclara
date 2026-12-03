import { describe, expect, it } from 'vitest';
import {
  computeBudgetThermometer,
  computeDonutBreakdown,
  computeMonthComparison,
  getPreviousMonthKey,
} from '../src/domain/analytics.ts';
import type { CategoryBreakdownItem } from '../src/domain/dates.ts';
import type { Expense } from '../src/domain/types.ts';

function makeExpense(date: string, total: number): Expense {
  return {
    id: `${date}-${total}`,
    userId: 'u1',
    date,
    description: 'Compra',
    merchantName: 'Tienda',
    ruc: '',
    documentType: 'boleta',
    seriesNumber: '',
    categoryId: 'supermercado',
    paymentMethod: 'efectivo',
    subtotal: Number((total / 1.18).toFixed(2)),
    igv: Number((total - total / 1.18).toFixed(2)),
    total,
    igvIncluded: true,
    notes: '',
    createdAt: date,
    updatedAt: date,
  };
}

describe('analytics domain helpers', () => {
  it('computes previous month key across year boundary', () => {
    expect(getPreviousMonthKey('2026-01')).toBe('2025-12');
    expect(getPreviousMonthKey('2026-12')).toBe('2026-11');
  });

  it('computes month-over-month comparison correctly', () => {
    const expenses = [
      makeExpense('2026-11-10', 200),
      makeExpense('2026-12-02', 150),
    ];
    const cmp = computeMonthComparison(expenses, '2026-12');
    expect(cmp.currentTotal).toBe(150);
    expect(cmp.previousTotal).toBe(200);
    expect(cmp.deltaAmount).toBe(-50);
    expect(cmp.deltaPct).toBe(-25);
    expect(cmp.trend).toBe('down');
  });

  it('groups top 5 categories and aggregates remaining into Otras categorías', () => {
    const items: CategoryBreakdownItem[] = Array.from({ length: 7 }, (_, i) => ({
      categoryId: `cat-${i + 1}`,
      categoryName: `Cat ${i + 1}`,
      colorToken: 'teal',
      total: (7 - i) * 10,
      count: 1,
      percentage: 0,
      monthlyBudget: null,
      budgetStatus: 'none',
    }));

    const slices = computeDonutBreakdown(items, 5);
    expect(slices).toHaveLength(6);
    expect(slices[5].name).toBe('Otras categorías');
    expect(slices[5].total).toBe(30);
    expect(slices[5].count).toBe(2);
  });

  it('computes traffic-light status for budget thermometer', () => {
    expect(computeBudgetThermometer(500, null).status).toBe('none');
    expect(computeBudgetThermometer(500, 1000)).toMatchObject({
      status: 'ok',
      remaining: 500,
      percentage: 50,
    });
    expect(computeBudgetThermometer(800, 1000).status).toBe('warning');
    expect(computeBudgetThermometer(1200, 1000)).toMatchObject({
      status: 'exceeded',
      remaining: -200,
    });
  });
});

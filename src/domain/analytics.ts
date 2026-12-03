import type { CategoryBreakdownItem } from './dates.ts';
import type { Expense } from './types.ts';

export interface MonthComparison {
  currentMonth: string;
  previousMonth: string;
  currentTotal: number;
  previousTotal: number;
  deltaAmount: number;
  deltaPct: number | null;
  trend: 'up' | 'down' | 'flat';
}

export interface DonutSlice {
  categoryId: string;
  name: string;
  colorToken: string;
  total: number;
  percentage: number;
  count: number;
}

export interface BudgetThermometerData {
  spent: number;
  budget: number | null;
  remaining: number | null;
  percentage: number;
  status: 'none' | 'ok' | 'warning' | 'exceeded';
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return monthKey;
  }
  if (month === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function computeMonthComparison(
  expenses: Expense[],
  activeMonthKey: string,
): MonthComparison {
  const previousMonth = getPreviousMonthKey(activeMonthKey);

  let currentTotal = 0;
  let previousTotal = 0;

  for (const exp of expenses) {
    if (exp.date.startsWith(activeMonthKey)) {
      currentTotal += exp.total;
    } else if (exp.date.startsWith(previousMonth)) {
      previousTotal += exp.total;
    }
  }

  const deltaAmount = Number((currentTotal - previousTotal).toFixed(2));
  const deltaPct =
    previousTotal > 0
      ? Number((((currentTotal - previousTotal) / previousTotal) * 100).toFixed(1))
      : null;

  let trend: MonthComparison['trend'] = 'flat';
  if (deltaAmount > 0.01) trend = 'up';
  else if (deltaAmount < -0.01) trend = 'down';

  return {
    currentMonth: activeMonthKey,
    previousMonth,
    currentTotal: Number(currentTotal.toFixed(2)),
    previousTotal: Number(previousTotal.toFixed(2)),
    deltaAmount,
    deltaPct,
    trend,
  };
}

export function computeDonutBreakdown(
  items: CategoryBreakdownItem[],
  maxSlices = 5,
): DonutSlice[] {
  const nonZero = items.filter((item) => item.total > 0);
  if (nonZero.length === 0) return [];

  const totalSpent = nonZero.reduce((sum, item) => sum + item.total, 0);
  if (totalSpent <= 0) return [];

  const top = nonZero.slice(0, maxSlices);
  const rest = nonZero.slice(maxSlices);

  const slices: DonutSlice[] = top.map((item) => ({
    categoryId: item.categoryId,
    name: item.categoryName,
    colorToken: item.colorToken,
    total: item.total,
    percentage: Number(((item.total / totalSpent) * 100).toFixed(1)),
    count: item.count,
  }));

  if (rest.length > 0) {
    const restTotal = Number(rest.reduce((sum, item) => sum + item.total, 0).toFixed(2));
    const restCount = rest.reduce((sum, item) => sum + item.count, 0);
    slices.push({
      categoryId: 'otros',
      name: 'Otras categorías',
      colorToken: 'slate',
      total: restTotal,
      percentage: Number(((restTotal / totalSpent) * 100).toFixed(1)),
      count: restCount,
    });
  }

  return slices;
}

export function computeBudgetThermometer(
  spent: number,
  budget: number | null,
): BudgetThermometerData {
  if (!budget || budget <= 0) {
    return {
      spent: Number(spent.toFixed(2)),
      budget: null,
      remaining: null,
      percentage: 0,
      status: 'none',
    };
  }

  const percentage = Number(((spent / budget) * 100).toFixed(1));
  const remaining = Number((budget - spent).toFixed(2));

  let status: BudgetThermometerData['status'] = 'ok';
  if (percentage >= 100) {
    status = 'exceeded';
  } else if (percentage >= 75) {
    status = 'warning';
  }

  return {
    spent: Number(spent.toFixed(2)),
    budget: Number(budget.toFixed(2)),
    remaining,
    percentage,
    status,
  };
}

import { getPeriodRange } from './dates.ts';
import type { DateRange, Expense, FilterState } from './types.ts';

export function filterExpensesByRange(expenses: Expense[], range: DateRange): Expense[] {
  return expenses.filter(
    (expense) => expense.date >= range.start && expense.date <= range.end,
  );
}

export function applyExpenseFilters(
  expenses: Expense[],
  filters: FilterState,
): { range: DateRange; periodExpenses: Expense[]; filteredExpenses: Expense[] } {
  const range = getPeriodRange(
    filters.granularity,
    filters.referenceDate,
    filters.customStart,
    filters.customEnd,
  );

  const periodExpenses = filterExpensesByRange(expenses, range);
  const query = filters.search.trim().toLowerCase();

  const filteredExpenses = periodExpenses
    .filter((expense) => {
      if (filters.categoryId !== 'all' && expense.categoryId !== filters.categoryId) {
        return false;
      }
      if (filters.documentType !== 'all' && expense.documentType !== filters.documentType) {
        return false;
      }
      if (filters.paymentMethod !== 'all' && expense.paymentMethod !== filters.paymentMethod) {
        return false;
      }
      if (query) {
        const haystack = [
          expense.merchantName,
          expense.ruc,
          expense.seriesNumber,
          expense.description,
          expense.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });

  return { range, periodExpenses, filteredExpenses };
}

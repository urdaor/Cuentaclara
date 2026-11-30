import { getDocumentTypeLabel, getPaymentMethodLabel } from './constants.ts';
import { roundCurrency } from './tax.ts';
import type {
  Category,
  DateRange,
  DocumentType,
  Expense,
  PaymentMethod,
  PeriodGranularity,
} from './types.ts';

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const MONTH_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function parseIsoParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return {
    year: y || 2026,
    month: m || 1,
    day: d || 1,
  };
}

function formatParts(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function toUtcDate(dateStr: string): Date {
  const { year, month, day } = parseIsoParts(dateStr);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtcDate(date: Date): string {
  return formatParts(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}

export function getTodayIso(): string {
  const now = new Date();
  return formatParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDays(dateStr: string, deltaDays: number): string {
  const d = toUtcDate(dateStr);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return fromUtcDate(d);
}

export function diffDaysInclusive(startStr: string, endStr: string): number {
  const start = toUtcDate(startStr).getTime();
  const end = toUtcDate(endStr).getTime();
  const diff = Math.round((end - start) / 86_400_000);
  return Math.max(1, diff + 1);
}

export function formatShortDisplayDate(dateStr: string): string {
  const { year, month, day } = parseIsoParts(dateStr);
  return `${String(day).padStart(2, '0')} ${MONTH_SHORT[month - 1] ?? ''} ${year}`;
}

export function getPeriodRange(
  granularity: PeriodGranularity,
  referenceDate: string,
  customStart?: string,
  customEnd?: string,
): DateRange {
  const { year, month } = parseIsoParts(referenceDate);

  if (granularity === 'daily') {
    const { day } = parseIsoParts(referenceDate);
    return {
      start: referenceDate,
      end: referenceDate,
      label: `${day} de ${MONTH_NAMES[month - 1]} ${year}`,
      days: 1,
    };
  }

  if (granularity === 'weekly') {
    const utc = toUtcDate(referenceDate);
    // Monday = 0, Sunday = 6
    const weekdayIndex = (utc.getUTCDay() + 6) % 7;
    const start = addDays(referenceDate, -weekdayIndex);
    const end = addDays(start, 6);
    const startParts = parseIsoParts(start);
    const endParts = parseIsoParts(end);
    const sameMonth = startParts.month === endParts.month && startParts.year === endParts.year;
    const label = sameMonth
      ? `${startParts.day}–${endParts.day} ${MONTH_SHORT[startParts.month - 1]} ${startParts.year}`
      : `${startParts.day} ${MONTH_SHORT[startParts.month - 1]} – ${endParts.day} ${MONTH_SHORT[endParts.month - 1]} ${endParts.year}`;
    return {
      start,
      end,
      label,
      days: 7,
    };
  }

  if (granularity === 'monthly') {
    const lastDay = daysInMonth(year, month);
    const start = formatParts(year, month, 1);
    const end = formatParts(year, month, lastDay);
    const monthTitle = MONTH_NAMES[month - 1] ?? '';
    const capitalized = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);
    return {
      start,
      end,
      label: `${capitalized} ${year}`,
      days: lastDay,
    };
  }

  if (granularity === 'yearly') {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    return {
      start,
      end,
      label: `Año ${year}`,
      days: diffDaysInclusive(start, end),
    };
  }

  const rawStart = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : referenceDate;
  const rawEnd = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : referenceDate;
  const start = rawStart <= rawEnd ? rawStart : rawEnd;
  const end = rawStart <= rawEnd ? rawEnd : rawStart;

  return {
    start,
    end,
    label: `${formatShortDisplayDate(start)} – ${formatShortDisplayDate(end)}`,
    days: diffDaysInclusive(start, end),
  };
}

export function shiftPeriodReference(
  granularity: PeriodGranularity,
  referenceDate: string,
  direction: -1 | 1,
): string {
  if (granularity === 'daily') {
    return addDays(referenceDate, direction);
  }
  if (granularity === 'weekly') {
    return addDays(referenceDate, direction * 7);
  }
  if (granularity === 'monthly') {
    const { year, month, day } = parseIsoParts(referenceDate);
    const totalMonths = year * 12 + (month - 1) + direction;
    const nextYear = Math.floor(totalMonths / 12);
    const nextMonth = (totalMonths % 12) + 1;
    const maxDay = daysInMonth(nextYear, nextMonth);
    return formatParts(nextYear, nextMonth, Math.min(day, maxDay));
  }
  if (granularity === 'yearly') {
    const { year, month, day } = parseIsoParts(referenceDate);
    const nextYear = year + direction;
    const maxDay = daysInMonth(nextYear, month);
    return formatParts(nextYear, month, Math.min(day, maxDay));
  }
  return referenceDate;
}

export interface TrendBucket {
  key: string;
  label: string;
  total: number;
  igv: number;
  count: number;
  isHighlighted?: boolean;
}

export function getTrendBuckets(
  allExpensesInScope: Expense[],
  granularity: PeriodGranularity,
  referenceDate: string,
  range: DateRange,
): TrendBucket[] {
  if (granularity === 'daily') {
    // 7-day rolling window ending on referenceDate for useful daily comparison
    const buckets: TrendBucket[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dateKey = addDays(referenceDate, offset);
      const { day, month } = parseIsoParts(dateKey);
      const matching = allExpensesInScope.filter((e) => e.date === dateKey);
      buckets.push({
        key: dateKey,
        label: `${day} ${MONTH_SHORT[month - 1]}`,
        total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
        igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
        count: matching.length,
        isHighlighted: dateKey === referenceDate,
      });
    }
    return buckets;
  }

  if (granularity === 'weekly') {
    const buckets: TrendBucket[] = [];
    for (let i = 0; i < 7; i += 1) {
      const dateKey = addDays(range.start, i);
      const { day } = parseIsoParts(dateKey);
      const matching = allExpensesInScope.filter((e) => e.date === dateKey);
      buckets.push({
        key: dateKey,
        label: `${WEEKDAY_SHORT[i]} ${day}`,
        total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
        igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
        count: matching.length,
      });
    }
    return buckets;
  }

  if (granularity === 'monthly') {
    const { year, month } = parseIsoParts(range.start);
    const totalDays = daysInMonth(year, month);
    const buckets: TrendBucket[] = [];
    for (let day = 1; day <= totalDays; day += 1) {
      const dateKey = formatParts(year, month, day);
      const matching = allExpensesInScope.filter((e) => e.date === dateKey);
      buckets.push({
        key: dateKey,
        label: String(day),
        total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
        igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
        count: matching.length,
      });
    }
    return buckets;
  }

  if (granularity === 'yearly') {
    const { year } = parseIsoParts(range.start);
    const buckets: TrendBucket[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const prefix = `${year}-${String(m).padStart(2, '0')}`;
      const matching = allExpensesInScope.filter((e) => e.date.startsWith(prefix));
      buckets.push({
        key: prefix,
        label: MONTH_SHORT[m - 1] ?? prefix,
        total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
        igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
        count: matching.length,
      });
    }
    return buckets;
  }

  // Custom range: daily buckets if <= 31 days, monthly buckets otherwise
  if (range.days <= 31) {
    const buckets: TrendBucket[] = [];
    for (let i = 0; i < range.days; i += 1) {
      const dateKey = addDays(range.start, i);
      const { day, month } = parseIsoParts(dateKey);
      const matching = allExpensesInScope.filter((e) => e.date === dateKey);
      buckets.push({
        key: dateKey,
        label: `${day}/${month}`,
        total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
        igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
        count: matching.length,
      });
    }
    return buckets;
  }

  const startParts = parseIsoParts(range.start);
  const endParts = parseIsoParts(range.end);
  const startMonthIdx = startParts.year * 12 + (startParts.month - 1);
  const endMonthIdx = endParts.year * 12 + (endParts.month - 1);
  const buckets: TrendBucket[] = [];
  for (let idx = startMonthIdx; idx <= endMonthIdx; idx += 1) {
    const y = Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    const matching = allExpensesInScope.filter((e) => e.date.startsWith(prefix));
    buckets.push({
      key: prefix,
      label: `${MONTH_SHORT[m - 1]} ${String(y).slice(-2)}`,
      total: roundCurrency(matching.reduce((acc, e) => acc + e.total, 0)),
      igv: roundCurrency(matching.reduce((acc, e) => acc + e.igv, 0)),
      count: matching.length,
    });
  }
  return buckets;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  colorToken: string;
  total: number;
  igv: number;
  count: number;
  percentage: number;
  monthlyBudget: number | null;
  budgetRatio: number | null;
  budgetStatus: 'none' | 'ok' | 'warning' | 'exceeded';
}

export interface DocumentBreakdownItem {
  documentType: DocumentType;
  label: string;
  count: number;
  subtotal: number;
  igv: number;
  total: number;
}

export interface PaymentBreakdownItem {
  paymentMethod: PaymentMethod;
  label: string;
  count: number;
  total: number;
}

export interface PeriodKPIs {
  totalSpent: number;
  totalSubtotal: number;
  totalIgv: number;
  receiptCount: number;
  formalDocumentCount: number;
  dailyAverage: number;
  byCategory: CategoryBreakdownItem[];
  byDocumentType: DocumentBreakdownItem[];
  byPaymentMethod: PaymentBreakdownItem[];
}

export function computePeriodKPIs(
  expensesInPeriod: Expense[],
  categories: Category[],
  rangeDays: number,
): PeriodKPIs {
  const totalSpent = roundCurrency(expensesInPeriod.reduce((s, e) => s + e.total, 0));
  const totalSubtotal = roundCurrency(expensesInPeriod.reduce((s, e) => s + e.subtotal, 0));
  const totalIgv = roundCurrency(expensesInPeriod.reduce((s, e) => s + e.igv, 0));
  const receiptCount = expensesInPeriod.length;
  const formalDocumentCount = expensesInPeriod.filter(
    (e) => e.documentType !== 'sin_comprobante',
  ).length;
  const dailyAverage = roundCurrency(totalSpent / Math.max(1, rangeDays));

  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const catTotals = new Map<string, { total: number; igv: number; count: number }>();
  for (const exp of expensesInPeriod) {
    const existing = catTotals.get(exp.categoryId) ?? { total: 0, igv: 0, count: 0 };
    existing.total = roundCurrency(existing.total + exp.total);
    existing.igv = roundCurrency(existing.igv + exp.igv);
    existing.count += 1;
    catTotals.set(exp.categoryId, existing);
  }

  const allCategoryIds = new Set<string>([
    ...categories.map((c) => c.id),
    ...catTotals.keys(),
  ]);

  const byCategory: CategoryBreakdownItem[] = [];
  for (const catId of allCategoryIds) {
    const cat = categoryMap.get(catId);
    const stats = catTotals.get(catId) ?? { total: 0, igv: 0, count: 0 };
    const monthlyBudget = cat?.monthlyBudget ?? null;
    const budgetRatio =
      monthlyBudget && monthlyBudget > 0 ? stats.total / monthlyBudget : null;
    let budgetStatus: CategoryBreakdownItem['budgetStatus'] = 'none';
    if (budgetRatio !== null) {
      if (budgetRatio > 1) budgetStatus = 'exceeded';
      else if (budgetRatio >= 0.8) budgetStatus = 'warning';
      else budgetStatus = 'ok';
    }
    byCategory.push({
      categoryId: catId,
      categoryName: cat?.name ?? 'Sin categoría',
      colorToken: cat?.colorToken ?? 'slate',
      total: stats.total,
      igv: stats.igv,
      count: stats.count,
      percentage: totalSpent > 0 ? roundCurrency((stats.total / totalSpent) * 100) : 0,
      monthlyBudget,
      budgetRatio,
      budgetStatus,
    });
  }

  byCategory.sort((a, b) => b.total - a.total || a.categoryName.localeCompare(b.categoryName));

  const docOrder: DocumentType[] = [
    'boleta',
    'factura',
    'recibo',
    'ticket',
    'sin_comprobante',
  ];
  const byDocumentType: DocumentBreakdownItem[] = docOrder.map((docType) => {
    const matching = expensesInPeriod.filter((e) => e.documentType === docType);
    return {
      documentType: docType,
      label: getDocumentTypeLabel(docType),
      count: matching.length,
      subtotal: roundCurrency(matching.reduce((s, e) => s + e.subtotal, 0)),
      igv: roundCurrency(matching.reduce((s, e) => s + e.igv, 0)),
      total: roundCurrency(matching.reduce((s, e) => s + e.total, 0)),
    };
  });

  const paymentOrder: PaymentMethod[] = [
    'yape_plin',
    'efectivo',
    'debito',
    'credito',
    'transferencia',
  ];
  const byPaymentMethod: PaymentBreakdownItem[] = paymentOrder
    .map((method) => {
      const matching = expensesInPeriod.filter((e) => e.paymentMethod === method);
      return {
        paymentMethod: method,
        label: getPaymentMethodLabel(method),
        count: matching.length,
        total: roundCurrency(matching.reduce((s, e) => s + e.total, 0)),
      };
    })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.total - a.total);

  return {
    totalSpent,
    totalSubtotal,
    totalIgv,
    receiptCount,
    formalDocumentCount,
    dailyAverage,
    byCategory,
    byDocumentType,
    byPaymentMethod,
  };
}

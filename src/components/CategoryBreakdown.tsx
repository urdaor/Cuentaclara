import { getCategoryHex } from '../domain/constants.ts';
import type { CategoryBreakdownItem } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';

interface CategoryBreakdownProps {
  items: CategoryBreakdownItem[];
  onSelectCategory?: (categoryId: string) => void;
}

const BUDGET_STATUS_LABEL: Record<
  CategoryBreakdownItem['budgetStatus'],
  { text: string; colorClass: string } | null
> = {
  none: null,
  ok: { text: 'Dentro de presupuesto', colorClass: 'text-[#16A34A]' },
  warning: { text: 'Cerca del límite', colorClass: 'text-[#D97706]' },
  exceeded: { text: 'Excedido', colorClass: 'text-[#DC2626]' },
};

export function CategoryBreakdown({ items, onSelectCategory }: CategoryBreakdownProps) {
  const nonZeroItems = items.filter((item) => item.total > 0);

  return (
    <section className="h-full bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
            Distribución por categoría
          </h2>
          <p className="text-xs text-[#64748B]">
            Participación en el periodo y seguimiento de presupuesto
          </p>
        </div>
      </div>

      {nonZeroItems.length === 0 ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-[#E2E8F0] rounded-md text-xs text-[#64748B]">
          Registra un gasto para ver el desglose por categoría.
        </div>
      ) : (
        <div className="space-y-3.5">
          {nonZeroItems.slice(0, 6).map((item) => {
            const hex = getCategoryHex(item.colorToken);
            const statusMeta = BUDGET_STATUS_LABEL[item.budgetStatus];
            const barWidth = Math.min(100, Math.max(4, item.percentage));

            return (
              <div key={item.categoryId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectCategory?.(item.categoryId)}
                    className="inline-flex items-center gap-2 font-medium text-[#0F172A] hover:text-[#0F766E] truncate cursor-pointer text-left"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="truncate">{item.categoryName}</span>
                    <span className="text-[#64748B] font-normal">
                      · {item.count}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num font-semibold text-[#0F172A]">
                      {formatPEN(item.total)}
                    </span>
                    <span className="font-mono-num text-[#64748B] w-11 text-right">
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden">
                  <div
                    className="h-full rounded-full cc-transition"
                    style={{
                      width: `${barWidth}%`,
                      backgroundColor:
                        item.budgetStatus === 'exceeded'
                          ? '#DC2626'
                          : item.budgetStatus === 'warning'
                            ? '#D97706'
                            : hex,
                    }}
                  />
                </div>

                {statusMeta && item.monthlyBudget !== null && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-medium ${statusMeta.colorClass}`}>
                      {statusMeta.text}
                    </span>
                    <span className="font-mono-num text-[#64748B]">
                      Meta: {formatPEN(item.monthlyBudget)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
          {nonZeroItems.length > 6 && (
            <p className="pt-1 text-[11px] text-[#64748B] text-right">
              +{nonZeroItems.length - 6}{' '}
              {nonZeroItems.length - 6 === 1 ? 'categoría más' : 'categorías más'} en el periodo
            </p>
          )}
        </div>
      )}
    </section>
  );
}

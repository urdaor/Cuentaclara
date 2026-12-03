import { useState } from 'react';
import { getCategoryHex } from '../domain/constants.ts';
import type { DonutSlice } from '../domain/analytics.ts';
import { formatPEN } from '../domain/tax.ts';

interface CategoryDonutChartProps {
  slices: DonutSlice[];
  totalSpent: number;
  onSelectCategory?: (categoryId: string) => void;
}

export function CategoryDonutChart({
  slices,
  totalSpent,
  onSelectCategory,
}: CategoryDonutChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let accumulatedPct = 0;

  const activeSlice = selectedIdx !== null ? slices[selectedIdx] ?? null : null;

  return (
    <section className="h-full bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-4">
      <div>
        <h2 className="font-heading text-base font-bold text-[#0F172A]">
          ¿En qué se va tu dinero?
        </h2>
        <p className="text-sm text-[#64748B]">
          Toca una categoría para ver esos gastos en detalle
        </p>
      </div>

      {slices.length === 0 ? (
        <div className="h-52 flex items-center justify-center border border-dashed border-[#E2E8F0] rounded-xl text-sm text-[#64748B] text-center px-4">
          Anota un gasto para ver en qué se distribuye tu dinero.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative w-44 h-44 shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label="Gráfico circular de gastos por categoría"
            >
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="22"
              />
              {slices.map((slice, idx) => {
                const dashLength = (slice.percentage / 100) * circumference;
                const dashOffset = -(accumulatedPct / 100) * circumference;
                accumulatedPct += slice.percentage;
                const hex = getCategoryHex(slice.colorToken);
                const isSelected = selectedIdx === idx;

                return (
                  <circle
                    key={`${slice.categoryId}-${idx}`}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={hex}
                    strokeWidth={isSelected ? '26' : '22'}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="cursor-pointer cc-transition"
                    onClick={() => setSelectedIdx(isSelected ? null : idx)}
                  />
                );
              })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
              <span className="text-xs font-medium text-[#64748B] truncate max-w-[100px]">
                {activeSlice ? activeSlice.name : 'Total'}
              </span>
              <span className="font-mono-num text-base font-bold text-[#0F172A]">
                {formatPEN(activeSlice ? activeSlice.total : totalSpent)}
              </span>
              {activeSlice && (
                <span className="text-xs font-semibold text-[#0F766E]">
                  {activeSlice.percentage.toFixed(0)}%
                </span>
              )}
            </div>
          </div>

          <div className="w-full space-y-2">
            {slices.map((slice, idx) => {
              const hex = getCategoryHex(slice.colorToken);
              const isSelected = selectedIdx === idx;
              return (
                <button
                  key={`${slice.categoryId}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    if (slice.categoryId !== 'otros' || slices.length <= 5) {
                      onSelectCategory?.(slice.categoryId);
                    }
                  }}
                  className={`cc-transition w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer ${
                    isSelected
                      ? 'border-[#0F766E] bg-[#0F766E]/5'
                      : 'border-[#E2E8F0] hover:border-[#0F766E]/50 bg-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="text-sm font-semibold text-[#0F172A] truncate">
                      {slice.name}
                    </span>
                  </span>

                  <span className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-sm font-bold text-[#0F172A]">
                      {formatPEN(slice.total)}
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-[#64748B] w-11 text-right">
                      {slice.percentage.toFixed(0)}%
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import type { TrendBucket } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';

interface TrendChartProps {
  buckets: TrendBucket[];
  title: string;
  subtitle: string;
}

export function TrendChart({ buckets, title, subtitle }: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxTotal = Math.max(1, ...buckets.map((b) => b.total));
  const hasAnySpending = buckets.some((b) => b.total > 0);
  const hovered = hoveredIdx !== null ? buckets[hoveredIdx] ?? null : null;

  const labelStep = buckets.length > 16 ? 5 : buckets.length > 10 ? 2 : 1;

  return (
    <section className="h-full bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="font-heading text-sm font-semibold text-[#0F172A]">{title}</h2>
          <p className="text-xs text-[#64748B]">{subtitle}</p>
        </div>

        <div className="text-right min-h-[34px]">
          {hovered ? (
            <div className="text-xs">
              <div className="font-mono-num font-semibold text-[#0F766E]">
                {formatPEN(hovered.total)}
              </div>
              <div className="text-[#64748B]">
                {hovered.label} · {hovered.count}{' '}
                {hovered.count === 1 ? 'mov.' : 'movs.'}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#64748B]">Pasa el cursor por una barra</div>
          )}
        </div>
      </div>

      {!hasAnySpending ? (
        <div className="h-44 flex items-center justify-center border border-dashed border-[#E2E8F0] rounded-md text-xs text-[#64748B]">
          No hay gastos registrados en este rango de fechas.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="h-44 flex items-end gap-1 sm:gap-1.5 pt-3 border-b border-[#E2E8F0]">
            {buckets.map((bucket, idx) => {
              const heightPct =
                bucket.total > 0 ? Math.max(6, Math.round((bucket.total / maxTotal) * 100)) : 2;
              const active = hoveredIdx === idx || bucket.isHighlighted;
              return (
                <button
                  key={bucket.key}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  aria-label={`${bucket.label}: ${formatPEN(bucket.total)}`}
                  className="flex-1 h-full flex items-end justify-center group cursor-pointer focus:outline-none"
                >
                  <span
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[34px] rounded-t cc-transition ${
                      bucket.total === 0
                        ? 'bg-[#E2E8F0]/70'
                        : active
                          ? 'bg-[#0F766E]'
                          : 'bg-[#0F766E]/65 group-hover:bg-[#0F766E]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {buckets.map((bucket, idx) => {
              const showLabel =
                idx % labelStep === 0 ||
                (idx === buckets.length - 1 && idx % labelStep >= 2);
              return (
                <div
                  key={bucket.key}
                  className="flex-1 text-center text-[10px] font-mono-num text-[#64748B] whitespace-nowrap"
                >
                  {showLabel ? bucket.label : ''}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

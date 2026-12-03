import { useState } from 'react';
import type { TrendBucket } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';

interface TrendChartProps {
  buckets: TrendBucket[];
  title: string;
  subtitle: string;
}

export function TrendChart({ buckets, title, subtitle }: TrendChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const maxTotal = Math.max(1, ...buckets.map((b) => b.total));
  const nonZeroBuckets = buckets.filter((b) => b.total > 0);
  const hasAnySpending = nonZeroBuckets.length > 0;
  const avgPerActiveBucket = hasAnySpending
    ? nonZeroBuckets.reduce((sum, b) => sum + b.total, 0) / buckets.length
    : 0;
  const avgPct = Math.min(95, Math.max(5, Math.round((avgPerActiveBucket / maxTotal) * 100)));
  const activeBucket = selectedIdx !== null ? buckets[selectedIdx] ?? null : null;

  const labelStep = buckets.length > 16 ? 5 : buckets.length > 10 ? 2 : 1;

  return (
    <section className="h-full bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="font-heading text-base font-bold text-[#0F172A]">{title}</h2>
          <p className="text-sm text-[#64748B]">{subtitle}</p>
        </div>

        <div className="text-right min-h-[42px] flex items-center">
          {activeBucket ? (
            <div className="rounded-lg bg-[#0F766E]/10 border border-[#0F766E]/25 px-3 py-1.5 text-sm">
              <div className="font-mono-num font-bold text-[#0F766E]">
                {formatPEN(activeBucket.total)}
              </div>
              <div className="text-xs text-[#0F172A]">
                {activeBucket.label} · {activeBucket.count}{' '}
                {activeBucket.count === 1 ? 'gasto' : 'gastos'}
              </div>
            </div>
          ) : (
            <div className="text-xs sm:text-sm text-[#64748B]">
              Toca una barra para ver el monto
            </div>
          )}
        </div>
      </div>

      {!hasAnySpending ? (
        <div className="h-48 flex items-center justify-center border border-dashed border-[#E2E8F0] rounded-xl text-sm text-[#64748B] text-center px-4">
          No hay gastos registrados en este rango de fechas.
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative h-48 flex items-end gap-1 sm:gap-1.5 pt-4 border-b border-[#E2E8F0]">
            {avgPerActiveBucket > 0 && (
              <div
                style={{ bottom: `${avgPct}%` }}
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#D97706]/70 flex justify-end"
              >
                <span className="text-[11px] font-medium text-[#D97706] bg-white/90 px-1.5 -mt-2.5 rounded">
                  Prom: {formatPEN(avgPerActiveBucket)}
                </span>
              </div>
            )}
            {buckets.map((bucket, idx) => {
              const heightPct =
                bucket.total > 0 ? Math.max(8, Math.round((bucket.total / maxTotal) * 100)) : 3;
              const active = selectedIdx === idx || bucket.isHighlighted;
              return (
                <button
                  key={bucket.key}
                  type="button"
                  onClick={() => setSelectedIdx(selectedIdx === idx ? null : idx)}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onFocus={() => setSelectedIdx(idx)}
                  aria-label={`${bucket.label}: ${formatPEN(bucket.total)}`}
                  className="flex-1 h-full flex items-end justify-center group cursor-pointer focus:outline-none"
                >
                  <span
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[38px] rounded-t-md cc-transition ${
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
                  className="flex-1 text-center text-xs font-mono-num text-[#64748B] whitespace-nowrap"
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

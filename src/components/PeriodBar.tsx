import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { getTodayIso, shiftPeriodReference } from '../domain/dates.ts';
import type { DateRange, FilterState, PeriodGranularity } from '../domain/types.ts';

interface PeriodBarProps {
  filters: FilterState;
  range: DateRange;
  onChangeFilters: (updater: (prev: FilterState) => FilterState) => void;
}

const GRANULARITY_OPTIONS: { value: PeriodGranularity; label: string }[] = [
  { value: 'daily', label: 'Hoy / Día' },
  { value: 'weekly', label: 'Semana' },
  { value: 'monthly', label: 'Mes' },
  { value: 'yearly', label: 'Año' },
  { value: 'custom', label: 'Fechas' },
];

export function PeriodBar({ filters, range, onChangeFilters }: PeriodBarProps) {
  const today = getTodayIso();
  const isCustom = filters.granularity === 'custom';

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
      <div
        role="tablist"
        aria-label="Periodo de análisis"
        className="inline-flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-1"
      >
        {GRANULARITY_OPTIONS.map((opt) => {
          const active = filters.granularity === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  granularity: opt.value,
                }))
              }
              className={`cc-transition min-h-[40px] px-3.5 py-2 rounded-md text-sm font-semibold cursor-pointer ${
                active
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-between xl:justify-end">
        {!isCustom ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Periodo anterior"
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  referenceDate: shiftPeriodReference(prev.granularity, prev.referenceDate, -1),
                }))
              }
              className="cc-transition min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] min-w-[176px] justify-center">
              <Calendar className="w-4 h-4 text-[#0F766E]" />
              <span>{range.label}</span>
            </div>

            <button
              type="button"
              aria-label="Periodo siguiente"
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  referenceDate: shiftPeriodReference(prev.granularity, prev.referenceDate, 1),
                }))
              }
              className="cc-transition min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {filters.referenceDate !== today && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    referenceDate: today,
                  }))
                }
                className="cc-transition px-2.5 py-1.5 rounded border border-[#E2E8F0] text-xs font-medium text-[#0F766E] hover:bg-[#0F766E]/5 cursor-pointer"
              >
                Hoy
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-[#64748B]">
              <span>Desde</span>
              <input
                type="date"
                value={filters.customStart}
                onChange={(e) =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    customStart: e.target.value,
                  }))
                }
                className="font-mono-num rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#0F172A]"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#64748B]">
              <span>Hasta</span>
              <input
                type="date"
                value={filters.customEnd}
                onChange={(e) =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    customEnd: e.target.value,
                  }))
                }
                className="font-mono-num rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#0F172A]"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

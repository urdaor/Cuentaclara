import { AlertTriangle, CheckCircle2, PiggyBank } from 'lucide-react';
import type { BudgetThermometerData } from '../domain/analytics.ts';
import { formatPEN } from '../domain/tax.ts';

interface BudgetThermometerProps {
  data: BudgetThermometerData;
  monthLabel: string;
  onConfigureBudget: () => void;
}

export function BudgetThermometer({
  data,
  monthLabel,
  onConfigureBudget,
}: BudgetThermometerProps) {
  if (data.status === 'none' || data.budget === null || data.remaining === null) {
    return (
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-heading text-base font-bold text-[#0F172A]">
              Pon un límite de gasto para {monthLabel}
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5">
              Así verás con un semáforo fácil cuánto dinero te queda disponible en el mes.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onConfigureBudget}
          className="cc-transition min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] text-white text-sm font-semibold cursor-pointer shrink-0"
        >
          Fijar mi límite mensual
        </button>
      </section>
    );
  }

  const barWidth = Math.min(100, Math.max(4, data.percentage));
  const isExceeded = data.status === 'exceeded';
  const isWarning = data.status === 'warning';

  const barColor = isExceeded
    ? 'bg-[#DC2626]'
    : isWarning
      ? 'bg-[#D97706]'
      : 'bg-[#16A34A]';

  const badgeClass = isExceeded
    ? 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30'
    : isWarning
      ? 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30'
      : 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30';

  const statusText = isExceeded
    ? `Te pasaste por ${formatPEN(Math.abs(data.remaining))}`
    : `Te quedan ${formatPEN(data.remaining)}`;

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-[#0F172A]">
            ¿Cuánto te queda este mes?
          </h2>
          <p className="text-sm text-[#64748B]">
            Has gastado <strong className="text-[#0F172A]">{formatPEN(data.spent)}</strong> de tu
            límite de <strong className="text-[#0F172A]">{formatPEN(data.budget)}</strong>
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-bold ${badgeClass}`}
        >
          {isExceeded || isWarning ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{statusText}</span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={Math.round(data.percentage)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Porcentaje del presupuesto mensual usado"
        className="h-5 w-full rounded-full bg-[#F1F5F9] border border-[#E2E8F0] overflow-hidden p-0.5"
      >
        <div
          className={`h-full rounded-full cc-transition ${barColor}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs sm:text-sm text-[#64748B]">
        <span>Usado: {data.percentage.toFixed(0)}%</span>
        <button
          type="button"
          onClick={onConfigureBudget}
          className="font-semibold text-[#0F766E] hover:underline cursor-pointer py-1"
        >
          Cambiar límite
        </button>
      </div>
    </section>
  );
}

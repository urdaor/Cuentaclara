import { FileSpreadsheet } from 'lucide-react';
import { getDocumentTypeShortLabel } from '../domain/constants.ts';
import { formatShortDisplayDate, type PeriodKPIs } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';
import type { Category, Expense } from '../domain/types.ts';

interface ReceiptsIgvViewProps {
  kpis: PeriodKPIs;
  expenses: Expense[];
  categories: Category[];
  onSelectExpense: (expense: Expense) => void;
  onExportExcel: () => void;
}

export function ReceiptsIgvView({
  kpis,
  expenses,
  categories,
  onSelectExpense,
  onExportExcel,
}: ReceiptsIgvViewProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const formalReceipts = expenses.filter((e) => e.documentType !== 'sin_comprobante');
  const receiptsWithValidRuc = expenses.filter((e) => /^(10|20)\d{9}$/.test(e.ruc));

  return (
    <div className="space-y-5">
      {/* Tax KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">Base imponible / Subtotal</div>
          <div className="font-mono-num text-2xl font-semibold text-[#0F172A] mt-1">
            {formatPEN(kpis.totalSubtotal)}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            Acumulado sin IGV en el periodo
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">IGV total registrado (18%)</div>
          <div className="font-mono-num text-2xl font-semibold text-[#0F766E] mt-1">
            {formatPEN(kpis.totalIgv)}
          </div>
          <div className="text-[11px] text-[#16A34A] font-medium mt-1">
            {receiptsWithValidRuc.length} comprobantes con RUC validado
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">Respaldo tributario</div>
          <div className="font-mono-num text-2xl font-semibold text-[#0F172A] mt-1">
            {kpis.formalDocumentCount} / {kpis.receiptCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            Movimientos con boleta, factura, recibo o ticket
          </div>
        </div>
      </div>

      {/* Breakdown by Document Type */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
              Resumen por tipo de comprobante
            </h2>
            <p className="text-xs text-[#64748B]">
              Desglose contable de base imponible, IGV y total pagado
            </p>
          </div>
          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={onExportExcel}
            className="cc-transition inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-45 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F766E]" />
            Exportar libro IGV (.xlsx)
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 pl-4 pr-3">Tipo de comprobante</th>
                <th className="py-2.5 px-3 text-right">Cantidad</th>
                <th className="py-2.5 px-3 text-right">Subtotal</th>
                <th className="py-2.5 px-3 text-right">IGV</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {kpis.byDocumentType.map((row) => (
                <tr key={row.documentType} className="h-11 hover:bg-[#F8FAFC]">
                  <td className="py-2 pl-4 pr-3 font-medium text-[#0F172A]">{row.label}</td>
                  <td className="py-2 px-3 text-right font-mono-num text-[#64748B]">
                    {row.count}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-[#0F172A]">
                    {formatPEN(row.subtotal)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-[#0F766E]">
                    {formatPEN(row.igv)}
                  </td>
                  <td className="py-2 pl-3 pr-4 text-right font-mono-num font-semibold text-[#0F172A]">
                    {formatPEN(row.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Formal Receipts Ledger */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#E2E8F0]">
          <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
            Libro de comprobantes emitidos
          </h2>
          <p className="text-xs text-[#64748B]">
            {formalReceipts.length} comprobantes formales en el periodo seleccionado
          </p>
        </div>

        {formalReceipts.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#64748B]">
            No hay boletas, facturas ni recibos registrados en este periodo.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  <th className="py-2.5 pl-4 pr-3">Fecha</th>
                  <th className="py-2.5 px-3">Tipo · Serie</th>
                  <th className="py-2.5 px-3">RUC</th>
                  <th className="py-2.5 px-3">Emisor</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Categoría</th>
                  <th className="py-2.5 px-3 text-right">Subtotal</th>
                  <th className="py-2.5 px-3 text-right">IGV</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {formalReceipts.map((exp) => (
                  <tr
                    key={exp.id}
                    onClick={() => onSelectExpense(exp)}
                    className="h-11 hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <td className="py-2 pl-4 pr-3 font-mono-num text-[#64748B] whitespace-nowrap">
                      {formatShortDisplayDate(exp.date)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="font-medium text-[#0F172A]">
                        {getDocumentTypeShortLabel(exp.documentType)}
                      </span>
                      {exp.seriesNumber && (
                        <span className="font-mono-num text-[#64748B]">
                          {' '}
                          · {exp.seriesNumber}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono-num text-[#64748B] whitespace-nowrap">
                      {exp.ruc || '—'}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#0F172A] max-w-[200px] truncate">
                      {exp.merchantName || exp.description}
                    </td>
                    <td className="py-2 px-3 text-[#64748B] hidden md:table-cell">
                      {categoryMap.get(exp.categoryId) ?? 'Otros'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#64748B] whitespace-nowrap">
                      {formatPEN(exp.subtotal)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-[#0F766E] whitespace-nowrap">
                      {formatPEN(exp.igv)}
                    </td>
                    <td className="py-2 pl-3 pr-4 text-right font-mono-num font-semibold text-[#0F172A] whitespace-nowrap">
                      {formatPEN(exp.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import { Download, FileSpreadsheet, Pencil, Search, Trash2, X } from 'lucide-react';
import {
  DOCUMENT_TYPE_OPTIONS,
  getDocumentTypeShortLabel,
  getPaymentMethodLabel,
  PAYMENT_METHOD_OPTIONS,
} from '../domain/constants.ts';
import { formatShortDisplayDate } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';
import type {
  Category,
  DocumentType,
  Expense,
  FilterState,
  PaymentMethod,
} from '../domain/types.ts';

interface MovementsTableProps {
  expenses: Expense[];
  categories: Category[];
  filters: FilterState;
  showSearchAndFilters?: boolean;
  exportingExcel?: boolean;
  onChangeFilters: (updater: (prev: FilterState) => FilterState) => void;
  onSelectExpense: (expense: Expense) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onOpenNewExpense: () => void;
}

export function MovementsTable({
  expenses,
  categories,
  filters,
  showSearchAndFilters = true,
  exportingExcel = false,
  onChangeFilters,
  onSelectExpense,
  onEditExpense,
  onDeleteExpense,
  onExportExcel,
  onExportCsv,
  onOpenNewExpense,
}: MovementsTableProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const hasActiveSubFilters =
    filters.search.trim() !== '' ||
    filters.categoryId !== 'all' ||
    filters.documentType !== 'all' ||
    filters.paymentMethod !== 'all';

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
      <div className="px-4 py-3.5 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
            Movimientos del periodo
          </h2>
          <p className="text-xs text-[#64748B]">
            {expenses.length} {expenses.length === 1 ? 'registro visible' : 'registros visibles'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={expenses.length === 0 || exportingExcel}
            onClick={onExportExcel}
            className="cc-transition inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-45 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F766E]" />
            {exportingExcel ? 'Generando...' : 'Exportar Excel'}
          </button>

          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={onExportCsv}
            className="cc-transition inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {showSearchAndFilters && (
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder="Buscar por comercio, RUC, serie o nota..."
              className="w-full h-8 rounded-md border border-[#E2E8F0] bg-white pl-8 pr-3 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filtrar por categoría"
              value={filters.categoryId}
              onChange={(e) =>
                onChangeFilters((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="w-full h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filtrar por tipo de comprobante"
              value={filters.documentType}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  documentType: e.target.value as DocumentType | 'all',
                }))
              }
              className="w-full h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="all">Todos los docs.</option>
              {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filtrar por medio de pago"
              value={filters.paymentMethod}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  paymentMethod: e.target.value as PaymentMethod | 'all',
                }))
              }
              className="w-full h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="all">Todos los medios</option>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveSubFilters && (
            <div className="lg:col-span-1 flex items-center justify-end">
              <button
                type="button"
                onClick={() =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    search: '',
                    categoryId: 'all',
                    documentType: 'all',
                    paymentMethod: 'all',
                  }))
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Limpiar
              </button>
            </div>
          )}
        </div>
      )}

      {expenses.length === 0 ? (
        <div className="px-6 py-12 text-center space-y-2.5">
          <p className="text-sm font-medium text-[#0F172A]">
            {hasActiveSubFilters
              ? 'No hay movimientos que coincidan con los filtros activos'
              : 'No hay gastos registrados en este periodo'}
          </p>
          <p className="text-xs text-[#64748B]">
            {hasActiveSubFilters
              ? 'Prueba limpiando la búsqueda o cambiando la categoría.'
              : 'Escanea una boleta o registra un movimiento manual para comenzar.'}
          </p>
          {!hasActiveSubFilters && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenNewExpense}
                className="cc-transition inline-flex items-center rounded-md bg-[#0F766E] hover:bg-[#0D5E58] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                + Registrar gasto
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Compact List (< sm) so amounts are never clipped */}
          <ul className="sm:hidden divide-y divide-[#E2E8F0]">
            {expenses.map((expense) => {
              const catName = categoryMap.get(expense.categoryId) ?? 'Otros';
              const docShort = getDocumentTypeShortLabel(expense.documentType);

              return (
                <li
                  key={expense.id}
                  onClick={() => onSelectExpense(expense)}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] cc-transition cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-medium text-[#0F172A] truncate">
                      {expense.merchantName || expense.description}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      <span className="font-mono-num">{formatShortDisplayDate(expense.date)}</span>
                      <span> · {catName}</span>
                      <span> · {docShort}</span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <div className="text-right">
                      <div className="font-mono-num text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatPEN(expense.total)}
                      </div>
                      {expense.igv > 0 && (
                        <div className="font-mono-num text-[10px] text-[#64748B] whitespace-nowrap">
                          IGV {formatPEN(expense.igv)}
                        </div>
                      )}
                    </div>

                    <div
                      className="inline-flex items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Editar ${expense.merchantName || expense.description}`}
                        onClick={() => onEditExpense(expense)}
                        className="p-1.5 rounded text-[#64748B] hover:text-[#0F766E] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${expense.merchantName || expense.description}`}
                        onClick={() => onDeleteExpense(expense)}
                        className="p-1.5 rounded text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop / Tablet Table (>= sm) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  <th className="py-2.5 pl-4 pr-3">Fecha</th>
                  <th className="py-2.5 px-3">Comercio y detalle</th>
                  <th className="py-2.5 px-3 hidden lg:table-cell">Comprobante</th>
                  <th className="py-2.5 px-3">Categoría · Pago</th>
                  <th className="py-2.5 px-3 text-right hidden xl:table-cell">IGV</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {expenses.map((expense) => {
                  const catName = categoryMap.get(expense.categoryId) ?? 'Otros';
                  const docShort = getDocumentTypeShortLabel(expense.documentType);
                  const payLabel = getPaymentMethodLabel(expense.paymentMethod);

                  return (
                    <tr
                      key={expense.id}
                      onClick={() => onSelectExpense(expense)}
                      className="h-11 hover:bg-[#F8FAFC] cc-transition cursor-pointer"
                    >
                      <td className="py-2 pl-4 pr-3 font-mono-num text-[#64748B] whitespace-nowrap">
                        {formatShortDisplayDate(expense.date)}
                      </td>

                      <td className="py-2 px-3 max-w-[180px] lg:max-w-[210px]">
                        <div className="font-medium text-[#0F172A] truncate">
                          {expense.merchantName || expense.description}
                        </div>
                        {expense.merchantName && expense.description && (
                          <div className="text-[11px] text-[#64748B] truncate">
                            {expense.description}
                          </div>
                        )}
                      </td>

                      <td className="py-2 px-3 hidden lg:table-cell max-w-[175px] truncate text-[#64748B]">
                        <span>{docShort}</span>
                        {expense.seriesNumber && (
                          <span className="font-mono-num"> · {expense.seriesNumber}</span>
                        )}
                        {expense.ruc && (
                          <span className="font-mono-num"> · {expense.ruc}</span>
                        )}
                      </td>

                      <td className="py-2 px-3 max-w-[165px] truncate text-[#64748B]">
                        <span className="text-[#0F172A]">{catName}</span>
                        <span> · {payLabel}</span>
                      </td>

                      <td className="py-2 px-3 text-right font-mono-num text-[#64748B] hidden xl:table-cell whitespace-nowrap">
                        {expense.igv > 0 ? formatPEN(expense.igv) : '—'}
                      </td>

                      <td className="py-2 px-3 text-right font-mono-num font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatPEN(expense.total)}
                      </td>

                      <td
                        className="py-2 pl-2 pr-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Editar ${expense.merchantName || expense.description}`}
                            onClick={() => onEditExpense(expense)}
                            className="p-1.5 rounded text-[#64748B] hover:text-[#0F766E] hover:bg-[#0F766E]/5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Eliminar ${expense.merchantName || expense.description}`}
                            onClick={() => onDeleteExpense(expense)}
                            className="p-1.5 rounded text-[#64748B] hover:text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

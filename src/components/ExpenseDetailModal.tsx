import { useEffect } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { getDocumentTypeLabel, getPaymentMethodLabel } from '../domain/constants.ts';
import { formatShortDisplayDate } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';
import type { Category, Expense } from '../domain/types.ts';

interface ExpenseDetailModalProps {
  expense: Expense | null;
  categories: Category[];
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

export function ExpenseDetailModal({
  expense,
  categories,
  onClose,
  onEdit,
  onDelete,
}: ExpenseDetailModalProps) {
  useEffect(() => {
    if (!expense) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expense, onClose]);

  if (!expense) return null;

  const catName = categories.find((c) => c.id === expense.categoryId)?.name ?? 'Otros';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 id="detail-modal-title" className="font-heading text-base font-bold text-[#0F172A]">
              Detalle del comprobante
            </h2>
            <p className="text-xs text-[#64748B] font-mono-num">
              {formatShortDisplayDate(expense.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <div className="text-[#64748B]">Comercio / Proveedor</div>
            <div className="text-sm font-semibold text-[#0F172A] mt-0.5">
              {expense.merchantName || expense.description}
            </div>
            {expense.merchantName && expense.description && (
              <div className="text-[#64748B] mt-0.5">{expense.description}</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div>
              <div className="text-[#64748B]">Tipo de comprobante</div>
              <div className="font-medium text-[#0F172A] mt-0.5">
                {getDocumentTypeLabel(expense.documentType)}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">Serie - Número</div>
              <div className="font-mono-num font-medium text-[#0F172A] mt-0.5">
                {expense.seriesNumber || 'No registrado'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">RUC del emisor</div>
              <div className="font-mono-num font-medium text-[#0F172A] mt-0.5">
                {expense.ruc || 'Sin RUC'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">Categoría · Medio</div>
              <div className="font-medium text-[#0F172A] mt-0.5">
                {catName} · {getPaymentMethodLabel(expense.paymentMethod)}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <div className="flex justify-between text-[#64748B]">
              <span>Base imponible / Subtotal</span>
              <span className="font-mono-num">{formatPEN(expense.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>IGV (18%)</span>
              <span className="font-mono-num">{formatPEN(expense.igv)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#E2E8F0] text-sm font-semibold text-[#0F172A]">
              <span>Total pagado</span>
              <span className="font-mono-num text-[#0F766E]">{formatPEN(expense.total)}</span>
            </div>
          </div>

          {expense.notes && (
            <div>
              <div className="text-[#64748B]">Notas</div>
              <div className="text-[#0F172A] mt-0.5">{expense.notes}</div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(expense);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Eliminar
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(expense);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] hover:bg-[#0D5E58] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Editar movimiento
          </button>
        </div>
      </div>
    </div>
  );
}

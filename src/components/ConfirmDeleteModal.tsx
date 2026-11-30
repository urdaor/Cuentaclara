import { useEffect } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { formatPEN } from '../domain/tax.ts';
import type { Expense } from '../domain/types.ts';

interface ConfirmDeleteModalProps {
  expense: Expense | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  expense,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!expense) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expense, deleting, onCancel]);

  if (!expense) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-sm p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h2 id="delete-dialog-title" className="font-heading text-sm font-bold text-[#0F172A]">
              ¿Eliminar este gasto?
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Se eliminará{' '}
              <strong className="text-[#0F172A]">
                {expense.merchantName || expense.description}
              </strong>{' '}
              por{' '}
              <span className="font-mono-num font-semibold text-[#0F172A]">
                {formatPEN(expense.total)}
              </span>
              . Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="cc-transition rounded-md border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="cc-transition inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import { CATEGORY_COLOR_TOKENS, getCategoryHex } from '../domain/constants.ts';
import type { CategoryBreakdownItem } from '../domain/dates.ts';
import { formatPEN } from '../domain/tax.ts';
import type { Category, Expense } from '../domain/types.ts';

interface CategoriesViewProps {
  categories: Category[];
  breakdown: CategoryBreakdownItem[];
  allExpenses: Expense[];
  activeMonth: string;
  monthlyBudgetTotal: number | null;
  periodSpent: number;
  onSaveMonthlyBudget: (month: string, totalBudget: number | null) => Promise<void>;
  onCreateCategory: (input: {
    name: string;
    colorToken: string;
    monthlyBudget: number | null;
  }) => Promise<void>;
  onUpdateCategory: (
    categoryId: string,
    updates: Partial<{ name: string; colorToken: string; monthlyBudget: number | null }>,
  ) => Promise<void>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
}

export function CategoriesView({
  categories,
  breakdown,
  allExpenses,
  activeMonth,
  monthlyBudgetTotal,
  periodSpent,
  onSaveMonthlyBudget,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoriesViewProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('teal');
  const [newBudget, setNewBudget] = useState('');
  const [creating, setCreating] = useState(false);

  const [globalBudgetInput, setGlobalBudgetInput] = useState(
    monthlyBudgetTotal !== null ? String(monthlyBudgetTotal) : '',
  );
  const [savingGlobal, setSavingGlobal] = useState(false);

  useEffect(() => {
    setGlobalBudgetInput(monthlyBudgetTotal !== null ? String(monthlyBudgetTotal) : '');
  }, [monthlyBudgetTotal, activeMonth]);

  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editingBudgetValue, setEditingBudgetValue] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const breakdownMap = new Map(breakdown.map((b) => [b.categoryId, b]));
  const usedCategoryIds = new Set(allExpenses.map((e) => e.categoryId));

  const handleGlobalBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setSavingGlobal(true);
    try {
      const parsed = globalBudgetInput.trim() === '' ? null : Number(globalBudgetInput);
      await onSaveMonthlyBudget(
        activeMonth,
        parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo actualizar el presupuesto mensual.',
      );
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setActionError(null);
    setCreating(true);
    try {
      const parsedBudget = newBudget.trim() === '' ? null : Number(newBudget);
      await onCreateCategory({
        name: newName.trim(),
        colorToken: newColor,
        monthlyBudget:
          parsedBudget !== null && Number.isFinite(parsedBudget) && parsedBudget > 0
            ? parsedBudget
            : null,
      });
      setNewName('');
      setNewBudget('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo crear la categoría.',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSaveCategoryBudget = async (catId: string) => {
    setActionError(null);
    try {
      const parsed = editingBudgetValue.trim() === '' ? null : Number(editingBudgetValue);
      await onUpdateCategory(catId, {
        monthlyBudget:
          parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null,
      });
      setEditingBudgetId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo actualizar la meta.',
      );
    }
  };

  const handleDelete = async (catId: string) => {
    setActionError(null);
    try {
      await onDeleteCategory(catId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo eliminar la categoría.',
      );
    }
  };

  const globalRatio =
    monthlyBudgetTotal && monthlyBudgetTotal > 0
      ? periodSpent / monthlyBudgetTotal
      : null;

  return (
    <div className="space-y-5">
      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-[#DC2626]/30 bg-white px-4 py-3 text-xs text-[#DC2626]"
        >
          {actionError}
        </div>
      )}
      {/* Global Monthly Budget Card */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
              Presupuesto mensual general ({activeMonth})
            </h2>
            <p className="text-xs text-[#64748B]">
              Define un techo mensual del hogar para comparar el gasto del periodo actual.
            </p>
          </div>

          <form onSubmit={handleGlobalBudgetSubmit} className="flex items-center gap-2">
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-mono-num">
                S/
              </span>
              <input
                type="number"
                step="10"
                min="0"
                aria-label="Presupuesto mensual general"
                value={globalBudgetInput}
                onChange={(e) => setGlobalBudgetInput(e.target.value)}
                placeholder="Ej. 3200"
                className="font-mono-num w-36 rounded-md border border-[#E2E8F0] bg-white pl-8 pr-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <button
              type="submit"
              disabled={savingGlobal}
              className="cc-transition rounded-md bg-[#0F766E] hover:bg-[#0D5E58] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {savingGlobal ? 'Guardando...' : 'Guardar meta'}
            </button>
          </form>
        </div>

        {monthlyBudgetTotal !== null && monthlyBudgetTotal > 0 && globalRatio !== null && (
          <div className="mt-4 pt-4 border-t border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-semibold ${
                  globalRatio > 1
                    ? 'text-[#DC2626]'
                    : globalRatio >= 0.8
                      ? 'text-[#D97706]'
                      : 'text-[#16A34A]'
                }`}
              >
                {globalRatio > 1
                  ? 'Presupuesto excedido'
                  : globalRatio >= 0.8
                    ? 'Cerca del límite mensual'
                    : 'Dentro de presupuesto'}
              </span>
              <span className="font-mono-num text-[#0F172A]">
                {formatPEN(periodSpent)} / {formatPEN(monthlyBudgetTotal)} (
                {(globalRatio * 100).toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden">
              <div
                className="h-full rounded-full cc-transition"
                style={{
                  width: `${Math.min(100, globalRatio * 100)}%`,
                  backgroundColor:
                    globalRatio > 1
                      ? '#DC2626'
                      : globalRatio >= 0.8
                        ? '#D97706'
                        : '#0F766E',
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Create New Category */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <h2 className="font-heading text-sm font-semibold text-[#0F172A] mb-3">
          Agregar categoría personalizada
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Nombre de categoría
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Mascotas, Gimnasio, Mantenimiento"
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Color</label>
            <select
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              {CATEGORY_COLOR_TOKENS.map((c) => (
                <option key={c.token} value={c.token}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Meta mensual (S/)
            </label>
            <input
              type="number"
              min="0"
              step="10"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              placeholder="Opcional"
              className="font-mono-num w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="w-full cc-transition inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0F766E] hover:bg-[#0D5E58] disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Crear
            </button>
          </div>
        </form>
      </section>

      {/* Category Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#E2E8F0]">
          <h2 className="font-heading text-sm font-semibold text-[#0F172A]">
            Categorías y presupuestos mensuales
          </h2>
          <p className="text-xs text-[#64748B]">
            Haz clic en el monto de meta mensual para editar el límite por categoría.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 pl-4 pr-3">Categoría</th>
                <th className="py-2.5 px-3 text-right">Gastado en periodo</th>
                <th className="py-2.5 px-3 text-right">Meta mensual</th>
                <th className="py-2.5 px-3">Estado</th>
                <th className="py-2.5 pl-2 pr-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {categories.map((cat) => {
                const stats = breakdownMap.get(cat.id);
                const spent = stats?.total ?? 0;
                const status = stats?.budgetStatus ?? 'none';
                const inUse = usedCategoryIds.has(cat.id);
                const isEditing = editingBudgetId === cat.id;

                return (
                  <tr key={cat.id} className="h-11 hover:bg-[#F8FAFC]">
                    <td className="py-2 pl-4 pr-3">
                      <div className="inline-flex items-center gap-2 font-medium text-[#0F172A]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: getCategoryHex(cat.colorToken) }}
                        />
                        <span>{cat.name}</span>
                      </div>
                    </td>

                    <td className="py-2 px-3 text-right font-mono-num font-semibold text-[#0F172A]">
                      {formatPEN(spent)}
                    </td>

                    <td className="py-2 px-3 text-right font-mono-num">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1 justify-end">
                          <input
                            type="number"
                            min="0"
                            step="10"
                            aria-label={`Meta mensual para ${cat.name}`}
                            value={editingBudgetValue}
                            onChange={(e) => setEditingBudgetValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSaveCategoryBudget(cat.id);
                              } else if (e.key === 'Escape') {
                                setEditingBudgetId(null);
                              }
                            }}
                            className="font-mono-num w-24 rounded border border-[#0F766E] px-2 py-1 text-xs text-right"
                            autoFocus
                          />
                          <button
                            type="button"
                            aria-label="Confirmar presupuesto"
                            onClick={() => void handleSaveCategoryBudget(cat.id)}
                            className="p-1 text-[#16A34A] hover:bg-[#16A34A]/10 rounded cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudgetId(cat.id);
                            setEditingBudgetValue(
                              cat.monthlyBudget !== null ? String(cat.monthlyBudget) : '',
                            );
                          }}
                          className="text-[#0F766E] hover:underline cursor-pointer"
                        >
                          {cat.monthlyBudget !== null
                            ? formatPEN(cat.monthlyBudget)
                            : 'Sin límite'}
                        </button>
                      )}
                    </td>

                    <td className="py-2 px-3">
                      {status === 'ok' && (
                        <span className="font-medium text-[#16A34A]">Dentro de presupuesto</span>
                      )}
                      {status === 'warning' && (
                        <span className="font-medium text-[#D97706]">Cerca del límite</span>
                      )}
                      {status === 'exceeded' && (
                        <span className="font-medium text-[#DC2626]">Excedido</span>
                      )}
                      {status === 'none' && (
                        <span className="text-[#64748B]">Sin meta definida</span>
                      )}
                    </td>

                    <td className="py-2 pl-2 pr-4 text-right">
                      {!cat.isDefault && !inUse ? (
                        <button
                          type="button"
                          aria-label={`Eliminar categoría ${cat.name}`}
                          onClick={() => void handleDelete(cat.id)}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">
                          {cat.isDefault ? 'Base' : 'En uso'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

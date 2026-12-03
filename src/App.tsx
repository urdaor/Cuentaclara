import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDownRight,
  ArrowUpRight,
  Cloud,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Plus,
  Receipt,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { BudgetThermometer } from './components/BudgetThermometer.tsx';
import { CategoriesView } from './components/CategoriesView.tsx';
import { CategoryDonutChart } from './components/CategoryDonutChart.tsx';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal.tsx';
import { ExpenseDetailModal } from './components/ExpenseDetailModal.tsx';
import { ExpenseModal } from './components/ExpenseModal.tsx';
import { MovementsTable } from './components/MovementsTable.tsx';
import { PeriodBar } from './components/PeriodBar.tsx';
import { ReceiptsIgvView } from './components/ReceiptsIgvView.tsx';
import { TrendChart } from './components/TrendChart.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import {
  QuickStartGuide,
  hasCompletedOnboarding,
} from './features/onboarding/QuickStartGuide.tsx';
import {
  computeBudgetThermometer,
  computeDonutBreakdown,
  computeMonthComparison,
} from './domain/analytics.ts';
import {
  computePeriodKPIs,
  getTodayIso,
  getTrendBuckets,
} from './domain/dates.ts';
import {
  buildExportFilename,
  generateCsvContent,
  triggerDownload,
} from './domain/export.ts';
import { applyExpenseFilters } from './domain/filters.ts';
import { formatPEN } from './domain/tax.ts';
import type {
  AppSection,
  Category,
  Expense,
  ExpenseInput,
  FilterState,
  MonthlyBudget,
} from './domain/types.ts';
import { getFirebaseServices, isFirebaseConfigured } from './services/firebaseClient.ts';
import { PREVIEW_USER_ID } from './services/previewData.ts';
import { checkApiHealth } from './services/receiptApi.ts';
import {
  FirebaseRepository,
  PreviewRepository,
  type CuentaClaraRepository,
} from './services/repository.ts';

const NAV_ITEMS: { id: AppSection; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'resumen', label: 'Inicio', shortLabel: 'Inicio', icon: LayoutDashboard },
  { id: 'movimientos', label: 'Mis Gastos', shortLabel: 'Gastos', icon: ListOrdered },
  {
    id: 'categorias',
    label: 'Mis Límites',
    shortLabel: 'Límites',
    icon: FolderKanban,
  },
  { id: 'comprobantes', label: 'Boletas', shortLabel: 'Boletas', icon: Receipt },
];

const SECTION_HEADERS: Record<AppSection, { title: string; subtitle: string }> = {
  resumen: {
    title: 'Inicio',
    subtitle: 'Mira cuánto gastaste y cuánto te queda de forma sencilla',
  },
  movimientos: {
    title: 'Mis Gastos',
    subtitle: 'Todos tus gastos ordenados por fecha y fáciles de buscar',
  },
  categorias: {
    title: 'Mis Límites',
    subtitle: 'Pon un tope mensual para cuidar tu bolsillo',
  },
  comprobantes: {
    title: 'Boletas y Facturas',
    subtitle: 'Tus comprobantes guardados y resumen para contabilidad',
  },
};

export function App() {
  const firebase = useMemo(() => getFirebaseServices(), []);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!firebase);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const [repository, setRepository] = useState<CuentaClaraRepository | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  const [activeSection, setActiveSection] = useState<AppSection>('resumen');
  const today = getTodayIso();
  const [filters, setFilters] = useState<FilterState>({
    granularity: 'monthly',
    referenceDate: today,
    customStart: `${today.slice(0, 8)}01`,
    customEnd: today,
    search: '',
    categoryId: 'all',
    documentType: 'all',
    paymentMethod: 'all',
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'manual' | 'scan'>('manual');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => !hasCompletedOnboarding());
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(
    null,
  );

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    void checkApiHealth().then((health) => {
      setGeminiConfigured(health.geminiConfigured);
    });
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!firebase) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(firebase.auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, [firebase]);

  // Select active repository
  useEffect(() => {
    if (firebaseUser && firebase) {
      setPreviewMode(false);
      setRepository(new FirebaseRepository(firebase.db));
      return;
    }
    if (previewMode) {
      setRepository(new PreviewRepository());
      return;
    }
    setRepository(null);
    setExpenses([]);
    setCategories([]);
    setBudgets([]);
  }, [firebaseUser, firebase, previewMode]);

  const activeUserId = firebaseUser?.uid ?? (previewMode ? PREVIEW_USER_ID : null);

  // Subscribe to real-time collections
  useEffect(() => {
    if (!repository || !activeUserId) return;
    setLoadingData(true);
    setDataError(null);

    let gotCategories = false;
    let gotExpenses = false;

    const markReadyIfBoth = () => {
      if (gotCategories && gotExpenses) {
        setLoadingData(false);
      }
    };

    const unsub = repository.subscribeUserData(activeUserId, {
      onExpenses: (nextExpenses) => {
        setExpenses(nextExpenses);
        gotExpenses = true;
        markReadyIfBoth();
      },
      onCategories: (nextCategories) => {
        setCategories(nextCategories);
        gotCategories = true;
        markReadyIfBoth();
        if (nextCategories.length === 0) {
          void repository.seedDefaultCategoriesIfEmpty(activeUserId, nextCategories);
        }
      },
      onBudgets: (nextBudgets) => {
        setBudgets(nextBudgets);
      },
      onError: (err) => {
        setLoadingData(false);
        setDataError(
          `No se pudo sincronizar con la nube (${err.message}). Verifica tu conexión y reglas de Firestore.`,
        );
      },
    });

    return () => unsub();
  }, [repository, activeUserId]);

  const signInAttemptRef = useRef(0);

  // If the user closes the Google popup manually, Firebase can take several
  // seconds (or hang under COOP) before rejecting. Reset signingIn shortly
  // after focus returns to the main window so the button doesn't stay stuck.
  useEffect(() => {
    if (!signingIn) return;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;

    const scheduleResetOnReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        setSigningIn(false);
      }, 800);
    };

    window.addEventListener('focus', scheduleResetOnReturn);
    document.addEventListener('visibilitychange', scheduleResetOnReturn);
    return () => {
      if (resetTimer) clearTimeout(resetTimer);
      window.removeEventListener('focus', scheduleResetOnReturn);
      document.removeEventListener('visibilitychange', scheduleResetOnReturn);
    };
  }, [signingIn]);

  const handleGoogleSignIn = async () => {
    if (!firebase) return;
    const attemptId = ++signInAttemptRef.current;
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(firebase.auth, firebase.googleProvider);
    } catch (err) {
      if (signInAttemptRef.current !== attemptId) return;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.',
        );
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'No se pudo completar el inicio de sesión con Google.',
        );
      }
    } finally {
      if (signInAttemptRef.current === attemptId) {
        setSigningIn(false);
      }
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser && firebase) {
      await signOut(firebase.auth);
    }
    setPreviewMode(false);
  };

  const facetFilteredExpenses = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return expenses.filter((expense) => {
      if (filters.categoryId !== 'all' && expense.categoryId !== filters.categoryId) {
        return false;
      }
      if (filters.documentType !== 'all' && expense.documentType !== filters.documentType) {
        return false;
      }
      if (filters.paymentMethod !== 'all' && expense.paymentMethod !== filters.paymentMethod) {
        return false;
      }
      if (query) {
        const haystack = [
          expense.merchantName,
          expense.ruc,
          expense.seriesNumber,
          expense.description,
          expense.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [expenses, filters.search, filters.categoryId, filters.documentType, filters.paymentMethod]);

  const { range, filteredExpenses } = useMemo(
    () => applyExpenseFilters(expenses, filters),
    [expenses, filters],
  );

  const kpis = useMemo(
    () => computePeriodKPIs(filteredExpenses, categories, range.days),
    [filteredExpenses, categories, range.days],
  );

  const trendBuckets = useMemo(
    () =>
      getTrendBuckets(
        filters.granularity === 'daily' ? facetFilteredExpenses : filteredExpenses,
        filters.granularity,
        filters.referenceDate,
        range,
      ),
    [facetFilteredExpenses, filteredExpenses, filters.granularity, filters.referenceDate, range],
  );

  const activeMonthKey = filters.referenceDate.slice(0, 7);
  const monthlyExpensesForBudget = useMemo(
    () => expenses.filter((e) => e.date.startsWith(activeMonthKey)),
    [expenses, activeMonthKey],
  );
  const activeMonthlyBudget =
    budgets.find((b) => b.month === activeMonthKey)?.totalBudget ?? null;
  const monthlySpentTotal = useMemo(
    () => monthlyExpensesForBudget.reduce((sum, e) => sum + e.total, 0),
    [monthlyExpensesForBudget],
  );
  const budgetThermometer = useMemo(
    () => computeBudgetThermometer(monthlySpentTotal, activeMonthlyBudget),
    [monthlySpentTotal, activeMonthlyBudget],
  );
  const monthComparison = useMemo(
    () => computeMonthComparison(expenses, activeMonthKey),
    [expenses, activeMonthKey],
  );
  const donutSlices = useMemo(
    () => computeDonutBreakdown(kpis.byCategory, 5),
    [kpis.byCategory],
  );
  const hasActiveSubFilters =
    filters.search.trim() !== '' ||
    filters.categoryId !== 'all' ||
    filters.documentType !== 'all' ||
    filters.paymentMethod !== 'all';

  const handleOpenNewModal = (mode: 'manual' | 'scan') => {
    setEditingExpense(null);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleSaveExpense = async (input: ExpenseInput, editingId?: string) => {
    if (!repository || !activeUserId) return;
    if (editingId) {
      await repository.updateExpense(activeUserId, editingId, input);
      showToast('Movimiento actualizado.');
    } else {
      await repository.createExpense(activeUserId, input);
      showToast('Gasto guardado correctamente.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!repository || !activeUserId || !deletingExpense) return;
    setIsDeleting(true);
    try {
      await repository.deleteExpense(activeUserId, deletingExpense.id);
      setDeletingExpense(null);
      showToast('Movimiento eliminado.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Error al eliminar el gasto.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    if (filteredExpenses.length === 0) return;
    setExportingExcel(true);
    try {
      const { generateXlsxBuffer } = await import('./domain/xlsxExport.ts');
      const buffer = await generateXlsxBuffer(
        filteredExpenses,
        categories,
        range.label,
      );
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      triggerDownload(blob, buildExportFilename(range.label, 'xlsx'));
      showToast('Reporte Excel (.xlsx) descargado.');
    } catch {
      showToast('No se pudo generar el archivo Excel.', 'error');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredExpenses.length === 0) return;
    const csv = generateCsvContent(filteredExpenses, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, buildExportFilename(range.label, 'csv'));
    showToast('Reporte CSV descargado.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="space-y-3 w-full max-w-sm">
          <div className="h-6 bg-[#E2E8F0] rounded animate-pulse w-40 mx-auto" />
          <div className="h-24 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (!activeUserId) {
    return (
      <WelcomeScreen
        firebaseConfigured={isFirebaseConfigured}
        signingIn={signingIn}
        authError={authError}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onStartPreview={() => setPreviewMode(true)}
      />
    );
  }

  const userDisplayName =
    firebaseUser?.displayName || (previewMode ? 'Modo Vista Previa' : 'Mi Cuenta');
  const userEmail =
    firebaseUser?.email ||
    (previewMode ? 'Datos de ejemplo en memoria' : 'Sincronización activa');

  const sectionMeta = SECTION_HEADERS[activeSection];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8F0] z-30">
        <div className="px-5 py-5 border-b border-[#E2E8F0] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0F766E] flex items-center justify-center text-white font-heading font-bold text-base">
            C
          </div>
          <div>
            <div className="font-heading font-bold text-base tracking-tight text-[#0F172A]">
              CuentaClara
            </div>
            <div className="text-[11px] text-[#64748B]">Control familiar · PEN</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`cc-transition w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-left ${
                  active
                    ? 'bg-[#0F766E]/10 text-[#0F766E] font-semibold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0] space-y-2.5">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              {previewMode ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                  <span className="text-[#D97706]">Vista previa en memoria</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span className="text-[#16A34A]">Sincronizado en la nube</span>
                </>
              )}
            </div>
            <div className="text-xs font-medium text-[#0F172A] truncate mt-1">
              {userDisplayName}
            </div>
            <div className="text-[11px] text-[#64748B] truncate">{userEmail}</div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="cc-transition w-full flex items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {previewMode ? 'Salir de vista previa' : 'Cerrar sesión'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-16 lg:pb-8">
        {/* Top Clean Header */}
        <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-4 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="lg:hidden w-7 h-7 rounded-md bg-[#0F766E] flex items-center justify-center text-white font-heading font-bold text-sm">
                C
              </div>
              <div>
                <h1 className="font-heading text-lg sm:text-xl font-bold tracking-tight text-[#0F172A]">
                  {sectionMeta.title}
                </h1>
                <p className="text-xs text-[#64748B] hidden sm:block">
                  {sectionMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {previewMode && (
                <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-[#D97706]/30 bg-[#D97706]/5 px-2.5 py-1 text-[11px] font-medium text-[#D97706]">
                  Vista previa
                </span>
              )}
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="cc-transition inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0F766E] min-h-[44px] px-3 py-2 text-sm font-semibold text-[#0F172A] cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-[#0F766E]" />
                <span className="hidden sm:inline">¿Cómo usar?</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenNewModal('manual')}
                className="cc-transition inline-flex items-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] min-h-[44px] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span>Anotar gasto</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main View Container */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-6xl mx-auto space-y-5">
            {dataError && (
              <div
                role="alert"
                className="rounded-lg border border-[#DC2626]/30 bg-white px-4 py-3 text-xs text-[#DC2626]"
              >
                {dataError}
              </div>
            )}

            <PeriodBar filters={filters} range={range} onChangeFilters={setFilters} />

            {hasActiveSubFilters && activeSection !== 'movimientos' && activeSection !== 'categorias' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#0F766E]/25 bg-[#0F766E]/5 px-3.5 py-2 text-xs">
                <span className="text-[#0F172A]">
                  Mostrando resultados con filtros activos
                  {filters.categoryId !== 'all' && (
                    <>
                      {' '}· Categoría:{' '}
                      <strong className="text-[#0F766E]">
                        {categories.find((c) => c.id === filters.categoryId)?.name ?? filters.categoryId}
                      </strong>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      search: '',
                      categoryId: 'all',
                      documentType: 'all',
                      paymentMethod: 'all',
                    }))
                  }
                  className="font-semibold text-[#0F766E] hover:underline cursor-pointer"
                >
                  Limpiar filtros
                </button>
              </div>
            )}

            {loadingData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-24 bg-white border border-[#E2E8F0] rounded-lg animate-pulse"
                    />
                  ))}
                </div>
                <div className="h-56 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
              </div>
            ) : expenses.length === 0 ? (
              <section className="bg-white border border-[#E2E8F0] rounded-xl p-8 sm:p-10 text-center space-y-4">
                <div className="w-11 h-11 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h2 className="font-heading text-base font-bold text-[#0F172A]">
                    Aún no tienes gastos registrados
                  </h2>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Empieza escaneando una foto o PDF de tu boleta/factura o registrando un
                    gasto rápido manual en Soles.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenNewModal('scan')}
                    className="cc-transition inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D5E58] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <ScanLine className="w-4 h-4" />
                    Escanear boleta o factura
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenNewModal('manual')}
                    className="cc-transition inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0F766E] px-4 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Registrar gasto manual
                  </button>
                </div>
              </section>
            ) : (
              <>
                {activeSection === 'resumen' && (
                  <div className="space-y-5">
                    {/* Hero de 2 acciones gigantes y claras */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <button
                        type="button"
                        onClick={() => handleOpenNewModal('scan')}
                        className="cc-transition min-h-[60px] flex items-center justify-center gap-3 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] px-5 py-3.5 text-base font-bold text-white shadow-sm cursor-pointer"
                      >
                        <ScanLine className="w-6 h-6 shrink-0" />
                        <span>Tomar foto a boleta</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenNewModal('manual')}
                        className="cc-transition min-h-[60px] flex items-center justify-center gap-3 rounded-xl border-2 border-[#0F766E] bg-white hover:bg-[#0F766E]/5 px-5 py-3.5 text-base font-bold text-[#0F766E] cursor-pointer"
                      >
                        <Plus className="w-6 h-6 shrink-0" />
                        <span>Anotar gasto rápido</span>
                      </button>
                    </div>

                    {/* Semáforo de presupuesto mensual */}
                    <BudgetThermometer
                      data={budgetThermometer}
                      monthLabel={activeMonthKey}
                      onConfigureBudget={() => setActiveSection('categorias')}
                    />

                    {/* KPI Cards en lenguaje cotidiano */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-sm font-medium text-[#64748B]">¿Cuánto gastaste?</div>
                        <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] mt-1 whitespace-nowrap">
                          {formatPEN(kpis.totalSpent)}
                        </div>
                        <div className="text-xs text-[#64748B] mt-1">{range.label}</div>
                      </div>

                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-sm font-medium text-[#64748B]">Gastos anotados</div>
                        <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] mt-1 whitespace-nowrap">
                          {kpis.receiptCount}
                        </div>
                        <div className="text-xs text-[#64748B] mt-1">
                          {kpis.receiptCount === 1 ? 'compra registrada' : 'compras registradas'}
                        </div>
                      </div>

                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-sm font-medium text-[#64748B]">Gasto por día</div>
                        <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] mt-1 whitespace-nowrap">
                          {formatPEN(kpis.dailyAverage)}
                        </div>
                        <div className="text-xs text-[#64748B] mt-1">
                          Promedio en {range.days} {range.days === 1 ? 'día' : 'días'}
                        </div>
                      </div>

                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-sm font-medium text-[#64748B]">Vs. mes pasado</div>
                        <div
                          className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 whitespace-nowrap inline-flex items-center gap-1 ${
                            monthComparison.trend === 'down'
                              ? 'text-[#16A34A]'
                              : monthComparison.trend === 'up'
                                ? 'text-[#DC2626]'
                                : 'text-[#0F172A]'
                          }`}
                        >
                          {monthComparison.trend === 'down' && (
                            <ArrowDownRight className="w-5 h-5 shrink-0" />
                          )}
                          {monthComparison.trend === 'up' && (
                            <ArrowUpRight className="w-5 h-5 shrink-0" />
                          )}
                          <span>
                            {monthComparison.deltaPct !== null
                              ? `${monthComparison.deltaPct > 0 ? '+' : ''}${monthComparison.deltaPct}%`
                              : formatPEN(monthComparison.currentTotal)}
                          </span>
                        </div>
                        <div className="text-xs text-[#64748B] mt-1">
                          {monthComparison.previousTotal > 0
                            ? monthComparison.trend === 'down'
                              ? `Ahorraste ${formatPEN(Math.abs(monthComparison.deltaAmount))}`
                              : monthComparison.trend === 'up'
                                ? `Subió ${formatPEN(monthComparison.deltaAmount)}`
                                : 'Igual que el mes pasado'
                            : 'Sin datos del mes anterior'}
                        </div>
                      </div>
                    </div>

                    {/* Charts Row */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7">
                        <TrendChart
                          buckets={trendBuckets}
                          title="¿Cómo fueron tus gastos?"
                          subtitle={
                            filters.granularity === 'daily'
                              ? 'Últimos 7 días'
                              : `Por fecha · ${range.label}`
                          }
                        />
                      </div>
                      <div className="lg:col-span-5">
                        <CategoryDonutChart
                          slices={donutSlices}
                          totalSpent={kpis.totalSpent}
                          onSelectCategory={(catId) => {
                            setFilters((prev) => ({ ...prev, categoryId: catId }));
                            setActiveSection('movimientos');
                          }}
                        />
                      </div>
                    </div>

                    {/* Recent Movements */}
                    <MovementsTable
                      expenses={filteredExpenses.slice(0, 8)}
                      categories={categories}
                      filters={filters}
                      showSearchAndFilters={false}
                      exportingExcel={exportingExcel}
                      onChangeFilters={setFilters}
                      onSelectExpense={setDetailExpense}
                      onEditExpense={(exp) => {
                        setEditingExpense(exp);
                        setModalOpen(true);
                      }}
                      onDeleteExpense={setDeletingExpense}
                      onExportExcel={() => void handleExportExcel()}
                      onExportCsv={handleExportCsv}
                      onOpenNewExpense={() => handleOpenNewModal('manual')}
                    />

                    {filteredExpenses.length > 8 && (
                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => setActiveSection('movimientos')}
                          className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                        >
                          Ver los {filteredExpenses.length} movimientos en el libro completo →
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeSection === 'movimientos' && (
                  <MovementsTable
                    expenses={filteredExpenses}
                    categories={categories}
                    filters={filters}
                    showSearchAndFilters
                    exportingExcel={exportingExcel}
                    onChangeFilters={setFilters}
                    onSelectExpense={setDetailExpense}
                    onEditExpense={(exp) => {
                      setEditingExpense(exp);
                      setModalOpen(true);
                    }}
                    onDeleteExpense={setDeletingExpense}
                    onExportExcel={() => void handleExportExcel()}
                    onExportCsv={handleExportCsv}
                    onOpenNewExpense={() => handleOpenNewModal('manual')}
                  />
                )}

                {activeSection === 'categorias' && (
                  <CategoriesView
                    categories={categories}
                    breakdown={computePeriodKPIs(monthlyExpensesForBudget, categories, 30).byCategory}
                    allExpenses={expenses}
                    activeMonth={activeMonthKey}
                    monthlyBudgetTotal={activeMonthlyBudget}
                    periodSpent={monthlyExpensesForBudget.reduce((s, e) => s + e.total, 0)}
                    onSaveMonthlyBudget={async (month, totalBudget) => {
                      if (!repository) return;
                      await repository.saveMonthlyBudget(activeUserId, month, totalBudget);
                      showToast('Presupuesto mensual actualizado.');
                    }}
                    onCreateCategory={async (input) => {
                      if (!repository) return;
                      await repository.createCategory(activeUserId, input);
                      showToast('Categoría creada.');
                    }}
                    onUpdateCategory={async (categoryId, updates) => {
                      if (!repository) return;
                      await repository.updateCategory(activeUserId, categoryId, updates);
                      showToast('Meta de categoría actualizada.');
                    }}
                    onDeleteCategory={async (categoryId) => {
                      if (!repository) return;
                      await repository.deleteCategory(activeUserId, categoryId);
                      showToast('Categoría eliminada.');
                    }}
                  />
                )}

                {activeSection === 'comprobantes' && (
                  <ReceiptsIgvView
                    kpis={kpis}
                    expenses={filteredExpenses}
                    categories={categories}
                    onSelectExpense={setDetailExpense}
                    onExportExcel={() => void handleExportExcel()}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Accessible Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white border-t border-[#E2E8F0] grid grid-cols-4 z-30"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer ${
                active ? 'text-[#0F766E] font-bold bg-[#0F766E]/5' : 'text-[#475569]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ExpenseModal
        open={modalOpen}
        initialMode={modalMode}
        editingExpense={editingExpense}
        categories={categories}
        geminiConfigured={geminiConfigured}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <ExpenseDetailModal
        expense={detailExpense}
        categories={categories}
        onClose={() => setDetailExpense(null)}
        onEdit={(exp) => {
          setEditingExpense(exp);
          setModalOpen(true);
        }}
        onDelete={setDeletingExpense}
      />

      <ConfirmDeleteModal
        expense={deletingExpense}
        deleting={isDeleting}
        onCancel={() => setDeletingExpense(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <QuickStartGuide
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />

      {/* Brief Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-18 lg:bottom-5 right-4 z-40 rounded-lg border px-4 py-2.5 text-xs font-medium bg-white shadow-sm ${
            toast.tone === 'error'
              ? 'border-[#DC2626]/40 text-[#DC2626]'
              : 'border-[#0F766E]/35 text-[#0F766E]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { buildDefaultCategories } from '../domain/constants.ts';
import type {
  Category,
  Expense,
  ExpenseInput,
  MonthlyBudget,
} from '../domain/types.ts';
import { buildPreviewSeedData } from './previewData.ts';

export interface SubscriptionCallbacks {
  onExpenses: (expenses: Expense[]) => void;
  onCategories: (categories: Category[]) => void;
  onBudgets: (budgets: MonthlyBudget[]) => void;
  onError: (error: Error) => void;
}

export interface CuentaClaraRepository {
  readonly mode: 'firebase' | 'preview';
  subscribeUserData(userId: string, callbacks: SubscriptionCallbacks): () => void;
  seedDefaultCategoriesIfEmpty(
    userId: string,
    existingCategories: Category[],
  ): Promise<void>;
  createExpense(userId: string, input: ExpenseInput): Promise<string>;
  updateExpense(userId: string, expenseId: string, input: ExpenseInput): Promise<void>;
  deleteExpense(userId: string, expenseId: string): Promise<void>;
  createCategory(
    userId: string,
    input: { name: string; colorToken: string; monthlyBudget: number | null },
  ): Promise<string>;
  updateCategory(
    userId: string,
    categoryId: string,
    updates: Partial<{ name: string; colorToken: string; monthlyBudget: number | null }>,
  ): Promise<void>;
  deleteCategory(userId: string, categoryId: string): Promise<void>;
  saveMonthlyBudget(
    userId: string,
    month: string,
    totalBudget: number | null,
  ): Promise<void>;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export class FirebaseRepository implements CuentaClaraRepository {
  readonly mode = 'firebase' as const;
  private readonly db: Firestore;
  private seededUids = new Set<string>();

  constructor(db: Firestore) {
    this.db = db;
  }

  subscribeUserData(userId: string, callbacks: SubscriptionCallbacks): () => void {
    const expensesRef = collection(this.db, 'users', userId, 'expenses');
    const categoriesRef = collection(this.db, 'users', userId, 'categories');
    const budgetsRef = collection(this.db, 'users', userId, 'budgets');

    const unsubExpenses = onSnapshot(
      query(expensesRef, orderBy('date', 'desc')),
      (snapshot) => {
        const items: Expense[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? userId),
            date: String(data.date ?? ''),
            description: String(data.description ?? ''),
            merchantName: String(data.merchantName ?? ''),
            ruc: String(data.ruc ?? ''),
            documentType: (data.documentType ?? 'boleta') as Expense['documentType'],
            seriesNumber: String(data.seriesNumber ?? ''),
            categoryId: String(data.categoryId ?? 'otros'),
            paymentMethod: (data.paymentMethod ?? 'yape_plin') as Expense['paymentMethod'],
            subtotal: Number(data.subtotal ?? 0),
            igv: Number(data.igv ?? 0),
            total: Number(data.total ?? 0),
            igvIncluded: Boolean(data.igvIncluded),
            notes: String(data.notes ?? ''),
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        callbacks.onExpenses(items);
      },
      (err) => callbacks.onError(err),
    );

    const unsubCategories = onSnapshot(
      categoriesRef,
      (snapshot) => {
        const items: Category[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId ?? userId),
              name: String(data.name ?? 'Sin nombre'),
              colorToken: String(data.colorToken ?? 'slate'),
              isDefault: Boolean(data.isDefault),
              monthlyBudget:
                typeof data.monthlyBudget === 'number' ? data.monthlyBudget : null,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onCategories(items);
      },
      (err) => callbacks.onError(err),
    );

    const unsubBudgets = onSnapshot(
      budgetsRef,
      (snapshot) => {
        const items: MonthlyBudget[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? userId),
            month: String(data.month ?? d.id),
            totalBudget:
              typeof data.totalBudget === 'number' ? data.totalBudget : null,
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        callbacks.onBudgets(items);
      },
      (err) => callbacks.onError(err),
    );

    return () => {
      unsubExpenses();
      unsubCategories();
      unsubBudgets();
    };
  }

  async seedDefaultCategoriesIfEmpty(
    userId: string,
    existingCategories: Category[],
  ): Promise<void> {
    if (existingCategories.length > 0 || this.seededUids.has(userId)) {
      return;
    }
    this.seededUids.add(userId);
    const defaults = buildDefaultCategories(userId);
    const batch = writeBatch(this.db);
    for (const cat of defaults) {
      const ref = doc(this.db, 'users', userId, 'categories', cat.id);
      batch.set(ref, cat, { merge: true });
    }
    await batch.commit();
  }

  async createExpense(userId: string, input: ExpenseInput): Promise<string> {
    const expensesRef = collection(this.db, 'users', userId, 'expenses');
    const created = await addDoc(expensesRef, {
      ...input,
      userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return created.id;
  }

  async updateExpense(
    userId: string,
    expenseId: string,
    input: ExpenseInput,
  ): Promise<void> {
    const ref = doc(this.db, 'users', userId, 'expenses', expenseId);
    await updateDoc(ref, {
      ...input,
      userId,
      updatedAt: serverTimestamp(),
    });
  }

  async deleteExpense(userId: string, expenseId: string): Promise<void> {
    const ref = doc(this.db, 'users', userId, 'expenses', expenseId);
    await deleteDoc(ref);
  }

  async createCategory(
    userId: string,
    input: { name: string; colorToken: string; monthlyBudget: number | null },
  ): Promise<string> {
    const categoriesRef = collection(this.db, 'users', userId, 'categories');
    const created = await addDoc(categoriesRef, {
      userId,
      name: input.name.trim(),
      colorToken: input.colorToken,
      isDefault: false,
      monthlyBudget: input.monthlyBudget,
    });
    return created.id;
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    updates: Partial<{ name: string; colorToken: string; monthlyBudget: number | null }>,
  ): Promise<void> {
    const ref = doc(this.db, 'users', userId, 'categories', categoryId);
    await updateDoc(ref, updates);
  }

  async deleteCategory(userId: string, categoryId: string): Promise<void> {
    const ref = doc(this.db, 'users', userId, 'categories', categoryId);
    await deleteDoc(ref);
  }

  async saveMonthlyBudget(
    userId: string,
    month: string,
    totalBudget: number | null,
  ): Promise<void> {
    const ref = doc(this.db, 'users', userId, 'budgets', month);
    await setDoc(
      ref,
      {
        userId,
        month,
        totalBudget,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }
}

export class PreviewRepository implements CuentaClaraRepository {
  readonly mode = 'preview' as const;
  private expenses: Expense[];
  private categories: Category[];
  private budgets: MonthlyBudget[];
  private listeners = new Set<SubscriptionCallbacks>();

  constructor() {
    const seed = buildPreviewSeedData();
    this.expenses = seed.expenses;
    this.categories = seed.categories;
    this.budgets = seed.budgets;
  }

  private emit() {
    const expCopy = [...this.expenses].sort((a, b) => b.date.localeCompare(a.date));
    const catCopy = [...this.categories].sort((a, b) => a.name.localeCompare(b.name));
    const budCopy = [...this.budgets];
    for (const listener of this.listeners) {
      listener.onExpenses(expCopy);
      listener.onCategories(catCopy);
      listener.onBudgets(budCopy);
    }
  }

  subscribeUserData(_userId: string, callbacks: SubscriptionCallbacks): () => void {
    this.listeners.add(callbacks);
    this.emit();
    return () => {
      this.listeners.delete(callbacks);
    };
  }

  async seedDefaultCategoriesIfEmpty(): Promise<void> {
    // Already seeded in constructor
  }

  async createExpense(userId: string, input: ExpenseInput): Promise<string> {
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    this.expenses = [
      {
        ...input,
        id,
        userId,
        createdAt: now,
        updatedAt: now,
      },
      ...this.expenses,
    ];
    this.emit();
    return id;
  }

  async updateExpense(
    _userId: string,
    expenseId: string,
    input: ExpenseInput,
  ): Promise<void> {
    const now = new Date().toISOString();
    this.expenses = this.expenses.map((e) =>
      e.id === expenseId ? { ...e, ...input, updatedAt: now } : e,
    );
    this.emit();
  }

  async deleteExpense(_userId: string, expenseId: string): Promise<void> {
    this.expenses = this.expenses.filter((e) => e.id !== expenseId);
    this.emit();
  }

  async createCategory(
    userId: string,
    input: { name: string; colorToken: string; monthlyBudget: number | null },
  ): Promise<string> {
    const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.categories = [
      ...this.categories,
      {
        id,
        userId,
        name: input.name.trim(),
        colorToken: input.colorToken,
        isDefault: false,
        monthlyBudget: input.monthlyBudget,
      },
    ];
    this.emit();
    return id;
  }

  async updateCategory(
    _userId: string,
    categoryId: string,
    updates: Partial<{ name: string; colorToken: string; monthlyBudget: number | null }>,
  ): Promise<void> {
    this.categories = this.categories.map((c) =>
      c.id === categoryId ? { ...c, ...updates } : c,
    );
    this.emit();
  }

  async deleteCategory(_userId: string, categoryId: string): Promise<void> {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
    this.emit();
  }

  async saveMonthlyBudget(
    userId: string,
    month: string,
    totalBudget: number | null,
  ): Promise<void> {
    const existing = this.budgets.find((b) => b.month === month);
    const updated: MonthlyBudget = {
      id: month,
      userId,
      month,
      totalBudget,
      updatedAt: new Date().toISOString(),
    };
    this.budgets = existing
      ? this.budgets.map((b) => (b.month === month ? updated : b))
      : [...this.budgets, updated];
    this.emit();
  }
}

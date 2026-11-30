export type DocumentType =
  | 'boleta'
  | 'factura'
  | 'recibo'
  | 'ticket'
  | 'sin_comprobante';

export type PaymentMethod =
  | 'yape_plin'
  | 'efectivo'
  | 'debito'
  | 'credito'
  | 'transferencia';

export type PeriodGranularity =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'custom';

export type AppSection =
  | 'resumen'
  | 'movimientos'
  | 'categorias'
  | 'comprobantes';

export interface Category {
  id: string;
  userId: string;
  name: string;
  colorToken: string;
  isDefault: boolean;
  monthlyBudget: number | null;
}

export interface Expense {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  description: string;
  merchantName: string;
  ruc: string;
  documentType: DocumentType;
  seriesNumber: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  igv: number;
  total: number;
  igvIncluded: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseInput {
  date: string;
  description: string;
  merchantName: string;
  ruc: string;
  documentType: DocumentType;
  seriesNumber: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  igv: number;
  total: number;
  igvIncluded: boolean;
  notes: string;
}

export interface MonthlyBudget {
  id: string; // YYYY-MM
  userId: string;
  month: string; // YYYY-MM
  totalBudget: number | null;
  updatedAt: string;
}

export interface FilterState {
  granularity: PeriodGranularity;
  referenceDate: string; // YYYY-MM-DD
  customStart: string; // YYYY-MM-DD
  customEnd: string; // YYYY-MM-DD
  search: string;
  categoryId: string; // 'all' or category id
  documentType: DocumentType | 'all';
  paymentMethod: PaymentMethod | 'all';
}

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  label: string;
  days: number;
}

export interface ExtractedReceipt {
  documentType: DocumentType;
  merchantName: string;
  ruc: string;
  seriesNumber: string;
  date: string;
  subtotal: number;
  igv: number;
  total: number;
  igvIncluded: boolean;
  suggestedCategory: string;
  description: string;
  confidenceNotes: string;
}

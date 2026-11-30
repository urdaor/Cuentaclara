import type { Category, DocumentType, PaymentMethod } from './types.ts';

export const IGV_RATE = 0.18;

export const DOCUMENT_TYPE_OPTIONS: {
  value: DocumentType;
  label: string;
  shortLabel: string;
  defaultIgv: boolean;
}[] = [
  { value: 'boleta', label: 'Boleta de Venta', shortLabel: 'Boleta', defaultIgv: true },
  { value: 'factura', label: 'Factura Electrónica', shortLabel: 'Factura', defaultIgv: true },
  { value: 'recibo', label: 'Recibo por Honorarios', shortLabel: 'Recibo', defaultIgv: false },
  { value: 'ticket', label: 'Ticket / POS', shortLabel: 'Ticket', defaultIgv: true },
  {
    value: 'sin_comprobante',
    label: 'Sin comprobante',
    shortLabel: 'Sin compr.',
    defaultIgv: false,
  },
];

export const PAYMENT_METHOD_OPTIONS: {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: 'yape_plin', label: 'Yape / Plin' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'debito', label: 'Tarjeta Débito' },
  { value: 'credito', label: 'Tarjeta Crédito' },
  { value: 'transferencia', label: 'Transferencia' },
];

export const CATEGORY_COLOR_TOKENS: {
  token: string;
  label: string;
  hex: string;
}[] = [
  { token: 'teal', label: 'Petróleo', hex: '#0F766E' },
  { token: 'emerald', label: 'Esmeralda', hex: '#059669' },
  { token: 'sky', label: 'Cielo', hex: '#0284C7' },
  { token: 'indigo', label: 'Índigo', hex: '#4F46E5' },
  { token: 'amber', label: 'Ámbar', hex: '#D97706' },
  { token: 'rose', label: 'Carmesí', hex: '#E11D48' },
  { token: 'violet', label: 'Violeta', hex: '#7C3AED' },
  { token: 'slate', label: 'Pizarra', hex: '#475569' },
];

export const DEFAULT_CATEGORY_SEED: Array<{
  id: string;
  name: string;
  colorToken: string;
  monthlyBudget: number | null;
}> = [
  { id: 'alimentacion', name: 'Alimentación', colorToken: 'emerald', monthlyBudget: 650 },
  { id: 'supermercado', name: 'Supermercado', colorToken: 'teal', monthlyBudget: 900 },
  { id: 'servicios', name: 'Servicios del Hogar', colorToken: 'sky', monthlyBudget: 450 },
  { id: 'transporte', name: 'Transporte', colorToken: 'indigo', monthlyBudget: 300 },
  { id: 'salud', name: 'Salud', colorToken: 'rose', monthlyBudget: 350 },
  { id: 'educacion', name: 'Educación', colorToken: 'violet', monthlyBudget: 400 },
  { id: 'restaurantes', name: 'Restaurantes', colorToken: 'amber', monthlyBudget: 350 },
  { id: 'compras', name: 'Compras', colorToken: 'teal', monthlyBudget: 300 },
  { id: 'entretenimiento', name: 'Entretenimiento', colorToken: 'indigo', monthlyBudget: 200 },
  { id: 'otros', name: 'Otros', colorToken: 'slate', monthlyBudget: null },
];

export function buildDefaultCategories(userId: string): Category[] {
  return DEFAULT_CATEGORY_SEED.map((item) => ({
    id: item.id,
    userId,
    name: item.name,
    colorToken: item.colorToken,
    isDefault: true,
    monthlyBudget: item.monthlyBudget,
  }));
}

export function getDocumentTypeLabel(type: DocumentType): string {
  return DOCUMENT_TYPE_OPTIONS.find((d) => d.value === type)?.label ?? type;
}

export function getDocumentTypeShortLabel(type: DocumentType): string {
  return DOCUMENT_TYPE_OPTIONS.find((d) => d.value === type)?.shortLabel ?? type;
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_OPTIONS.find((m) => m.value === method)?.label ?? method;
}

export function getCategoryHex(colorToken: string): string {
  return CATEGORY_COLOR_TOKENS.find((c) => c.token === colorToken)?.hex ?? '#475569';
}

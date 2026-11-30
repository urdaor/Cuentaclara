import { Type, type Schema } from '@google/genai';

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10 MB

export type ReceiptDocumentType =
  | 'boleta'
  | 'factura'
  | 'recibo'
  | 'ticket'
  | 'sin_comprobante';

export interface NormalizedReceiptData {
  documentType: ReceiptDocumentType;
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

export const RECEIPT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    documentType: {
      type: Type.STRING,
      description:
        'Tipo de comprobante peruano: boleta, factura, recibo, ticket o sin_comprobante.',
      enum: ['boleta', 'factura', 'recibo', 'ticket', 'sin_comprobante'],
    },
    merchantName: {
      type: Type.STRING,
      description: 'Razón social o nombre comercial del emisor o comercio.',
    },
    ruc: {
      type: Type.STRING,
      description:
        'Número de RUC de 11 dígitos del emisor (inicia en 10 o 20). Cadena vacía si no figura.',
    },
    seriesNumber: {
      type: Type.STRING,
      description:
        'Serie y correlativo del comprobante, ej. B001-0004521 o F001-0001290. Cadena vacía si no figura.',
    },
    date: {
      type: Type.STRING,
      description: 'Fecha de emisión en formato YYYY-MM-DD.',
    },
    subtotal: {
      type: Type.NUMBER,
      description: 'Operación gravada / base imponible / subtotal en Soles (PEN).',
    },
    igv: {
      type: Type.NUMBER,
      description: 'Monto de IGV (18%) en Soles (PEN). 0 si es exonerado o sin IGV.',
    },
    total: {
      type: Type.NUMBER,
      description: 'Importe total pagado en Soles (PEN).',
    },
    igvIncluded: {
      type: Type.BOOLEAN,
      description: 'true si el comprobante incluye IGV > 0; false si es exonerado o sin IGV.',
    },
    suggestedCategory: {
      type: Type.STRING,
      description:
        'Una de: Alimentación, Supermercado, Servicios del Hogar, Transporte, Salud, Educación, Restaurantes, Compras, Entretenimiento, Otros.',
    },
    description: {
      type: Type.STRING,
      description: 'Resumen breve en español de los productos o servicio adquirido.',
    },
    confidenceNotes: {
      type: Type.STRING,
      description:
        'Observaciones breves si algún dato estuvo borroso, incompleto o convertido de otra moneda.',
    },
  },
  required: [
    'documentType',
    'merchantName',
    'ruc',
    'seriesNumber',
    'date',
    'subtotal',
    'igv',
    'total',
    'igvIncluded',
    'suggestedCategory',
    'description',
    'confidenceNotes',
  ],
};

function round2(n: unknown): number {
  const num = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

const VALID_DOC_TYPES = new Set<ReceiptDocumentType>([
  'boleta',
  'factura',
  'recibo',
  'ticket',
  'sin_comprobante',
]);

export function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

export function normalizeExtractedReceipt(
  raw: Record<string, unknown>,
  fallbackDate: string,
): NormalizedReceiptData {
  const notes: string[] = [];
  if (typeof raw.confidenceNotes === 'string' && raw.confidenceNotes.trim()) {
    notes.push(raw.confidenceNotes.trim());
  }

  const docCandidate =
    typeof raw.documentType === 'string' ? raw.documentType.trim().toLowerCase() : '';
  const documentType: ReceiptDocumentType = VALID_DOC_TYPES.has(
    docCandidate as ReceiptDocumentType,
  )
    ? (docCandidate as ReceiptDocumentType)
    : 'boleta';

  const merchantName =
    typeof raw.merchantName === 'string' ? raw.merchantName.trim() : '';

  const rawRuc = typeof raw.ruc === 'string' ? raw.ruc.replace(/\D/g, '') : '';
  let ruc = '';
  if (rawRuc) {
    if (/^(10|20)\d{9}$/.test(rawRuc)) {
      ruc = rawRuc;
    } else {
      notes.push(`RUC detectado (${rawRuc}) no cumple el formato 10/20 de 11 dígitos; revisa manualmente.`);
    }
  }

  const seriesNumber =
    typeof raw.seriesNumber === 'string' ? raw.seriesNumber.trim().toUpperCase() : '';

  const rawDate = typeof raw.date === 'string' ? raw.date.trim() : '';
  let date = fallbackDate;
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    date = rawDate;
  } else if (rawDate) {
    notes.push('Fecha no legible con exactitud; se asignó la fecha de hoy.');
  }

  let total = round2(raw.total);
  let subtotal = round2(raw.subtotal);
  let igv = round2(raw.igv);
  let igvIncluded =
    typeof raw.igvIncluded === 'boolean' ? raw.igvIncluded : igv > 0;

  if (total === 0 && subtotal > 0) {
    total = round2(subtotal + igv);
  }
  if (total > 0 && subtotal === 0 && igv === 0) {
    if (igvIncluded) {
      subtotal = round2(total / 1.18);
      igv = round2(total - subtotal);
    } else {
      subtotal = total;
      igv = 0;
    }
  } else if (total > 0 && igv > 0 && subtotal === 0) {
    subtotal = round2(Math.max(0, total - igv));
    igvIncluded = true;
  } else if (total > 0 && subtotal > 0 && igv === 0 && subtotal < total && igvIncluded) {
    igv = round2(total - subtotal);
  }

  if (igv === 0) {
    igvIncluded = false;
  }

  const suggestedCategory =
    typeof raw.suggestedCategory === 'string' && raw.suggestedCategory.trim()
      ? raw.suggestedCategory.trim()
      : 'Otros';

  const description =
    typeof raw.description === 'string' ? raw.description.trim() : '';

  return {
    documentType,
    merchantName,
    ruc,
    seriesNumber,
    date,
    subtotal,
    igv,
    total,
    igvIncluded,
    suggestedCategory,
    description,
    confidenceNotes: notes.join(' '),
  };
}

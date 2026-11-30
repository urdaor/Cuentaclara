import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  normalizeExtractedReceipt,
  RECEIPT_RESPONSE_SCHEMA,
  type NormalizedReceiptData,
} from './receiptSchema.js';

export interface ReceiptExtractor {
  extract(params: {
    buffer: Buffer;
    mimeType: string;
    fallbackDate: string;
  }): Promise<NormalizedReceiptData>;
}

const EXTRACTION_PROMPT = `Eres un asistente contable peruano experto en leer comprobantes de pago (Boleta de Venta, Factura Electrónica, Recibo por Honorarios, Ticket POS y constancias de pago).
Analiza la imagen o PDF adjunto y extrae con precisión los campos fiscales en Soles (PEN):
1. documentType: 'boleta', 'factura', 'recibo', 'ticket' o 'sin_comprobante'.
2. merchantName: nombre comercial o razón social del emisor.
3. ruc: número de RUC de 11 dígitos del emisor (inicia en 10 o 20). Si no aparece, devuelve "".
4. seriesNumber: serie y número correlativo (ej. B001-0004521, F001-0001290, E001-123). Si no aparece, devuelve "".
5. date: fecha de emisión en formato YYYY-MM-DD.
6. subtotal: base imponible / Op. Gravada / subtotal. Si hay montos exonerados e inafectos sumados al gravado sin IGV, usa Total - IGV.
7. igv: monto del IGV (18%). Si el comprobante es exonerado o sin IGV, devuelve 0.
8. total: importe total pagado.
9. igvIncluded: true si el IGV > 0, false si es 0 o exonerado.
10. suggestedCategory: elige exactamente una de [Alimentación, Supermercado, Servicios del Hogar, Transporte, Salud, Educación, Restaurantes, Compras, Entretenimiento, Otros].
11. description: resumen corto (máx. 80 caracteres) del concepto de compra.
12. confidenceNotes: advertencia breve si algún campo estaba borroso o faltante; "" si todo es claro.`;

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
];

const ATTEMPT_TIMEOUT_MS = 25_000;

function getFastThinkingLevel(model: string): ThinkingLevel {
  if (model.includes('flash-lite') || model.includes('3.6-flash')) {
    return ThinkingLevel.MINIMAL;
  }
  return ThinkingLevel.LOW;
}

function isRetryableModelError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('503') ||
    message.includes('UNAVAILABLE') ||
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('404') ||
    message.includes('NOT_FOUND') ||
    message.includes('TIMEOUT') ||
    message.includes('504')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TIMEOUT: El modelo tardó demasiado en responder.')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export class GeminiReceiptExtractor implements ReceiptExtractor {
  private readonly ai: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite') {
    this.ai = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  async extract(params: {
    buffer: Buffer;
    mimeType: string;
    fallbackDate: string;
  }): Promise<NormalizedReceiptData> {
    const candidates = [
      this.model,
      ...FALLBACK_MODELS.filter((m) => m !== this.model),
    ];

    let lastError: unknown;

    for (let i = 0; i < candidates.length; i++) {
      const candidateModel = candidates[i];
      try {
        const response = await withTimeout(
          this.ai.models.generateContent({
            model: candidateModel,
            contents: [
              {
                role: 'user',
                parts: [
                  { text: EXTRACTION_PROMPT },
                  {
                    inlineData: {
                      mimeType: params.mimeType,
                      data: params.buffer.toString('base64'),
                    },
                  },
                ],
              },
            ],
            config: {
              responseMimeType: 'application/json',
              responseSchema: RECEIPT_RESPONSE_SCHEMA,
              temperature: 0.1,
              thinkingConfig: {
                thinkingLevel: getFastThinkingLevel(candidateModel),
              },
            },
          }),
          ATTEMPT_TIMEOUT_MS,
        );

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error('El modelo no devolvió contenido estructurado legible.');
        }

        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        return normalizeExtractedReceipt(parsed, params.fallbackDate);
      } catch (err) {
        lastError = err;
        if (!isRetryableModelError(err) || i === candidates.length - 1) {
          throw err;
        }
        await sleep(300);
      }
    }

    throw lastError;
  }
}

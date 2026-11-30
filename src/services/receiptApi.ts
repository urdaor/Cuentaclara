import type { ExtractedReceipt } from '../domain/types.ts';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BYTES = 10 * 1024 * 1024;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export async function extractReceiptFromFile(file: File): Promise<ExtractedReceipt> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(
      'Formato no compatible. Selecciona una foto JPG, PNG, WebP o un archivo PDF.',
    );
  }
  if (file.size > MAX_BYTES) {
    throw new Error('El archivo supera el límite de 10 MB.');
  }

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/receipts/extract`, {
    method: 'POST',
    body: formData,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    data?: ExtractedReceipt;
    error?: string;
  };

  if (!response.ok || !payload.data) {
    throw new Error(
      payload.error ??
        'No se pudo analizar el comprobante. Intenta con otra imagen o ingrésalo manualmente.',
    );
  }

  return payload.data;
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    if (!response.ok) {
      return { ok: false, geminiConfigured: false, model: 'gemini-4-hydrogen' };
    }
    return (await response.json()) as {
      ok: boolean;
      geminiConfigured: boolean;
      model: string;
    };
  } catch {
    return { ok: false, geminiConfigured: false, model: 'gemini-4-hydrogen' };
  }
}

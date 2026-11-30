import type { ExtractedReceipt } from '../domain/types.ts';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BYTES = 10 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 300 * 1024;
const MAX_IMAGE_DIMENSION = 1600;
const REQUEST_TIMEOUT_MS = 75_000;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

async function compressReceiptImageIfNeeded(file: File): Promise<File> {
  if (
    !file.type.startsWith('image/') ||
    file.size <= COMPRESS_THRESHOLD_BYTES ||
    typeof document === 'undefined'
  ) {
    return file;
  }

  try {
    const bitmap =
      typeof createImageBitmap === 'function' ? await createImageBitmap(file) : null;
    if (!bitmap) return file;

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'boleta';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function extractReceiptFromFile(file: File): Promise<ExtractedReceipt> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(
      'Formato no compatible. Selecciona una foto JPG, PNG, WebP o un archivo PDF.',
    );
  }
  if (file.size > MAX_BYTES) {
    throw new Error('El archivo supera el límite de 10 MB.');
  }

  const uploadFile = await compressReceiptImageIfNeeded(file);
  const formData = new FormData();
  formData.append('file', uploadFile);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/receipts/extract`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'El análisis tardó demasiado tiempo. Intenta nuevamente en unos segundos.',
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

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

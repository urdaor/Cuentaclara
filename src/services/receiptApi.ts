import type { ExtractedReceipt } from '../domain/types.ts';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BYTES = 10 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 200 * 1024;
const MAX_IMAGE_DIMENSION = 1200;
const JPEG_QUALITY = 0.8;
const UPLOAD_TIMEOUT_MS = 20_000;
const POLL_INTERVAL_MS = 1_200;
const POLL_REQUEST_TIMEOUT_MS = 8_000;
const MAX_JOB_WAIT_MS = 90_000;
const PENDING_JOB_STORAGE_KEY = 'cuentaclara.pendingReceiptJob';
const PENDING_JOB_MAX_AGE_MS = 15 * 60 * 1000;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export interface PendingReceiptJob {
  jobId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  createdAt: number;
}

function savePendingReceiptJob(job: PendingReceiptJob): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PENDING_JOB_STORAGE_KEY, JSON.stringify(job));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getPendingReceiptJob(): PendingReceiptJob | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PENDING_JOB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingReceiptJob>;
    if (
      typeof parsed.jobId !== 'string' ||
      typeof parsed.createdAt !== 'number' ||
      Date.now() - parsed.createdAt > PENDING_JOB_MAX_AGE_MS
    ) {
      localStorage.removeItem(PENDING_JOB_STORAGE_KEY);
      return null;
    }
    return parsed as PendingReceiptJob;
  } catch {
    return null;
  }
}

export function clearPendingReceiptJob(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PENDING_JOB_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

function waitForDelayOrVisibility(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        cleanup();
        resolve();
      }
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', onVisibilityChange);
      return;
    }

    timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
  });
}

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
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'boleta';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function pollReceiptJob(
  jobId: string,
  signal?: AbortSignal,
): Promise<ExtractedReceipt> {
  const deadline = Date.now() + MAX_JOB_WAIT_MS;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      await waitForDelayOrVisibility(POLL_INTERVAL_MS, signal);
      continue;
    }

    const pollController = new AbortController();
    const timeoutId = setTimeout(() => pollController.abort(), POLL_REQUEST_TIMEOUT_MS);
    const onOuterAbort = () => pollController.abort();
    signal?.addEventListener('abort', onOuterAbort, { once: true });

    try {
      const response = await fetch(`${API_BASE_URL}/api/receipts/jobs/${encodeURIComponent(jobId)}`, {
        method: 'GET',
        signal: pollController.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        status?: 'pending' | 'done' | 'error';
        data?: ExtractedReceipt;
        error?: string;
      };

      if (response.status === 404) {
        clearPendingReceiptJob();
        throw new Error(
          payload.error ??
            'La sesión de escaneo expiró. Sube el comprobante nuevamente.',
        );
      }

      if (!response.ok) {
        throw new Error(
          payload.error ?? 'No se pudo consultar el estado del escaneo.',
        );
      }

      if (payload.status === 'done' && payload.data) {
        clearPendingReceiptJob();
        return payload.data;
      }

      if (payload.status === 'error') {
        clearPendingReceiptJob();
        throw new Error(
          payload.error ??
            'No se pudo analizar el comprobante. Intenta con otra imagen o ingrésalo manualmente.',
        );
      }
    } catch (err) {
      if (signal?.aborted) {
        throw err;
      }
      // If the browser suspended the network socket while going to background,
      // wait until the tab is visible again and retry polling instead of failing.
      const isNetworkOrAbort =
        err instanceof TypeError ||
        (err instanceof DOMException && err.name === 'AbortError');
      if (!isNetworkOrAbort) {
        throw err;
      }
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onOuterAbort);
    }

    await waitForDelayOrVisibility(POLL_INTERVAL_MS, signal);
  }

  throw new Error(
    'El análisis tardó demasiado tiempo. Intenta nuevamente en unos segundos.',
  );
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
  const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/receipts/jobs`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'La subida del comprobante tardó demasiado. Verifica tu conexión e intenta nuevamente.',
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const payload = (await response.json().catch(() => ({}))) as {
    jobId?: string;
    data?: ExtractedReceipt;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      payload.error ??
        'No se pudo analizar el comprobante. Intenta con otra imagen o ingrésalo manualmente.',
    );
  }

  if (payload.data) {
    return payload.data;
  }

  if (!payload.jobId) {
    throw new Error(
      'El servidor no devolvió un identificador de escaneo válido.',
    );
  }

  savePendingReceiptJob({
    jobId: payload.jobId,
    fileName: uploadFile.name,
    fileSize: uploadFile.size,
    mimeType: uploadFile.type,
    createdAt: Date.now(),
  });

  return pollReceiptJob(payload.jobId);
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    if (!response.ok) {
      return { ok: false, geminiConfigured: false, model: 'gemini-3.5-flash-lite' };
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

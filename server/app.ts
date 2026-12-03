import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import { GeminiReceiptExtractor, type ReceiptExtractor } from './geminiExtractor.js';
import {
  ALLOWED_MIME_TYPES,
  MAX_RECEIPT_BYTES,
  validateMagicBytes,
  type NormalizedReceiptData,
} from './receiptSchema.js';

export interface AppOptions {
  extractor?: ReceiptExtractor;
  geminiConfigured?: boolean;
  modelName?: string;
}

interface ReceiptJob {
  id: string;
  status: 'pending' | 'done' | 'error';
  data?: NormalizedReceiptData;
  error?: string;
  createdAt: number;
}

const JOB_TTL_MS = 30 * 60 * 1000;
const MAX_STORED_JOBS = 200;

function getTodayLimaIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const modelName = options.modelName ?? process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const geminiConfigured = options.geminiConfigured ?? Boolean(apiKey || options.extractor);
  const extractor =
    options.extractor ?? (apiKey ? new GeminiReceiptExtractor(apiKey, modelName) : null);

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_RECEIPT_BYTES },
  });

  const jobs = new Map<string, ReceiptJob>();

  function pruneExpiredJobs(): void {
    const cutoff = Date.now() - JOB_TTL_MS;
    for (const [id, job] of jobs) {
      if (job.createdAt < cutoff) {
        jobs.delete(id);
      }
    }
    while (jobs.size >= MAX_STORED_JOBS) {
      const oldestKey = jobs.keys().next().value;
      if (!oldestKey) break;
      jobs.delete(oldestKey);
    }
  }

  function handleUploadMiddleware(req: Request, res: Response, next: NextFunction): void {
    const contentType = req.headers['content-type'] ?? '';
    if (contentType.includes('multipart/form-data')) {
      upload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'El archivo excede el límite permitido de 10 MB.',
          });
          return;
        }
        if (err) {
          res.status(400).json({
            error: 'No se pudo procesar el archivo subido.',
          });
          return;
        }
        next();
      });
      return;
    }
    next();
  }

  function parseReceiptPayload(
    req: Request,
    res: Response,
  ): { buffer: Buffer; mimeType: string } | null {
    if (!extractor) {
      res.status(503).json({
        error:
          'El escáner inteligente requiere configurar GEMINI_API_KEY en el archivo .env del servidor.',
      });
      return null;
    }

    let buffer: Buffer | null = null;
    let mimeType = '';

    if (req.file) {
      buffer = req.file.buffer;
      mimeType = req.file.mimetype;
    } else if (req.body && typeof req.body === 'object') {
      const body = req.body as { dataBase64?: unknown; mimeType?: unknown };
      if (typeof body.dataBase64 === 'string' && typeof body.mimeType === 'string') {
        const cleanBase64 = body.dataBase64.replace(/^data:[^;]+;base64,/, '').trim();
        if (cleanBase64) {
          buffer = Buffer.from(cleanBase64, 'base64');
          mimeType = body.mimeType.trim().toLowerCase();
        }
      }
    }

    if (!buffer || buffer.length === 0 || !mimeType) {
      res.status(400).json({
        error: 'Debes adjuntar una imagen (JPG, PNG, WebP) o un PDF válido.',
      });
      return null;
    }

    if (buffer.length > MAX_RECEIPT_BYTES) {
      res.status(413).json({
        error: 'El archivo excede el límite permitido de 10 MB.',
      });
      return null;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error:
          'Formato no soportado. Usa una foto JPG, PNG, WebP o un documento PDF.',
      });
      return null;
    }

    if (!validateMagicBytes(buffer, mimeType)) {
      res.status(400).json({
        error:
          'El archivo está dañado o su contenido no coincide con el formato declarado.',
      });
      return null;
    }

    return { buffer, mimeType };
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured,
      model: modelName,
    });
  });

  app.post(
    '/api/receipts/jobs',
    handleUploadMiddleware,
    (req: Request, res: Response) => {
      const parsed = parseReceiptPayload(req, res);
      if (!parsed || !extractor) return;

      pruneExpiredJobs();
      const jobId = randomUUID();
      const job: ReceiptJob = {
        id: jobId,
        status: 'pending',
        createdAt: Date.now(),
      };
      jobs.set(jobId, job);

      void extractor
        .extract({
          buffer: parsed.buffer,
          mimeType: parsed.mimeType,
          fallbackDate: getTodayLimaIso(),
        })
        .then((extracted) => {
          job.status = 'done';
          job.data = extracted;
        })
        .catch((error: unknown) => {
          const message =
            error instanceof Error
              ? error.message
              : 'Error inesperado al analizar comprobante.';
          job.status = 'error';
          job.error = `No se pudo leer el comprobante automáticamente (${message}). Puedes completar los datos manualmente.`;
        });

      res.status(202).json({
        jobId,
        status: job.status,
      });
    },
  );

  app.get('/api/receipts/jobs/:jobId', (req: Request, res: Response) => {
    const jobId = String(req.params.jobId ?? '');
    const job = jobs.get(jobId);
    if (!job || Date.now() - job.createdAt > JOB_TTL_MS) {
      if (job) jobs.delete(jobId);
      res.status(404).json({
        error: 'La sesión de escaneo expiró o no existe. Sube el comprobante nuevamente.',
      });
      return;
    }

    res.json({
      jobId: job.id,
      status: job.status,
      ...(job.data ? { data: job.data } : {}),
      ...(job.error ? { error: job.error } : {}),
    });
  });

  app.post(
    '/api/receipts/extract',
    handleUploadMiddleware,
    async (req: Request, res: Response) => {
      const parsed = parseReceiptPayload(req, res);
      if (!parsed || !extractor) return;

      try {
        const extracted = await extractor.extract({
          buffer: parsed.buffer,
          mimeType: parsed.mimeType,
          fallbackDate: getTodayLimaIso(),
        });
        res.json({ data: extracted });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error inesperado al analizar comprobante.';
        res.status(422).json({
          error: `No se pudo leer el comprobante automáticamente (${message}). Puedes completar los datos manualmente.`,
        });
      }
    },
  );

  return app;
}

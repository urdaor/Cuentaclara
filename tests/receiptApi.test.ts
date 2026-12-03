import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { normalizeExtractedReceipt } from '../server/receiptSchema.ts';

// Minimal valid 1x1 PNG magic bytes + header
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe('receipt extraction backend API', () => {
  it('reports health status cleanly', async () => {
    const app = createApp({ geminiConfigured: false });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      geminiConfigured: false,
      model: 'gemini-3.5-flash-lite',
    });
  });

  it('returns 503 when GEMINI_API_KEY is not configured', async () => {
    const app = createApp({ geminiConfigured: false });
    const res = await request(app)
      .post('/api/receipts/extract')
      .send({
        mimeType: 'image/png',
        dataBase64: VALID_PNG_BUFFER.toString('base64'),
      });
    expect(res.status).toBe(503);
    expect(res.body.error).toContain('GEMINI_API_KEY');
  });

  it('rejects unsupported MIME types and spoofed magic bytes', async () => {
    const mockExtractor = {
      async extract() {
        return normalizeExtractedReceipt({}, '2026-11-29');
      },
    };
    const app = createApp({ extractor: mockExtractor, geminiConfigured: true });

    const badMime = await request(app)
      .post('/api/receipts/extract')
      .send({
        mimeType: 'text/plain',
        dataBase64: Buffer.from('hello').toString('base64'),
      });
    expect(badMime.status).toBe(400);

    const spoofedPng = await request(app)
      .post('/api/receipts/extract')
      .send({
        mimeType: 'image/png',
        dataBase64: Buffer.from('not-a-real-png').toString('base64'),
      });
    expect(spoofedPng.status).toBe(400);
  });

  it('extracts receipt via multipart upload and normalizes tax fields', async () => {
    const mockExtractor = {
      async extract() {
        return normalizeExtractedReceipt(
          {
            documentType: 'factura',
            merchantName: 'Supermercados Peruanos S.A.',
            ruc: '20100070970',
            seriesNumber: 'f001-0001290',
            date: '2026-11-28',
            subtotal: 0,
            igv: 0,
            total: 118,
            igvIncluded: true,
            suggestedCategory: 'Supermercado',
            description: 'Abarrotes',
            confidenceNotes: '',
          },
          '2026-11-29',
        );
      },
    };

    const app = createApp({ extractor: mockExtractor, geminiConfigured: true });
    const res = await request(app)
      .post('/api/receipts/extract')
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'boleta.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      documentType: 'factura',
      merchantName: 'Supermercados Peruanos S.A.',
      ruc: '20100070970',
      seriesNumber: 'F001-0001290',
      date: '2026-11-28',
      subtotal: 100,
      igv: 18,
      total: 118,
      igvIncluded: true,
      suggestedCategory: 'Supermercado',
    });
  });

  it('creates an async receipt job and returns extracted data when polled', async () => {
    let resolveExtraction!: (value: ReturnType<typeof normalizeExtractedReceipt>) => void;
    const mockExtractor = {
      extract() {
        return new Promise<ReturnType<typeof normalizeExtractedReceipt>>((resolve) => {
          resolveExtraction = resolve;
        });
      },
    };

    const app = createApp({ extractor: mockExtractor, geminiConfigured: true });
    const createRes = await request(app)
      .post('/api/receipts/jobs')
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'boleta.png',
        contentType: 'image/png',
      });

    expect(createRes.status).toBe(202);
    expect(createRes.body.status).toBe('pending');
    expect(typeof createRes.body.jobId).toBe('string');

    const pendingRes = await request(app).get(`/api/receipts/jobs/${createRes.body.jobId}`);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.status).toBe('pending');

    resolveExtraction(
      normalizeExtractedReceipt(
        {
          documentType: 'boleta',
          merchantName: 'Bodega Don Pepe',
          total: 59,
          igvIncluded: true,
        },
        '2026-12-03',
      ),
    );

    await new Promise((r) => setTimeout(r, 10));

    const doneRes = await request(app).get(`/api/receipts/jobs/${createRes.body.jobId}`);
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.status).toBe('done');
    expect(doneRes.body.data).toMatchObject({
      documentType: 'boleta',
      merchantName: 'Bodega Don Pepe',
      subtotal: 50,
      igv: 9,
      total: 59,
    });
  });

  it('returns 404 when polling an unknown receipt job', async () => {
    const app = createApp({ geminiConfigured: false });
    const res = await request(app).get('/api/receipts/jobs/non-existent-id');
    expect(res.status).toBe(404);
  });
});

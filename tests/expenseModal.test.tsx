// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpenseModal } from '../src/components/ExpenseModal.tsx';
import { buildDefaultCategories } from '../src/domain/constants.ts';
import type { ExtractedReceipt } from '../src/domain/types.ts';
import { extractReceiptFromFile } from '../src/services/receiptApi.ts';

vi.mock('../src/services/receiptApi.ts', () => ({
  extractReceiptFromFile: vi.fn(),
  getPendingReceiptJob: vi.fn().mockReturnValue(null),
  pollReceiptJob: vi.fn(),
  checkApiHealth: vi.fn().mockResolvedValue({
    ok: true,
    geminiConfigured: true,
    model: 'gemini-3.5-flash-lite',
  }),
}));

const mockedExtractReceiptFromFile = vi.mocked(extractReceiptFromFile);
const CATEGORIES = buildDefaultCategories('test-user');

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createSampleExtracted(overrides: Partial<ExtractedReceipt> = {}): ExtractedReceipt {
  return {
    documentType: 'factura',
    merchantName: 'Supermercados Peruanos S.A.',
    ruc: '20100070970',
    seriesNumber: 'F001-0001234',
    date: '2026-11-15',
    subtotal: 100.0,
    igv: 18.0,
    total: 118.0,
    igvIncluded: true,
    suggestedCategory: 'Supermercado',
    description: 'Compra semanal de abarrotes',
    confidenceNotes: 'Comprobante leído con alta precisión.',
    ...overrides,
  };
}

describe('ExpenseModal receipt scanning UX/UI', () => {
  let objectUrlCounter = 0;
  let createObjectUrlSpy: ReturnType<typeof vi.fn>;
  let revokeObjectUrlSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    objectUrlCounter = 0;
    createObjectUrlSpy = vi.fn(() => `blob:mock-receipt-${++objectUrlCounter}`);
    revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlSpy,
    });
    mockedExtractReceiptFromFile.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows image preview with CamScanner/Lens overlay while scanning, disables submit, and ignores drops during scan', async () => {
    const deferred = createDeferred<ExtractedReceipt>();
    mockedExtractReceiptFromFile.mockReturnValueOnce(deferred.promise);

    const { container } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const imageFile = new File(['fake-jpg-bytes'], 'boleta-plaza-vea.jpg', {
      type: 'image/jpeg',
    });

    fireEvent.change(fileInput, { target: { files: [imageFile] } });

    expect(mockedExtractReceiptFromFile).toHaveBeenCalledTimes(1);
    expect(createObjectUrlSpy).toHaveBeenCalledWith(imageFile);

    const stage = await screen.findByTestId('receipt-scanner-stage');
    expect(stage).toBeInTheDocument();
    expect(screen.getByText('boleta-plaza-vea.jpg')).toBeInTheDocument();
    expect(screen.getByText('LENS OCR')).toBeInTheDocument();
    expect(screen.getByText('Detectando bordes del comprobante...')).toBeInTheDocument();

    const previewImg = screen.getByAltText('Vista previa de boleta-plaza-vea.jpg') as HTMLImageElement;
    expect(previewImg).toBeInTheDocument();
    expect(previewImg.src).toContain('blob:mock-receipt-1');

    const submitButton = screen.getByRole('button', { name: 'Guardar gasto' });
    expect(submitButton).toBeDisabled();

    // Drop during active scan must be ignored
    const secondFile = new File(['second-webp'], 'otra-boleta.webp', {
      type: 'image/webp',
    });
    fireEvent.drop(stage, {
      dataTransfer: { files: [secondFile] },
    });

    expect(mockedExtractReceiptFromFile).toHaveBeenCalledTimes(1);
    expect(screen.getByText('boleta-plaza-vea.jpg')).toBeInTheDocument();

    // Resolve to cleanly finish
    await act(async () => {
      deferred.resolve(createSampleExtracted());
      await deferred.promise;
    });
  });

  it('renders stylized PDF document preview with scanning overlay and zero console errors', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deferred = createDeferred<ExtractedReceipt>();
    mockedExtractReceiptFromFile.mockReturnValueOnce(deferred.promise);

    const { container } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4 fake pdf content'], 'factura-luz-del-sur.pdf', {
      type: 'application/pdf',
    });

    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    const pdfPreview = await screen.findByTestId('pdf-document-preview');
    expect(pdfPreview).toBeInTheDocument();
    expect(screen.getAllByText('factura-luz-del-sur.pdf').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('PDF OCR')).toBeInTheDocument();
    expect(createObjectUrlSpy).not.toHaveBeenCalled();

    // No iframe, embed, or object elements
    expect(container.querySelector('iframe, embed, object')).toBeNull();
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve(createSampleExtracted());
      await deferred.promise;
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('prefills all extracted fields on success, toggles preview, and submits edited values via onSave', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const extracted = createSampleExtracted({
      documentType: 'factura',
      date: '2026-11-18',
      merchantName: 'Boticas Inkafarma S.A.',
      ruc: '20331066703',
      seriesNumber: 'F005-008812',
      description: 'Vitaminas y cuidado personal',
      suggestedCategory: 'Salud',
      total: 118.0,
      igv: 18.0,
      igvIncluded: true,
      confidenceNotes: 'Factura electrónica validada correctamente.',
    });
    mockedExtractReceiptFromFile.mockResolvedValueOnce(extracted);

    const { container } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pngFile = new File(['fake-png'], 'inkafarma.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await waitFor(() => {
      expect(screen.getByText('Factura electrónica validada correctamente.')).toBeInTheDocument();
    });

    // Scanning overlay stopped
    expect(screen.queryByTestId('receipt-scanner-stage')).not.toBeInTheDocument();

    // All extracted fields prefilled accurately
    expect((screen.getByLabelText('Tipo de comprobante') as HTMLSelectElement).value).toBe('factura');
    expect((screen.getByLabelText('Fecha de emisión') as HTMLInputElement).value).toBe('2026-11-18');
    expect((screen.getByLabelText('Serie y Número') as HTMLInputElement).value).toBe('F005-008812');
    expect((screen.getByLabelText('Comercio o proveedor') as HTMLInputElement).value).toBe(
      'Boticas Inkafarma S.A.',
    );
    expect((screen.getByLabelText('RUC del emisor (opcional)') as HTMLInputElement).value).toBe(
      '20331066703',
    );
    expect((screen.getByLabelText('Categoría de gasto') as HTMLSelectElement).value).toBe('salud');
    expect((screen.getByLabelText('Concepto / descripción') as HTMLInputElement).value).toBe(
      'Vitaminas y cuidado personal',
    );
    expect((screen.getByLabelText('Monto Total (S/)') as HTMLInputElement).value).toBe('118.00');
    expect(screen.getByText('S/ 18.00')).toBeInTheDocument();

    // Preview toggle ("Ver boleta" -> "Ocultar")
    expect(screen.queryByAltText('Vista previa de inkafarma.png')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver boleta' }));
    expect(screen.getByAltText('Vista previa de inkafarma.png')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ocultar' }));
    expect(screen.queryByAltText('Vista previa de inkafarma.png')).not.toBeInTheDocument();

    // User edits description and submits
    const descInput = screen.getByLabelText('Concepto / descripción');
    await user.clear(descInput);
    await user.type(descInput, 'Medicinas recetadas');

    await user.click(screen.getByRole('button', { name: 'Guardar gasto' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: 'factura',
        date: '2026-11-18',
        merchantName: 'Boticas Inkafarma S.A.',
        ruc: '20331066703',
        seriesNumber: 'F005-008812',
        categoryId: 'salud',
        description: 'Medicinas recetadas',
        total: 118,
        igv: 18,
        subtotal: 100,
        igvIncluded: true,
      }),
      undefined,
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops scanning on error, renders accessible role="alert", and allows retry or manual submit', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    mockedExtractReceiptFromFile.mockRejectedValueOnce(
      new Error('No se pudo leer el comprobante borroso.'),
    );

    const { container } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['blurry'], 'borrosa.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo leer el comprobante borroso.');
    expect(screen.queryByTestId('receipt-scanner-stage')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Probar otro archivo' })).toBeInTheDocument();

    // User can complete manually and save
    await user.type(screen.getByLabelText('Comercio o proveedor'), 'Bodega Don Pepe');
    await user.type(screen.getByLabelText('Monto Total (S/)'), '59');
    await user.click(screen.getByRole('button', { name: 'Guardar gasto' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        merchantName: 'Bodega Don Pepe',
        total: 59,
      }),
      undefined,
    );

    // Also verify retrying with another file clears the error and succeeds
    mockedExtractReceiptFromFile.mockResolvedValueOnce(
      createSampleExtracted({ merchantName: 'Tambo+', total: 20, igv: 3.05, subtotal: 16.95 }),
    );
    const retryFile = new File(['sharp'], 'tambo.webp', { type: 'image/webp' });
    fireEvent.change(fileInput, { target: { files: [retryFile] } });

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect((screen.getByLabelText('Comercio o proveedor') as HTMLInputElement).value).toBe(
        'Tambo+',
      );
    });
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-receipt-1');
  });

  it('clears all preview/error state on close & reopen after completion and ignores stale mid-scan responses', async () => {
    mockedExtractReceiptFromFile.mockResolvedValueOnce(
      createSampleExtracted({ merchantName: 'Wong' }),
    );

    const { container, rerender } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const firstFile = new File(['img1'], 'wong.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [firstFile] } });

    await waitFor(() => {
      expect(screen.getByText('wong.jpg')).toBeInTheDocument();
      expect((screen.getByLabelText('Comercio o proveedor') as HTMLInputElement).value).toBe('Wong');
    });

    // Close and reopen after completion
    rerender(
      <ExpenseModal
        open={false}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-receipt-1');

    rerender(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.queryByText('wong.jpg')).not.toBeInTheDocument();
    expect((screen.getByLabelText('Comercio o proveedor') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('Escaneo inteligente de foto o PDF')).toBeInTheDocument();

    // Now test closing MID-EXTRACTION while promise is still pending
    const staleDeferred = createDeferred<ExtractedReceipt>();
    mockedExtractReceiptFromFile.mockReturnValueOnce(staleDeferred.promise);

    const nextFileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pendingFile = new File(['img2'], 'pendiente.png', { type: 'image/png' });
    fireEvent.change(nextFileInput, { target: { files: [pendingFile] } });

    await screen.findByTestId('receipt-scanner-stage');
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);

    // Close mid-scan
    rerender(
      <ExpenseModal
        open={false}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-receipt-2');

    // Reopen fresh modal
    rerender(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    // Resolve the stale promise from the previous modal session
    await act(async () => {
      staleDeferred.resolve(
        createSampleExtracted({
          merchantName: 'Comercio Fantasma',
          confidenceNotes: 'No debe aparecer',
        }),
      );
      await staleDeferred.promise;
    });

    // Newly reopened modal must remain completely clean
    expect(screen.queryByText('pendiente.png')).not.toBeInTheDocument();
    expect(screen.queryByText('No debe aparecer')).not.toBeInTheDocument();
    expect(screen.queryByTestId('receipt-scanner-stage')).not.toBeInTheDocument();
    expect((screen.getByLabelText('Comercio o proveedor') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('Escaneo inteligente de foto o PDF')).toBeInTheDocument();

    // Also test stale REJECTION after closing mid-scan + unmount objectUrl revocation
    const staleRejectDeferred = createDeferred<ExtractedReceipt>();
    mockedExtractReceiptFromFile.mockReturnValueOnce(staleRejectDeferred.promise);
    const thirdFile = new File(['img3'], 'rechazo-tardio.webp', { type: 'image/webp' });
    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, {
      target: { files: [thirdFile] },
    });

    await screen.findByTestId('receipt-scanner-stage');

    rerender(
      <ExpenseModal
        open={false}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-receipt-3');

    rerender(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    await act(async () => {
      staleRejectDeferred.reject(new Error('Error tardío fantasma'));
      await staleRejectDeferred.promise.catch(() => {});
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Error tardío fantasma')).not.toBeInTheDocument();
  });

  it('cycles Spanish scanning status phases during extraction and revokes objectUrl on unmount', async () => {
    vi.useFakeTimers();
    const deferred = createDeferred<ExtractedReceipt>();
    mockedExtractReceiptFromFile.mockReturnValueOnce(deferred.promise);

    const { container, unmount } = render(
      <ExpenseModal
        open={true}
        initialMode="scan"
        editingExpense={null}
        categories={CATEGORIES}
        geminiConfigured={true}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const webpFile = new File(['fake-webp'], 'ticket.webp', { type: 'image/webp' });
    fireEvent.change(fileInput, { target: { files: [webpFile] } });

    expect(screen.getByText('Detectando bordes del comprobante...')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(1850);
    });
    expect(screen.getByText('Extrayendo comercio, RUC y fecha...')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(1850);
    });
    expect(screen.getByText('Calculando subtotal, IGV y categoría...')).toBeInTheDocument();

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-receipt-1');
  });
});

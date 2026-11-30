import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { FileText, Loader2, X } from 'lucide-react';
import {
  DOCUMENT_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from '../domain/constants.ts';
import { getTodayIso } from '../domain/dates.ts';
import {
  calculateTaxFromTotal,
  formatPEN,
  recalculateWithManualIgv,
  shouldDefaultIgvIncluded,
  validateExpenseInput,
  validateRuc,
  type ValidationErrors,
} from '../domain/tax.ts';
import type {
  Category,
  DocumentType,
  Expense,
  ExpenseInput,
  PaymentMethod,
} from '../domain/types.ts';
import { checkApiHealth, extractReceiptFromFile } from '../services/receiptApi.ts';
import {
  ReceiptScannerPreview,
  type FilePreviewData,
  type ScanStatus,
} from './ReceiptScannerPreview.tsx';

interface ExpenseModalProps {
  open: boolean;
  initialMode?: 'manual' | 'scan';
  editingExpense: Expense | null;
  categories: Category[];
  geminiConfigured: boolean;
  onClose: () => void;
  onSave: (input: ExpenseInput, editingId?: string) => Promise<void>;
}

function matchCategoryId(suggestedName: string, categories: Category[]): string {
  const normalized = suggestedName.trim().toLowerCase();
  const exact = categories.find((c) => c.name.toLowerCase() === normalized);
  if (exact) return exact.id;
  const partial = categories.find(
    (c) =>
      c.name.toLowerCase().includes(normalized) ||
      normalized.includes(c.name.toLowerCase()),
  );
  if (partial) return partial.id;
  return categories.find((c) => c.id === 'otros')?.id ?? categories[0]?.id ?? 'otros';
}

export function ExpenseModal({
  open,
  initialMode = 'manual',
  editingExpense,
  categories,
  geminiConfigured,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const defaultCategoryId =
    categories.find((c) => c.id === 'supermercado')?.id ??
    categories[0]?.id ??
    'otros';

  const [date, setDate] = useState(getTodayIso());
  const [documentType, setDocumentType] = useState<DocumentType>('boleta');
  const [seriesNumber, setSeriesNumber] = useState('');
  const [ruc, setRuc] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('yape_plin');
  const [totalStr, setTotalStr] = useState('');
  const [igvStr, setIgvStr] = useState('0.00');
  const [igvIncluded, setIgvIncluded] = useState(true);
  const [manualIgvEdit, setManualIgvEdit] = useState(false);
  const [notes, setNotes] = useState('');

  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [filePreview, setFilePreview] = useState<FilePreviewData | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanInfo, setScanInfo] = useState<string | null>(null);
  const [detectedFieldsBanner, setDetectedFieldsBanner] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [errors, setErrors] = useState<ValidationErrors>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanSessionRef = useRef(0);
  const objectUrlRef = useRef<string | null>(null);

  const extracting = scanStatus === 'scanning';

  const revokeActiveObjectUrl = useCallback(() => {
    if (objectUrlRef.current && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) {
      scanSessionRef.current += 1;
      revokeActiveObjectUrl();
      setFilePreview(null);
      setPreviewExpanded(false);
      setScanStatus('idle');
      setScanError(null);
      setScanInfo(null);
      setDetectedFieldsBanner(false);
      setDragActive(false);
      return;
    }

    scanSessionRef.current += 1;
    void Promise.resolve(checkApiHealth()).catch(() => {});
    revokeActiveObjectUrl();
    setFilePreview(null);
    setPreviewExpanded(false);
    setScanStatus('idle');
    setScanError(null);
    setScanInfo(null);
    setSaveError(null);
    setErrors({});
    setDetectedFieldsBanner(false);
    setDragActive(false);

    if (editingExpense) {
      setDate(editingExpense.date);
      setDocumentType(editingExpense.documentType);
      setSeriesNumber(editingExpense.seriesNumber);
      setRuc(editingExpense.ruc);
      setMerchantName(editingExpense.merchantName);
      setDescription(editingExpense.description);
      setCategoryId(editingExpense.categoryId || defaultCategoryId);
      setPaymentMethod(editingExpense.paymentMethod);
      setTotalStr(editingExpense.total.toFixed(2));
      setIgvStr(editingExpense.igv.toFixed(2));
      setIgvIncluded(editingExpense.igvIncluded);
      setManualIgvEdit(false);
      setNotes(editingExpense.notes);
    } else {
      setDate(getTodayIso());
      setDocumentType('boleta');
      setSeriesNumber('');
      setRuc('');
      setMerchantName('');
      setDescription('');
      setCategoryId(defaultCategoryId);
      setPaymentMethod('yape_plin');
      setTotalStr('');
      setIgvStr('0.00');
      setIgvIncluded(true);
      setManualIgvEdit(false);
      setNotes('');
    }
  }, [open, editingExpense, defaultCategoryId, revokeActiveObjectUrl]);

  useEffect(() => {
    return () => {
      scanSessionRef.current += 1;
      revokeActiveObjectUrl();
    };
  }, [revokeActiveObjectUrl]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const parsedTotal = Number.parseFloat(totalStr) || 0;
  const parsedManualIgv = Number.parseFloat(igvStr) || 0;
  const taxBreakdown = manualIgvEdit
    ? recalculateWithManualIgv(parsedTotal, parsedManualIgv)
    : calculateTaxFromTotal(parsedTotal, igvIncluded);

  const rucCheck = validateRuc(ruc);

  const handleDocumentTypeChange = (nextDoc: DocumentType) => {
    setDocumentType(nextDoc);
    if (!manualIgvEdit) {
      const nextIgvIncluded = shouldDefaultIgvIncluded(nextDoc);
      setIgvIncluded(nextIgvIncluded);
      const calc = calculateTaxFromTotal(parsedTotal, nextIgvIncluded);
      setIgvStr(calc.igv.toFixed(2));
    }
  };

  const handleTotalChange = (nextValue: string) => {
    setTotalStr(nextValue);
    const num = Number.parseFloat(nextValue) || 0;
    if (!manualIgvEdit) {
      const calc = calculateTaxFromTotal(num, igvIncluded);
      setIgvStr(calc.igv.toFixed(2));
    }
  };

  const handleToggleIgvIncluded = (checked: boolean) => {
    setManualIgvEdit(false);
    setIgvIncluded(checked);
    const calc = calculateTaxFromTotal(parsedTotal, checked);
    setIgvStr(calc.igv.toFixed(2));
  };

  const processFile = async (file: File) => {
    const sessionId = ++scanSessionRef.current;
    revokeActiveObjectUrl();

    const isImage = file.type.startsWith('image/');
    let nextObjectUrl: string | null = null;
    if (isImage && typeof URL.createObjectURL === 'function') {
      nextObjectUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextObjectUrl;
    }

    setFilePreview({
      name: file.name,
      size: file.size,
      mimeType: file.type,
      isImage,
      objectUrl: nextObjectUrl,
    });
    setPreviewExpanded(false);
    setScanError(null);
    setScanInfo(null);
    setScanStatus('scanning');

    try {
      const extracted = await extractReceiptFromFile(file);
      if (scanSessionRef.current !== sessionId) return;

      setDocumentType(extracted.documentType);
      setDate(extracted.date || getTodayIso());
      if (extracted.merchantName) setMerchantName(extracted.merchantName);
      if (extracted.ruc) setRuc(extracted.ruc);
      if (extracted.seriesNumber) setSeriesNumber(extracted.seriesNumber);
      if (extracted.description) setDescription(extracted.description);
      if (extracted.total > 0) {
        setTotalStr(extracted.total.toFixed(2));
        setIgvIncluded(extracted.igvIncluded);
        setIgvStr(extracted.igv.toFixed(2));
        // Keep exact scanned IGV if receipt mixed taxed and exempt lines
        const autoCalc = calculateTaxFromTotal(extracted.total, extracted.igvIncluded);
        setManualIgvEdit(Math.abs(autoCalc.igv - extracted.igv) > 0.02);
      }
      if (extracted.suggestedCategory) {
        setCategoryId(matchCategoryId(extracted.suggestedCategory, categories));
      }
      setDetectedFieldsBanner(true);
      setScanInfo(
        extracted.confidenceNotes ||
          'Datos extraídos correctamente. Verifica los campos antes de guardar.',
      );
      setScanStatus('success');
    } catch (err) {
      if (scanSessionRef.current !== sessionId) return;
      setScanError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo. Completa los campos manualmente.',
      );
      setScanStatus('error');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (scanStatus === 'scanning') {
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (scanStatus === 'scanning') return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    const payload: ExpenseInput = {
      date,
      description: description.trim(),
      merchantName: merchantName.trim(),
      ruc: rucCheck.normalized,
      documentType,
      seriesNumber: seriesNumber.trim().toUpperCase(),
      categoryId,
      paymentMethod,
      subtotal: taxBreakdown.subtotal,
      igv: taxBreakdown.igv,
      total: taxBreakdown.total,
      igvIncluded: taxBreakdown.igvIncluded,
      notes: notes.trim(),
    };

    const validation = validateExpenseInput(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await onSave(payload, editingExpense?.id);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'No se pudo guardar el gasto.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="expense-modal-title" className="font-heading text-base font-bold text-[#0F172A]">
              {editingExpense ? 'Editar movimiento' : 'Registrar gasto o comprobante'}
            </h2>
            <p className="text-xs text-[#64748B]">
              {editingExpense
                ? 'Actualiza la clasificación o los importes fiscales'
                : 'Escanea una foto/PDF o ingresa los datos manualmente en Soles (PEN)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1 min-w-0">
          {!editingExpense && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={extracting}
                onChange={handleFileChange}
                className="hidden"
              />
              <ReceiptScannerPreview
                status={scanStatus}
                filePreview={filePreview}
                dragActive={dragActive}
                geminiConfigured={geminiConfigured}
                initialHighlight={initialMode === 'scan'}
                expanded={previewExpanded}
                scanInfo={scanInfo}
                scanError={scanError}
                onSelectFileClick={() => fileInputRef.current?.click()}
                onToggleExpanded={() => setPreviewExpanded((prev) => !prev)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (scanStatus !== 'scanning') {
                    setDragActive(true);
                  }
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
              />
            </>
          )}

          {detectedFieldsBanner && (
            <div className="flex items-center gap-2 text-xs text-[#0F766E] font-medium">
              <FileText className="w-3.5 h-3.5" />
              <span>Campos prellenados automáticamente — revisa y ajusta si es necesario.</span>
            </div>
          )}

          {/* Row 1: Tipo, Fecha, Serie-Número */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="exp-doc-type" className="block text-xs font-medium text-[#0F172A] mb-1">
                Tipo de comprobante
              </label>
              <select
                id="exp-doc-type"
                value={documentType}
                onChange={(e) => handleDocumentTypeChange(e.target.value as DocumentType)}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              >
                {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-date" className="block text-xs font-medium text-[#0F172A] mb-1">
                Fecha de emisión
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
              {errors.date && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.date}</p>}
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-series" className="block text-xs font-medium text-[#0F172A] mb-1">
                Serie y Número
              </label>
              <input
                id="exp-series"
                type="text"
                value={seriesNumber}
                onChange={(e) => setSeriesNumber(e.target.value)}
                placeholder="Ej. B001-0004521"
                className="font-mono-num w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] uppercase focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {/* Row 2: Comercio + RUC */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-7 min-w-0">
              <label htmlFor="exp-merchant" className="block text-xs font-medium text-[#0F172A] mb-1">
                Comercio o proveedor
              </label>
              <input
                id="exp-merchant"
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Ej. Plaza Vea, Mercado Central, Luz del Sur"
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
              {errors.merchantName && (
                <p className="mt-1 text-[11px] text-[#DC2626]">{errors.merchantName}</p>
              )}
            </div>

            <div className="sm:col-span-5 min-w-0">
              <label htmlFor="exp-ruc" className="block text-xs font-medium text-[#0F172A] mb-1">
                RUC del emisor (opcional)
              </label>
              <input
                id="exp-ruc"
                type="text"
                inputMode="numeric"
                maxLength={11}
                value={ruc}
                onChange={(e) => setRuc(e.target.value.replace(/\D/g, ''))}
                placeholder="11 dígitos (10 o 20)"
                className="font-mono-num w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
              {(errors.ruc || (!rucCheck.valid && ruc.length > 0)) && (
                <p className="mt-1 text-[11px] text-[#DC2626]">
                  {errors.ruc ?? rucCheck.error}
                </p>
              )}
              {rucCheck.valid && rucCheck.normalized.length === 11 && (
                <p className="mt-1 text-[11px] text-[#16A34A]">Comprobante con RUC válido</p>
              )}
            </div>
          </div>

          {/* Row 3: Importe e IGV */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
              <div>
                <label htmlFor="exp-total" className="block text-xs font-medium text-[#0F172A] mb-1">
                  Monto Total (S/)
                </label>
                <input
                  id="exp-total"
                  type="number"
                  step="0.01"
                  min="0"
                  value={totalStr}
                  onChange={(e) => handleTotalChange(e.target.value)}
                  placeholder="0.00"
                  className="font-mono-num w-full h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                />
                {errors.total && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">{errors.total}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="exp-igv" className="text-xs font-medium text-[#0F172A]">IGV (S/)</label>
                  <button
                    type="button"
                    onClick={() => setManualIgvEdit((v) => !v)}
                    className="text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                  >
                    {manualIgvEdit ? 'Auto 18%' : 'Editar manual'}
                  </button>
                </div>
                {manualIgvEdit ? (
                  <input
                    id="exp-igv"
                    type="number"
                    step="0.01"
                    min="0"
                    value={igvStr}
                    onChange={(e) => setIgvStr(e.target.value)}
                    className="font-mono-num w-full h-9 rounded-md border border-[#0F766E] bg-white px-3 text-xs text-[#0F172A] focus:outline-none"
                  />
                ) : (
                  <div className="font-mono-num h-9 flex items-center rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A]">
                    {formatPEN(taxBreakdown.igv)}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-[#0F172A] mb-1">Base / Subtotal</div>
                <div className="font-mono-num h-9 flex items-center rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#64748B]">
                  {formatPEN(taxBreakdown.subtotal)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={!igvIncluded && !manualIgvEdit}
                  onChange={(e) => handleToggleIgvIncluded(!e.target.checked)}
                  className="rounded border-[#E2E8F0] text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span>Exonerado / Sin IGV (0%)</span>
              </label>

              {errors.igv && <p className="text-[11px] text-[#DC2626]">{errors.igv}</p>}
            </div>
          </div>

          {/* Row 4: Categoría + Medio de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="exp-category" className="block text-xs font-medium text-[#0F172A] mb-1">
                Categoría de gasto
              </label>
              <select
                id="exp-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-[11px] text-[#DC2626]">{errors.categoryId}</p>
              )}
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-payment" className="block text-xs font-medium text-[#0F172A] mb-1">
                Medio de pago
              </label>
              <select
                id="exp-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 5: Descripción y notas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="exp-description" className="block text-xs font-medium text-[#0F172A] mb-1">
                Concepto / descripción
              </label>
              <input
                id="exp-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Despensa semanal, pasaje, consulta"
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="exp-notes" className="block text-xs font-medium text-[#0F172A] mb-1">
                Notas adicionales (opcional)
              </label>
              <input
                id="exp-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalle útil para tu control"
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="rounded-md border border-[#DC2626]/30 bg-[#DC2626]/5 px-3 py-2 text-xs text-[#DC2626]"
            >
              {saveError}
            </div>
          )}
          </div>

          <div className="px-4 sm:px-5 py-3.5 border-t border-[#E2E8F0] bg-white flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="cc-transition rounded-md border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || extracting}
              className="cc-transition inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] hover:bg-[#0D5E58] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingExpense ? 'Guardar cambios' : 'Guardar gasto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

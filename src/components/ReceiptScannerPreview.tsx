import { useEffect, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  ScanLine,
  UploadCloud,
} from 'lucide-react';

export interface FilePreviewData {
  name: string;
  size: number;
  mimeType: string;
  isImage: boolean;
  objectUrl: string | null;
}

export type ScanStatus = 'idle' | 'scanning' | 'success' | 'error';

export interface ReceiptScannerPreviewProps {
  status: ScanStatus;
  filePreview: FilePreviewData | null;
  dragActive: boolean;
  geminiConfigured: boolean;
  initialHighlight: boolean;
  expanded: boolean;
  scanInfo: string | null;
  scanError: string | null;
  onSelectFileClick: () => void;
  onToggleExpanded: () => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
}

const SCAN_PHASES = [
  'Detectando bordes del comprobante...',
  'Extrayendo comercio, RUC y fecha...',
  'Calculando subtotal, IGV y categoría...',
] as const;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function DocumentPreviewSurface({ filePreview }: { filePreview: FilePreviewData }) {
  if (filePreview.isImage) {
    if (filePreview.objectUrl) {
      return (
        <img
          src={filePreview.objectUrl}
          alt={`Vista previa de ${filePreview.name}`}
          className="max-h-56 sm:max-h-68 w-full object-contain mx-auto block rounded-md select-none"
        />
      );
    }

    return (
      <div
        data-testid="image-fallback-preview"
        className="w-full max-w-[260px] mx-auto rounded-lg bg-white/95 text-[#0F172A] border border-[#E2E8F0] px-4 py-5 flex flex-col items-center justify-center gap-2 text-center shadow-md"
      >
        <div className="w-10 h-10 rounded-lg bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center">
          <ImageIcon className="w-5 h-5" />
        </div>
        <div className="text-xs font-semibold truncate max-w-full">{filePreview.name}</div>
        <div className="font-mono-num text-[10px] text-[#64748B]">
          {formatFileSize(filePreview.size)}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="pdf-document-preview"
      className="w-full max-w-[260px] mx-auto rounded-lg bg-white text-[#0F172A] shadow-lg border border-[#E2E8F0] px-4 py-3.5 select-none"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded bg-[#DC2626]/10 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#DC2626]">
          <FileText className="w-3 h-3" />
          PDF
        </span>
        <span className="font-mono-num text-[10px] text-[#64748B]">
          {formatFileSize(filePreview.size)}
        </span>
      </div>

      <div className="mt-2 text-xs font-semibold text-[#0F172A] truncate" title={filePreview.name}>
        {filePreview.name}
      </div>

      <div className="my-2.5 border-t border-dashed border-[#CBD5E1]" />

      <div className="space-y-2" aria-hidden="true">
        <div className="space-y-1">
          <div className="h-2.5 w-3/4 rounded bg-[#0F172A]/15" />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[9px] font-semibold tracking-wider text-[#64748B]">
              RUC · SERIE
            </span>
            <div className="h-2 w-20 rounded bg-[#CBD5E1]" />
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between gap-3">
            <div className="h-2 w-28 rounded bg-[#E2E8F0]" />
            <div className="h-2 w-10 rounded bg-[#CBD5E1]" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="h-2 w-24 rounded bg-[#E2E8F0]" />
            <div className="h-2 w-12 rounded bg-[#CBD5E1]" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="h-2 w-20 rounded bg-[#E2E8F0]" />
            <div className="h-2 w-9 rounded bg-[#CBD5E1]" />
          </div>
        </div>

        <div className="pt-1.5 border-t border-dashed border-[#CBD5E1] flex items-center justify-between">
          <span className="font-mono-num text-[9px] font-bold text-[#0F766E]">TOTAL S/</span>
          <div className="h-2.5 w-14 rounded bg-[#0F766E]/25" />
        </div>
      </div>
    </div>
  );
}

export function ReceiptScannerPreview({
  status,
  filePreview,
  dragActive,
  geminiConfigured,
  initialHighlight,
  expanded,
  scanInfo,
  scanError,
  onSelectFileClick,
  onToggleExpanded,
  onDragOver,
  onDragLeave,
  onDrop,
}: ReceiptScannerPreviewProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);

  useEffect(() => {
    if (status !== 'scanning') {
      setPhaseIndex(0);
      return;
    }

    setPhaseIndex(0);
    const intervalId = window.setInterval(() => {
      setPhaseIndex((prev) => (prev + 1) % SCAN_PHASES.length);
    }, 1800);

    return () => window.clearInterval(intervalId);
  }, [status, filePreview?.name]);

  if (status === 'scanning' && filePreview) {
    return (
      <div
        data-testid="receipt-scanner-stage"
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className="relative overflow-hidden rounded-xl border border-[#0F766E]/60 bg-[#0F172A] shadow-sm min-w-0"
      >
        <div className="relative min-h-[14rem] sm:min-h-[16rem] flex items-center justify-center px-4 pt-12 pb-13">
          <DocumentPreviewSurface filePreview={filePreview} />

          {/* Subtle dark scrim so CamScanner/Lens overlays remain crisp over bright receipts */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#0F172A]/30"
          />

          {/* 4 corner viewfinder brackets */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 rounded-tl-sm border-[#2DD4BF]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 rounded-tr-sm border-[#2DD4BF]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 rounded-bl-sm border-[#2DD4BF]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 rounded-br-sm border-[#2DD4BF]"
          />

          {/* Sweeping laser beam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 overflow-hidden rounded-lg"
          >
            <div className="cc-scan-beam absolute inset-x-0 top-0 h-full">
              <div className="h-0.5 w-full bg-[#2DD4BF] shadow-[0_0_12px_2px_rgba(45,212,191,0.85)]" />
              <div className="h-12 w-full bg-gradient-to-b from-[#2DD4BF]/30 via-[#0F766E]/10 to-transparent" />
            </div>
          </div>

          {/* Google Lens-style detection reticle & focus nodes */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="cc-lens-node absolute top-[26%] left-[24%] w-5 h-5 rounded-full border border-[#2DD4BF]/75 bg-[#2DD4BF]/15 flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
            </div>
            <div
              className="cc-lens-node absolute top-[35%] right-[22%] w-5 h-5 rounded-full border border-[#2DD4BF]/75 bg-[#2DD4BF]/15 flex items-center justify-center"
              style={{ animationDelay: '0.45s' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
            </div>
            <div
              className="cc-lens-node absolute bottom-[34%] left-[30%] w-5 h-5 rounded-full border border-[#2DD4BF]/75 bg-[#2DD4BF]/15 flex items-center justify-center"
              style={{ animationDelay: '0.9s' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
            </div>
            <div
              className="cc-lens-node absolute bottom-[25%] right-[28%] w-5 h-5 rounded-full border border-[#2DD4BF]/75 bg-[#2DD4BF]/15 flex items-center justify-center"
              style={{ animationDelay: '1.35s' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
            </div>
          </div>

          {/* Top filename & mode HUD */}
          <div className="pointer-events-none absolute inset-x-4 top-3.5 flex items-center justify-between gap-2">
            <div className="bg-[#0F172A]/85 backdrop-blur-sm border border-white/15 text-white text-[11px] font-medium px-2.5 py-1 rounded-full flex items-center gap-1.5 max-w-[65%] min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF] shrink-0" />
              <span className="truncate">{filePreview.name}</span>
            </div>
            <span className="bg-[#0F766E]/90 text-white font-mono-num text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 tracking-wide">
              {filePreview.isImage ? 'LENS OCR' : 'PDF OCR'}
            </span>
          </div>

          {/* Bottom live analysis status HUD pill */}
          <div className="pointer-events-none absolute inset-x-4 bottom-3.5 flex justify-center">
            <div
              aria-live="polite"
              className="bg-[#0F172A]/90 backdrop-blur-sm border border-[#2DD4BF]/35 text-white text-xs font-medium px-3 py-1.5 rounded-full shadow-md flex items-center gap-2 max-w-full min-w-0"
            >
              <ScanLine className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" />
              <span className="truncate">{SCAN_PHASES[phaseIndex]}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'success' && filePreview) {
    return (
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`rounded-xl border p-3 sm:p-3.5 cc-transition min-w-0 ${
          dragActive
            ? 'border-[#0F766E] bg-[#0F766E]/5'
            : 'border-[#16A34A]/30 bg-[#F0FDF4]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#16A34A]/25 bg-white shrink-0 flex items-center justify-center">
              {filePreview.isImage && filePreview.objectUrl ? (
                <img
                  src={filePreview.objectUrl}
                  alt={`Miniatura de ${filePreview.name}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-[#0F766E]">
                  <FileText className="w-4 h-4" />
                  <span className="font-mono-num text-[8px] font-bold leading-none mt-0.5">
                    {filePreview.isImage ? 'IMG' : 'PDF'}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span className="text-xs font-semibold text-[#0F172A] truncate">
                  {filePreview.name}
                </span>
              </div>
              <p className="text-[11px] text-[#15803D] leading-snug mt-0.5">
                {scanInfo || 'Datos extraídos correctamente. Verifica los campos antes de guardar.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={onToggleExpanded}
              className="cc-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#16A34A]/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer"
            >
              {expanded ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Ocultar
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Ver boleta
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onSelectFileClick}
              className="cc-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#0F766E] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Cambiar archivo
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#0F172A] p-3 relative overflow-hidden">
            <DocumentPreviewSurface filePreview={filePreview} />
          </div>
        )}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`rounded-xl border p-3.5 space-y-3 cc-transition min-w-0 ${
          dragActive
            ? 'border-[#0F766E] bg-[#0F766E]/5'
            : 'border-[#DC2626]/30 bg-[#FEF2F2]/70'
        }`}
      >
        {filePreview && (
          <div className="relative overflow-hidden rounded-lg border border-[#DC2626]/35 bg-[#0F172A]/95 p-3">
            <div className="opacity-80">
              <DocumentPreviewSurface filePreview={filePreview} />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-white/90">
              <span className="truncate font-medium">{filePreview.name}</span>
              <span className="font-mono-num text-[10px] px-2 py-0.5 rounded-full bg-[#DC2626]/85 text-white shrink-0">
                Error de lectura
              </span>
            </div>
          </div>
        )}

        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#DC2626]/30 bg-white px-3 py-2.5 text-xs text-[#DC2626]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <div>
              {scanError || 'No se pudo leer el archivo. Completa los campos manualmente.'}
            </div>
            <p className="text-[11px] text-[#64748B]">
              Intenta con otra imagen/PDF o completa los campos manualmente abajo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#64748B]">
            JPG, PNG, WebP o PDF · máx. 10 MB
          </span>
          <button
            type="button"
            onClick={onSelectFileClick}
            className="cc-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#0F766E] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Probar otro archivo
          </button>
        </div>
      </div>
    );
  }

  // Default: idle state
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`rounded-xl border border-dashed p-4 cc-transition min-w-0 ${
        dragActive || initialHighlight
          ? 'border-[#0F766E] bg-[#0F766E]/5'
          : 'border-[#E2E8F0] bg-[#F8FAFC]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
            <ScanLine className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-semibold text-[#0F172A]">
              Escaneo inteligente de foto o PDF
            </div>
            <p className="text-[11px] text-[#64748B]">
              {geminiConfigured
                ? 'Sube un comprobante para autocompletar RUC, serie, IGV y comercio.'
                : 'Configura GEMINI_API_KEY en .env para activar la lectura automática; también puedes subir y probar la validación.'}
            </p>
            <p className="text-[11px] font-medium text-[#0F766E]">
              JPG, PNG, WebP o PDF · máx. 10 MB
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSelectFileClick}
          className="cc-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#0F766E] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white shrink-0 cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          Subir foto o PDF
        </button>
      </div>
    </div>
  );
}

import { CheckCircle2, Cloud, FileSpreadsheet, ScanLine, ShieldCheck } from 'lucide-react';

interface WelcomeScreenProps {
  firebaseConfigured: boolean;
  signingIn: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onStartPreview: () => void;
}

export function WelcomeScreen({
  firebaseConfigured,
  signingIn,
  authError,
  onGoogleSignIn,
  onStartPreview,
}: WelcomeScreenProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#0F766E] flex items-center justify-center text-white font-heading font-bold text-lg">
              C
            </div>
            <span className="font-heading font-bold text-xl tracking-tight text-[#0F172A]">
              CuentaClara
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
              Control claro de gastos, boletas y facturas en Soles.
            </h1>
            <p className="text-base text-[#64748B] leading-relaxed">
              Registra tus egresos diarios en segundos, escanea fotos o PDFs de comprobantes
              peruanos con desglose automático de RUC e IGV (18%), y exporta reportes limpios a Excel.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0F766E] font-heading font-semibold text-sm">
                <ScanLine className="w-4 h-4" />
                Escaneo de Foto o PDF
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Extrae RUC, serie-número, comercio, fecha, subtotal, IGV y total para revisar antes de guardar.
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0F766E] font-heading font-semibold text-sm">
                <FileSpreadsheet className="w-4 h-4" />
                Excel Contable (.xlsx)
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Descarga detalle de movimientos y resumen por categoría e IGV según tus filtros activos.
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0F766E] font-heading font-semibold text-sm">
                <Cloud className="w-4 h-4" />
                Sincronización en la Nube
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Accede desde celular o computadora con tu cuenta de Google y aislamiento privado por usuario.
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0F766E] font-heading font-semibold text-sm">
                <ShieldCheck className="w-4 h-4" />
                3 Dimensiones Claras
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Separa tipo de comprobante, categoría con presupuesto y medio de pago (Yape/Plin, tarjeta, efectivo).
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                Ingresa a tu libreta
              </h2>
              <p className="text-sm text-[#64748B]">
                Tus comprobantes y presupuestos permanecen privados en tu cuenta.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 px-3.5 py-2.5 text-xs text-[#DC2626]"
              >
                {authError}
              </div>
            )}

            {firebaseConfigured ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={onGoogleSignIn}
                className="w-full min-h-[52px] cc-transition inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] disabled:opacity-60 px-4 py-3 text-base font-bold text-white cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Conectando con Google...' : 'Continuar con Google'}
              </button>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#D97706]/30 bg-[#D97706]/5 p-3.5 text-xs text-[#0F172A] space-y-1.5">
                  <div className="font-semibold text-[#D97706]">
                    Configuración de Firebase pendiente
                  </div>
                  <p className="text-[#64748B] leading-relaxed">
                    Para habilitar el inicio de sesión con Google y Firestore en la nube, define las
                    variables <code className="font-mono-num text-[#0F172A]">VITE_FIREBASE_*</code> en tu archivo{' '}
                    <code className="font-mono-num text-[#0F172A]">.env</code>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onStartPreview}
                  className="w-full cc-transition inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D5E58] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Explorar vista previa interactiva
                </button>
              </div>
            )}

            {firebaseConfigured && (
              <div className="pt-1 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={onStartPreview}
                  className="w-full cc-transition text-xs font-medium text-[#64748B] hover:text-[#0F172A] py-1.5 cursor-pointer"
                >
                  Explorar vista previa local sin iniciar sesión
                </button>
              </div>
            )}

            <ul className="space-y-1.5 pt-2 text-xs text-[#64748B]">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                No guardamos archivos binarios pesados de tus recibos
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                Moneda Soles (PEN) con soporte RUC 10/20 e IGV 18%
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

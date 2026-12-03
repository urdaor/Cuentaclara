import { useState } from 'react';
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, PiggyBank, X } from 'lucide-react';

const ONBOARDING_STORAGE_KEY = 'cuentaclara.onboardingCompleted';

export function hasCompletedOnboarding(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    }
  } catch {
    // Ignore storage errors
  }
}

interface QuickStartGuideProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_STEPS = [
  {
    step: 1,
    title: '1. Toma foto a tu boleta',
    description:
      'Cuando compres algo, toca el botón verde "Tomar foto a boleta". La libreta leerá el monto y el lugar por ti automáticamente.',
    tip: 'Si no tienes boleta, toca "Anotar gasto rápido" y solo escribe cuánto pagaste.',
    icon: Camera,
    accentBg: 'bg-[#0F766E]/10 text-[#0F766E]',
  },
  {
    step: 2,
    title: '2. Revisa y guarda en 3 pasos',
    description:
      'Verifica que el monto esté bien, elige en qué gastaste (Supermercado, Salud, etc.) y cómo pagaste (Efectivo, Yape o Tarjeta).',
    tip: 'Todo lo que guardes queda seguro en tu cuenta aunque cierres el celular.',
    icon: CheckCircle2,
    accentBg: 'bg-[#16A34A]/10 text-[#16A34A]',
  },
  {
    step: 3,
    title: '3. Mira cuánto te queda del mes',
    description:
      'En "Inicio" verás un semáforo con tu dinero disponible del mes y un gráfico claro de en qué se va tu plata.',
    tip: 'Si tienes dudas, siempre puedes tocar "¿Cómo usar?" arriba a la derecha.',
    icon: PiggyBank,
    accentBg: 'bg-[#D97706]/10 text-[#D97706]',
  },
];

export function QuickStartGuide({ open, onClose }: QuickStartGuideProps) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const current = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0]!;
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  const handleFinish = () => {
    markOnboardingCompleted();
    setStepIndex(0);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickstart-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
            Guía rápida · Paso {current.step} de {GUIDE_STEPS.length}
          </span>
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Cerrar guía"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-center">
          <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${current.accentBg}`}>
            <Icon className="w-8 h-8" />
          </div>

          <div className="space-y-2.5">
            <h2
              id="quickstart-guide-title"
              className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A]"
            >
              {current.title}
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              {current.description}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 text-sm text-[#475569]">
            <strong className="text-[#0F172A]">Consejo:</strong> {current.tip}
          </div>

          <div className="flex items-center justify-center gap-2 pt-1">
            {GUIDE_STEPS.map((item, idx) => (
              <button
                key={item.step}
                type="button"
                aria-label={`Ir al paso ${item.step}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2.5 rounded-full cc-transition cursor-pointer ${
                  idx === stepIndex ? 'w-8 bg-[#0F766E]' : 'w-2.5 bg-[#CBD5E1]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
          {!isFirst ? (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="cc-transition min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="cc-transition min-h-[48px] px-3 py-2.5 text-sm font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Saltar guía
            </button>
          )}

          {isLast ? (
            <button
              type="button"
              onClick={handleFinish}
              className="cc-transition min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] px-6 py-2.5 text-base font-bold text-white cursor-pointer"
            >
              ¡Listo, empezar!
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1))}
              className="cc-transition min-h-[48px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] px-6 py-2.5 text-base font-bold text-white cursor-pointer"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

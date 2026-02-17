// PATH: src/components/SafetyBanner.tsx

import { useState } from "react";
import { ShieldAlert, ChevronDown, X } from "lucide-react";

interface SafetyBannerProps {
  compact?: boolean;
}

const SafetyBanner = ({ compact }: SafetyBannerProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (hidden) return null;

  // 🔹 MODO COLAPSADO (mini barra)
  if (collapsed) {
    return (
      <div className="w-full flex justify-between items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 shadow-sm transition-all">
        <div className="flex items-center gap-2 text-amber-800 text-sm font-medium">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          Segurança
        </div>

        <button
          onClick={() => setCollapsed(false)}
          className="text-amber-700 hover:opacity-70 transition"
        >
          <ChevronDown className="h-4 w-4 rotate-180" />
        </button>
      </div>
    );
  }

  // 🔹 MODO NORMAL (expandido)
  return (
    <div className="w-full rounded-xl border border-amber-200 bg-amber-50/90 shadow-sm transition-all duration-300">
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="bg-amber-100 rounded-full p-2">
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            </div>

            <div>
              <p className="font-semibold text-amber-900">
                Segurança em primeiro lugar
              </p>

              <p className="text-sm text-amber-800 mt-1">
                Nunca envie dinheiro, códigos ou dados pessoais para desconhecidos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* colapsar */}
            <button
              onClick={() => setCollapsed(true)}
              className="text-amber-700 hover:opacity-70 transition"
            >
              <ChevronDown className="h-5 w-5" />
            </button>

            {/* fechar */}
            <button
              onClick={() => setHidden(true)}
              className="text-amber-700 hover:opacity-70 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafetyBanner;

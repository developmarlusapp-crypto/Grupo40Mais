// src/pages/Index.tsx

import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Heart, Users } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#f5f6f5]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#e8f0eb] via-[#dfeadf] to-[#cfe0d5]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.45),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(53,101,72,0.10),transparent_60%)]" />

        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-24 pb-20 max-w-2xl mx-auto">
          <p className="text-sm font-semibold tracking-widest uppercase text-[#356548]/80 mb-4">
            Para quem tem mais de 40
          </p>

          <h1 className="text-3xl md:text-5xl font-extrabold text-[#1f2d24] leading-tight">
            Conexões reais,
            <br />
            no seu tempo.
          </h1>

          <p className="text-lg md:text-xl text-[#4f5f55] mt-5 max-w-md leading-relaxed">
            Sem pressa. Sem exposição desnecessária.
            <br className="hidden sm:block" />
            Apenas boas conversas.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mt-10 w-full max-w-sm">
            <Button
              className="btn-large flex-1 bg-[#356548] text-white font-bold hover:bg-[#2e5a40] text-base shadow-lg shadow-[#356548]/20 rounded-xl"
              onClick={() => navigate("/register")}
            >
              Criar minha conta
            </Button>

            <Button
              variant="outline"
              className="btn-large flex-1 border-2 border-[#356548]/20 text-[#356548] font-semibold hover:bg-[#356548]/5 text-base rounded-xl bg-white"
              onClick={() => navigate("/login")}
            >
              Entrar
            </Button>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="px-6 py-14 max-w-3xl mx-auto">
        <div className="grid sm:grid-cols-3 gap-5">
          <BenefitCard
            icon={<ShieldCheck className="h-8 w-8 text-[#356548]" />}
            title="Segurança"
            description="Bloqueio, denúncia e privacidade em primeiro lugar."
          />
          <BenefitCard
            icon={<Heart className="h-8 w-8 text-[#356548]" />}
            title="Simplicidade"
            description="Sem complicação. Conversas diretas e claras."
          />
          <BenefitCard
            icon={<Users className="h-8 w-8 text-[#356548]" />}
            title="Pessoas Reais"
            description="Comunidade madura buscando conexões verdadeiras."
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#d8e0da] px-6 py-8 text-center text-[#5c6a61] bg-white">
        <div className="flex justify-center gap-6">
          <button
            onClick={() => navigate("/terms")}
            className="hover:text-[#356548] underline"
          >
            Termos
          </button>
          <button
            onClick={() => navigate("/privacy")}
            className="hover:text-[#356548] underline"
          >
            Privacidade
          </button>
        </div>
        <p className="mt-4 text-sm">© 2025 Grupo 40 Mais. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
};

const BenefitCard = ({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) => (
  <div className="bg-white rounded-2xl border border-[#dbe4dd] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center gap-3">
    <div className="w-14 h-14 rounded-full bg-[#e4eee7] flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-lg font-bold text-[#1f2d24]">{title}</h3>
    <p className="text-[#5a685f] text-sm leading-relaxed">{description}</p>
  </div>
);

export default Index;
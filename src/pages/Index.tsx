import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Heart, Users } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[hsl(30,30%,95%)] via-[hsl(20,40%,90%)] to-[hsl(12,35%,85%)]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(30,40%,92%,0.8),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,hsl(12,30%,88%,0.6),transparent_60%)]" />

        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-24 pb-20 max-w-2xl mx-auto">
          <p className="text-sm font-semibold tracking-widest uppercase text-primary/70 mb-4">
            Para quem tem mais de 40
          </p>
          <h1 className="text-3xl md:text-5xl font-extrabold text-foreground leading-tight">
            Conexões reais,<br />no seu tempo.
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mt-5 max-w-md leading-relaxed">
            Sem pressa. Sem exposição desnecessária.<br className="hidden sm:block" />
            Apenas boas conversas.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mt-10 w-full max-w-sm">
            <Button
              className="btn-large flex-1 bg-primary text-primary-foreground font-bold hover:bg-primary/90 text-base shadow-lg shadow-primary/20 rounded-xl"
              onClick={() => navigate("/register")}
            >
              Criar minha conta
            </Button>
            <Button
              variant="outline"
              className="btn-large flex-1 border-2 border-foreground/15 text-foreground font-semibold hover:bg-foreground/5 text-base rounded-xl"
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
            icon={<ShieldCheck className="h-8 w-8 text-secondary" />}
            title="Segurança"
            description="Bloqueio, denúncia e privacidade em primeiro lugar."
          />
          <BenefitCard
            icon={<Heart className="h-8 w-8 text-primary" />}
            title="Simplicidade"
            description="Sem complicação. Conversas diretas e claras."
          />
          <BenefitCard
            icon={<Users className="h-8 w-8 text-accent-foreground" />}
            title="Pessoas Reais"
            description="Comunidade madura buscando conexões verdadeiras."
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8 text-center text-muted-foreground">
        <div className="flex justify-center gap-6">
          <button onClick={() => navigate("/terms")} className="hover:text-foreground underline">Termos</button>
          <button onClick={() => navigate("/privacy")} className="hover:text-foreground underline">Privacidade</button>
        </div>
        <p className="mt-4 text-sm">© 2025 Grupo 40 Mais. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
};

const BenefitCard = ({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) => (
  <div className="bg-card rounded-2xl border border-border/60 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col items-center text-center gap-3">
    <div className="w-14 h-14 rounded-full bg-muted/60 flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-lg font-bold text-foreground">{title}</h3>
    <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
  </div>
);

export default Index;

import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Heart, Users } from "lucide-react";
import heroImage from "@/assets/hero-image.jpg";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="Pessoas felizes conversando" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-foreground/70 via-foreground/50 to-background" />
        </div>
        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-20 pb-16">
         <h1 className="text-3xl md:text-5xl font-extrabold text-white leading-tight max-w-2xl">
            Um lugar mais seguro para<br />conhecer pessoas 40+
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 mt-4 max-w-md">
            Converse livremente. Escolha com calma.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 mt-8 w-full max-w-sm">
           <Button
              className="btn-large flex-1 bg-white text-primary font-bold hover:bg-white/90 text-lg shadow-md"
              onClick={() => navigate("/register")}
            >
              Criar minha conta
            </Button>
            <Button
              className="btn-large flex-1 border-2 border-white text-white font-bold hover:bg-white/20 text-lg"
              onClick={() => navigate("/login")}
            >
              Entrar
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 py-12 max-w-2xl mx-auto">
       <div className="grid sm:grid-cols-3 gap-6">
          <FeatureCard
            icon={<ShieldCheck className="h-10 w-10 text-secondary" />}
            title="Segurança em primeiro lugar"
            description="Bloqueie e denuncie quem não respeita. Suas informações são protegidas."
          />
          <FeatureCard
            icon={<Heart className="h-10 w-10 text-primary" />}
            title="Simplicidade"
            description="Sem complicação. Cadastre, converse e conheça pessoas de verdade."
          />
          <FeatureCard
            icon={<Users className="h-10 w-10 text-accent-foreground" />}
            title="Pessoas reais"
            description="Comunidade com pessoas maduras que buscam conexões verdadeiras."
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

const FeatureCard = ({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) => (
  <div className="card-warm flex flex-col items-center text-center gap-3">
    <div>{icon}</div>
    <h3 className="text-xl font-bold">{title}</h3>
    <p className="text-muted-foreground text-sm">{description}</p>
  </div>
);

export default Index;

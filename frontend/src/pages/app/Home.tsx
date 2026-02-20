// PATH: src/pages/app/Home.tsx
import { useNavigate } from "react-router-dom";
import { Users, MessageCircle, User, ShieldCheck, LogOut, Users2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import AdSlot from "@/components/AdSlot";

const Home = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const cards = [
    { icon: Users, label: "Sala Geral", desc: "Converse com todos", path: "/app/chat-geral", color: "text-primary" },
    { icon: Users2, label: "Membros", desc: "Ver pessoas e convidar pro PV", path: "/app/members", color: "text-primary" },
    { icon: MessageCircle, label: "Mensagens Privadas", desc: "Suas conversas", path: "/app/messages", color: "text-secondary" },
    { icon: User, label: "Meu Perfil", desc: "Editar seus dados", path: "/app/profile", color: "text-accent-foreground" },
    { icon: ShieldCheck, label: "Segurança", desc: "Bloqueados e dicas", path: "/app/safety", color: "text-success" },
  ];

  return (
    <div className="px-4 py-6 pb-28">
      <div className="max-w-md mx-auto">
        {/* ✅ Ads: HOME (Topo) */}
        <AdSlot placement="APP_HOME_TOP" />

        <div className="grid gap-4">
          {cards.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className="card-warm flex items-center gap-4 text-left hover:shadow-md transition-shadow"
            >
              <item.icon className={`h-10 w-10 shrink-0 ${item.color}`} />
              <div>
                <p className="text-lg font-bold">{item.label}</p>
                <p className="text-muted-foreground text-sm">{item.desc}</p>
              </div>
            </button>
          ))}

          <button
            onClick={() => {
              logout();
              navigate("/");
            }}
            className="card-warm flex items-center gap-4 text-left hover:shadow-md transition-shadow text-destructive"
          >
            <LogOut className="h-10 w-10 shrink-0" />
            <div>
              <p className="text-lg font-bold">Sair</p>
              <p className="text-muted-foreground text-sm">Encerrar sessão</p>
            </div>
          </button>
        </div>

        {/* ✅ Ads: HOME (Final) */}
        <AdSlot placement="APP_HOME_BOTTOM" />
      </div>
    </div>
  );
};

export default Home;
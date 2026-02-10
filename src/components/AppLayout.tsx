import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Home, MessageCircle, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import SafetyBanner from "./SafetyBanner";
import { useEffect } from "react";

const AppLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user) navigate("/login", { replace: true });
  }, [user, navigate]);

  if (!user) return null;

  const navItems = [
    { path: "/app", icon: Home, label: "Início" },
    { path: "/app/chat-geral", icon: Users, label: "Sala Geral" },
    { path: "/app/messages", icon: MessageCircle, label: "Mensagens" },
  ];

  const isActive = (path: string) => {
    if (path === "/app") return location.pathname === "/app";
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Topbar */}
      <header className="bg-card border-b border-border px-4 py-3">
        <p className="text-lg font-bold">Olá, {user.name.split(" ")[0]}</p>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto pb-32">
        <Outlet />
      </main>

      {/* Safety banner */}
      <div className="fixed bottom-20 left-0 right-0 px-4 z-10">
        <SafetyBanner compact />
      </div>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-20">
        <div className="flex">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex-1 flex flex-col items-center justify-center py-3 min-h-[56px] gap-1 transition-colors ${
                isActive(item.path)
                  ? "text-primary font-bold"
                  : "text-muted-foreground"
              }`}
            >
              <item.icon className="h-6 w-6" />
              <span className="text-xs font-semibold">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default AppLayout;
